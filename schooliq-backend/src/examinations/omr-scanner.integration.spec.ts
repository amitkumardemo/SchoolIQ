import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { IncomingMessage, ServerResponse } from 'node:http';
import { Socket } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { signToken } from '../auth/jwt.util.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  ExaminationsController,
  OmrWorkerInternalController,
} from './examinations.controller.js';
import { ExamsService } from './exams.service.js';
import { generateOpaqueOmrToken, formatOmrQrVerificationUrl } from './omr-crypto.util.js';
import { OmrScannerService } from './omr-scanner.service.js';
import { OmrService } from './omr.service.js';
import { EvaluationService } from './evaluation.service.js';
import { QuestionsService } from './questions.service.js';
import { SubjectsService } from './subjects.service.js';

function buildLayoutSnapshot(questionCount: number, setCode: 'A' | 'B') {
  const markers = [
    { id: 'TL', xMm: 10, yMm: 10, sizeMm: 8, cxMm: 14, cyMm: 14 },
    { id: 'TR', xMm: 192, yMm: 10, sizeMm: 8, cxMm: 196, cyMm: 14 },
    { id: 'BL', xMm: 10, yMm: 279, sizeMm: 8, cxMm: 14, cyMm: 283 },
    { id: 'BR', xMm: 192, yMm: 279, sizeMm: 8, cxMm: 196, cyMm: 283 },
  ];
  const questions = Array.from({ length: questionCount }, (_, i) => {
    const baseNo = setCode === 'B' ? questionCount - i : i + 1;
    const cy = Number((96.0 + i * 8.4).toFixed(2));
    return {
      printedQuestionNumber: i + 1,
      baseQuestionNumber: baseNo,
      examQuestionId: `eq-${baseNo}`,
      page: 1,
      column: 1,
      row: i + 1,
      rowCenterYmm: cy,
      colOriginXmm: 14,
      bubbles: ['A', 'B', 'C', 'D'].map((label, optIdx) => ({
        label,
        cxMm: Number((14 + 18 + optIdx * 9.5).toFixed(2)),
        cyMm: cy,
        radiusMm: 2.25,
      })),
    };
  });

  return {
    pageCount: 1,
    paperSetCode: setCode,
    spec: { templateCode: 'OMR-A4-V1-4OPT', templateVersion: '1.0.0', markers },
    questions,
  };
}

/**
 * Socketless in-memory Express dispatcher so E2E tests work inside sandbox without binding TCP ports.
 */
async function dispatch(
  app: INestApplication,
  method: 'GET' | 'POST',
  url: string,
  options: {
    headers?: Record<string, string>;
    rawBody?: Buffer;
    jsonBody?: unknown;
  } = {}
): Promise<{ status: number; headers: Record<string, any>; body: any; rawBytes: Buffer }> {
  const expressApp = app.getHttpAdapter().getInstance();

  return new Promise((resolve, reject) => {
    const socket = new Socket();
    const req = new IncomingMessage(socket);
    req.method = method;
    req.url = url;

    const headers: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers || {})) {
      headers[k.toLowerCase()] = v;
    }

    let bodyBuf = Buffer.alloc(0);
    if (options.rawBody) {
      bodyBuf = options.rawBody;
    } else if (options.jsonBody !== undefined) {
      bodyBuf = Buffer.from(JSON.stringify(options.jsonBody), 'utf8');
      if (!headers['content-type']) headers['content-type'] = 'application/json';
    }
    if (bodyBuf.length > 0) {
      headers['content-length'] = String(bodyBuf.length);
    }
    req.headers = headers;

    const res = new ServerResponse(req);
    const chunks: Buffer[] = [];
    const origWrite = res.write.bind(res);
    const origEnd = res.end.bind(res);

    res.write = ((chunk: any, ...rest: any[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return (origWrite as any)(chunk, ...rest);
    }) as any;

    res.end = ((chunk: any, ...rest: any[]) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const full = Buffer.concat(chunks);
      let parsed: any = full.toString('utf8');
      try {
        parsed = JSON.parse(parsed);
      } catch {
        // leave raw
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: parsed,
        rawBytes: full,
      });
      return (origEnd as any)(chunk, ...rest);
    }) as any;

    expressApp(req, res, (err: unknown) => {
      if (err) reject(err);
    });

    process.nextTick(() => {
      if (bodyBuf.length > 0) req.push(bodyBuf);
      req.complete = true;
      req.push(null);
    });
  });
}

function buildMultipartBody(
  fields: Record<string, string>,
  file: { fieldName: string; fileName: string; mimeType: string; bytes: Buffer }
): { contentType: string; rawBody: Buffer } {
  const boundary = '----SchoolIQTestBoundary7d9f2a1c';
  const parts: Buffer[] = [];

  for (const [k, v] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`,
        'utf8'
      )
    );
  }

  parts.push(
    Buffer.from(
      `--${boundary}\r\nContent-Disposition: form-data; name="${file.fieldName}"; filename="${file.fileName}"\r\nContent-Type: ${file.mimeType}\r\n\r\n`,
      'utf8'
    )
  );
  parts.push(file.bytes);
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`, 'utf8'));

  return {
    contentType: `multipart/form-data; boundary=${boundary}`,
    rawBody: Buffer.concat(parts),
  };
}

describe('Phase 4 Live NestJS <-> Python OpenCV Worker E2E Integration', () => {
  let app: INestApplication;
  let scannerService: OmrScannerService;
  let tmpPdfDir: string;

  const tenantA = 'tenant-int-A';
  const tenantB = 'tenant-int-B';
  const examId = 'exam-int-1';

  const tokenA = generateOpaqueOmrToken();
  const tokenB = generateOpaqueOmrToken();

  const scanJobs: any[] = [];
  const scanPages: any[] = [];
  const scanResponses: any[] = [];
  const scanCorrections: any[] = [];
  const auditLogs: any[] = [];

  const omrSheets = [
    {
      id: 'sheet-int-A',
      tenantId: tenantA,
      examId,
      studentExamId: 'se-int-A',
      studentId: 'stu-int-A',
      paperSetCode: 'A',
      generationNumber: 1,
      templateCode: 'OMR-A4-V1-4OPT',
      templateVersion: '1.0.0',
      tokenHint: tokenA.tokenHint,
      status: 'ACTIVE',
      isRevoked: false,
      qrTokenHash: tokenA.tokenHash,
      layoutSnapshot: buildLayoutSnapshot(4, 'A'),
    },
    {
      id: 'sheet-int-B',
      tenantId: tenantA,
      examId,
      studentExamId: 'se-int-B',
      studentId: 'stu-int-B',
      paperSetCode: 'B',
      generationNumber: 1,
      templateCode: 'OMR-A4-V1-4OPT',
      templateVersion: '1.0.0',
      tokenHint: tokenB.tokenHint,
      status: 'ACTIVE',
      isRevoked: false,
      qrTokenHash: tokenB.tokenHash,
      layoutSnapshot: buildLayoutSnapshot(4, 'B'),
    },
  ];

  const studentsById: Record<string, any> = {
    'stu-int-A': {
      id: 'stu-int-A',
      firstName: 'Rohan',
      lastName: 'Kulkarni',
      rollNo: '201',
      admissionNo: 'ADM-201',
      section: { name: 'A' },
    },
    'stu-int-B': {
      id: 'stu-int-B',
      firstName: 'Meera',
      lastName: 'Deshmukh',
      rollNo: '202',
      admissionNo: 'ADM-202',
      section: { name: 'A' },
    },
  };

  const mockPrisma: any = {
    tenantModule: { findFirst: vi.fn().mockResolvedValue({ isEnabled: true }) },
    exam: {
      findFirst: vi.fn().mockImplementation(async ({ where }) =>
        where.tenantId === tenantA && where.id === examId
          ? {
              id: examId,
              title: 'OMR Vision Integration Exam',
              paperCode: 'PHY-10',
              class: { name: 'Class 10' },
              subject: { name: 'Physics', code: 'PHY10' },
              status: 'PUBLISHED',
            }
          : null
      ),
    },
    omrSheet: {
      findFirst: vi.fn().mockImplementation(async ({ where }) =>
        omrSheets.find(
          (s) => s.qrTokenHash === where.qrTokenHash && s.tenantId === where.tenantId
        ) || null
      ),
    },
    omrScanJob: {
      findFirst: vi.fn().mockImplementation(async ({ where }) => {
        const hit =
          scanJobs.find(
            (j) =>
              (!where.id || j.id === where.id) &&
              (!where.tenantId || j.tenantId === where.tenantId) &&
              (!where.examId || j.examId === where.examId) &&
              (!where.fileSha256 || j.fileSha256 === where.fileSha256)
          ) || null;
        if (!hit) return null;
        return {
          ...hit,
          pages: scanPages
            .filter((p) => p.scanJobId === hit.id)
            .map((p) => ({
              ...p,
              student: p.studentId ? studentsById[p.studentId] : null,
              omrSheet: omrSheets.find((s) => s.id === p.omrSheetId) || null,
              _count: {
                responses: scanResponses.filter((r) => r.scanPageId === p.id).length,
              },
            })),
        };
      }),
      findUnique: vi.fn().mockImplementation(async ({ where }) =>
        scanJobs.find((j) => j.id === where.id) || null
      ),
      findMany: vi.fn().mockImplementation(async ({ where }) =>
        scanJobs.filter((j) => j.tenantId === where.tenantId)
      ),
      count: vi.fn().mockImplementation(async ({ where }) =>
        scanJobs.filter((j) => j.tenantId === where.tenantId).length
      ),
      create: vi.fn().mockImplementation(async ({ data }) => {
        const row = {
          id: `scan-int-${scanJobs.length + 1}`,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        scanJobs.push(row);
        return row;
      }),
      update: vi.fn().mockImplementation(async ({ where, data }) => {
        const target = scanJobs.find((j) => j.id === where.id);
        if (target) Object.assign(target, data, { updatedAt: new Date() });
        return target;
      }),
    },
    omrScanPage: {
      deleteMany: vi.fn().mockImplementation(async ({ where }) => {
        for (let i = scanPages.length - 1; i >= 0; i -= 1) {
          if (scanPages[i].scanJobId === where.scanJobId) {
            const pid = scanPages[i].id;
            scanPages.splice(i, 1);
            for (let j = scanResponses.length - 1; j >= 0; j -= 1) {
              if (scanResponses[j].scanPageId === pid) scanResponses.splice(j, 1);
            }
          }
        }
        return { count: 0 };
      }),
      create: vi.fn().mockImplementation(async ({ data }) => {
        const row = { id: `page-int-${scanPages.length + 1}`, ...data };
        scanPages.push(row);
        return row;
      }),
      findFirst: vi.fn().mockImplementation(async ({ where }) =>
        scanPages.find(
          (p) =>
            p.id === where.id &&
            p.scanJobId === where.scanJobId &&
            p.tenantId === where.tenantId
        ) || null
      ),
      findMany: vi.fn().mockImplementation(async ({ where }) =>
        scanPages.filter(
          (p) => p.scanJobId === where.scanJobId && p.tenantId === where.tenantId
        )
      ),
      count: vi.fn().mockImplementation(async ({ where }) => {
        const pageIdsWithReview = new Set(
          scanResponses
            .filter((r) => r.scanJobId === where.scanJobId && r.needsReview)
            .map((r) => r.scanPageId)
        );
        return pageIdsWithReview.size;
      }),
    },
    omrScanResponse: {
      createMany: vi.fn().mockImplementation(async ({ data }) => {
        for (const item of data) {
          scanResponses.push({
            id: `resp-int-${scanResponses.length + 1}`,
            ...item,
          });
        }
        return { count: data.length };
      }),
      findMany: vi.fn().mockImplementation(async ({ where }) =>
        scanResponses
          .filter(
            (r) =>
              r.tenantId === where.tenantId &&
              r.scanJobId === where.scanJobId &&
              (!where.scanPageId || r.scanPageId === where.scanPageId)
          )
          .map((r) => ({
            ...r,
            corrections: scanCorrections.filter((c) => c.responseId === r.id),
          }))
      ),
      findFirst: vi.fn().mockImplementation(async ({ where }) =>
        scanResponses.find(
          (r) =>
            r.id === where.id &&
            r.scanJobId === where.scanJobId &&
            r.tenantId === where.tenantId
        ) || null
      ),
      update: vi.fn().mockImplementation(async ({ where, data }) => {
        const target = scanResponses.find((r) => r.id === where.id);
        if (target) Object.assign(target, data);
        return {
          ...target,
          corrections: scanCorrections.filter((c) => c.responseId === target.id),
        };
      }),
      count: vi.fn().mockImplementation(async ({ where }) =>
        scanResponses.filter(
          (r) =>
            r.scanJobId === where.scanJobId &&
            r.tenantId === where.tenantId &&
            r.needsReview === where.needsReview
        ).length
      ),
    },
    omrScanCorrection: {
      create: vi.fn().mockImplementation(async ({ data }) => {
        const row = { id: `corr-int-${scanCorrections.length + 1}`, createdAt: new Date(), ...data };
        scanCorrections.push(row);
        return row;
      }),
    },
    auditLog: {
      create: vi.fn().mockImplementation(async ({ data }) => {
        auditLogs.push(data);
        return data;
      }),
    },
    $transaction: async (cb: any) => cb(mockPrisma),
  };

  beforeAll(async () => {
    tmpPdfDir = fs.mkdtempSync(path.join(os.tmpdir(), 'schooliq-p4-int-'));

    const moduleRef = await Test.createTestingModule({
      controllers: [ExaminationsController, OmrWorkerInternalController],
      providers: [
        OmrScannerService,
        { provide: EvaluationService, useValue: {} },
        { provide: OmrService, useValue: {} },
        { provide: SubjectsService, useValue: {} },
        { provide: QuestionsService, useValue: {} },
        { provide: ExamsService, useValue: {} },
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    scannerService = moduleRef.get(OmrScannerService);
  }, 30000);

  afterAll(async () => {
    if (app) await app.close();
    fs.rmSync(tmpPdfDir, { recursive: true, force: true });
    fs.rmSync(path.resolve(process.cwd(), 'storage', 'omr-scans', tenantA), {
      recursive: true,
      force: true,
    });
  });

  it('ingests a real multi-page OMR PDF, verifies QR via HMAC stdio-RPC, runs OpenCV detection, verifies overlay PNG, and audits manual review', async () => {
    const pythonExe = path.resolve(
      process.cwd(),
      '..',
      'schooliq-omr-worker',
      '.venv',
      ...(process.platform === 'win32' ? ['Scripts', 'python.exe'] : ['bin', 'python'])
    );
    const workerRoot = path.resolve(process.cwd(), '..', 'schooliq-omr-worker');
    const qrA = formatOmrQrVerificationUrl(tokenA.rawToken);
    const qrB = formatOmrQrVerificationUrl(tokenB.rawToken);
    const pdfPath = path.join(tmpPdfDir, 'live_scan_batch.pdf').replace(/\\/g, '/');

    const pyCode = `
import cv2, numpy as np, pymupdf
from tests.test_omr_worker import _build_layout_snapshot, _render_synthetic_omr_page
la = _build_layout_snapshot(4, 'A')
lb = _build_layout_snapshot(4, 'B')
img_a = _render_synthetic_omr_page(layout_snapshot=la, omr_page=1, qr_payload='${qrA}', marks={1:{'B':'FULL'}, 2:{}, 3:{'A':'FULL','C':'FULL'}, 4:{'D':'HALF'}})
img_b = _render_synthetic_omr_page(layout_snapshot=lb, omr_page=1, qr_payload='${qrB}', marks={1:{'A':'FULL'}, 2:{'D':'FULL'}, 3:{'C':'FULL'}, 4:{'B':'FULL'}})
h, w = img_b.shape[:2]
M = cv2.getRotationMatrix2D((w/2, h/2), 5.0, 0.92)
img_b = cv2.warpAffine(img_b, M, (w, h), borderValue=(220,220,220))
doc = pymupdf.open()
for arr in (img_a, img_b):
    _, enc = cv2.imencode('.jpg', arr, [cv2.IMWRITE_JPEG_QUALITY, 92])
    pg = doc.new_page(width=595, height=842)
    pg.insert_image(pg.rect, stream=enc.tobytes())
doc.save('${pdfPath}')
doc.close()
`;
    execFileSync(pythonExe, ['-c', pyCode], { cwd: workerRoot });
    const pdfBytes = fs.readFileSync(pdfPath);

    const principalJwtA = signToken({
      sub: 'user-p-A',
      email: 'p@a.edu',
      name: 'Principal A',
      userType: 'SCHOOL_USER',
      role: 'PRINCIPAL',
      tenantId: tenantA,
      schoolCode: 'SCHA',
    });
    const principalJwtB = signToken({
      sub: 'user-p-B',
      email: 'p@b.edu',
      name: 'Principal B',
      userType: 'SCHOOL_USER',
      role: 'PRINCIPAL',
      tenantId: tenantB,
      schoolCode: 'SCHB',
    });
    const studentJwtA = signToken({
      sub: 'user-s-A',
      email: 's@a.edu',
      name: 'Student A',
      userType: 'SCHOOL_USER',
      role: 'STUDENT',
      tenantId: tenantA,
      schoolCode: 'SCHA',
    });

    // 1. Multipart upload through NestJS Controller -> FileInterceptor -> Python OpenCV Worker
    const mp = buildMultipartBody(
      { examId, synchronous: 'true' },
      { fieldName: 'file', fileName: 'batch.pdf', mimeType: 'application/pdf', bytes: pdfBytes }
    );
    const uploadRes = await dispatch(app, 'POST', '/api/examinations/omr/scans', {
      headers: {
        authorization: `Bearer ${principalJwtA}`,
        'content-type': mp.contentType,
      },
      rawBody: mp.rawBody,
    });
    expect(uploadRes.status).toBe(202);
    expect(uploadRes.body.success).toBe(true);
    const jobId = uploadRes.body.scanJob.id;
    expect(uploadRes.body.scanJob.status).toBe('NEEDS_REVIEW');
    expect(uploadRes.body.scanJob.totalPages).toBe(2);
    expect(uploadRes.body.scanJob.processedPages).toBe(2);
    expect(uploadRes.body.scanJob.failedPages).toBe(0);

    // 2. Duplicate upload rejected with 409
    const dupRes = await dispatch(app, 'POST', '/api/examinations/omr/scans', {
      headers: {
        authorization: `Bearer ${principalJwtA}`,
        'content-type': mp.contentType,
      },
      rawBody: mp.rawBody,
    });
    expect(dupRes.status).toBe(409);

    // 3. Detail + overlay image path check
    const detailRes = await dispatch(app, 'GET', `/api/examinations/omr/scans/${jobId}`, {
      headers: { authorization: `Bearer ${principalJwtA}` },
    });
    expect(detailRes.status).toBe(200);
    const pages = detailRes.body.scanJob.pages;
    const pageA = pages.find((p: any) => p.paperSetCode === 'A');
    const pageB = pages.find((p: any) => p.paperSetCode === 'B');
    expect(pageA.student.rollNo).toBe('201');
    expect(pageB.student.rollNo).toBe('202');

    const imgPath = await scannerService.getScanPageImagePath(tenantA, jobId, pageA.id, 'aligned');
    const imgBytes = fs.readFileSync(imgPath);
    expect(imgBytes[0]).toBe(0x89);
    // Save annotated overlay artifact for visual inspection
    fs.writeFileSync(
      path.join(tmpPdfDir, 'sample_scanner_overlay.png'),
      imgBytes
    );

    // 4. Extracted responses for Set A & Set B
    const respARes = await dispatch(
      app,
      'GET',
      `/api/examinations/omr/scans/${jobId}/responses?scanPageId=${pageA.id}`,
      { headers: { authorization: `Bearer ${principalJwtA}` } }
    );
    expect(respARes.status).toBe(200);
    const rawRespText = JSON.stringify(respARes.body);
    expect(rawRespText).not.toContain('isCorrect');
    expect(rawRespText).not.toContain('answerKey');

    const byQA = Object.fromEntries(
      respARes.body.responses.map((r: any) => [r.printedQuestionNumber, r])
    );
    expect(byQA[1].detectedOption).toBe('B');
    expect(byQA[1].detectionStatus).toBe('DETECTED');
    expect(byQA[2].detectionStatus).toBe('BLANK');
    expect(byQA[3].detectionStatus).toBe('MULTIPLE_MARKS');
    expect(byQA[4].detectionStatus).toBe('AMBIGUOUS');

    const respBRes = await dispatch(
      app,
      'GET',
      `/api/examinations/omr/scans/${jobId}/responses?scanPageId=${pageB.id}`,
      { headers: { authorization: `Bearer ${principalJwtA}` } }
    );
    const byQB = Object.fromEntries(
      respBRes.body.responses.map((r: any) => [r.printedQuestionNumber, r])
    );
    expect([byQB[1].detectedOption, byQB[2].detectedOption, byQB[3].detectedOption, byQB[4].detectedOption]).toEqual([
      'A',
      'D',
      'C',
      'B',
    ]);
    expect(byQB[1].examQuestionId).toBe('eq-4');

    // 5. Manual correction preserves machine detection immutability & transitions job to COMPLETED
    const revRes = await dispatch(app, 'POST', `/api/examinations/omr/scans/${jobId}/manual-review`, {
      headers: { authorization: `Bearer ${principalJwtA}` },
      jsonBody: {
        corrections: [
          { responseId: byQA[3].id, correctedOption: 'C', reason: 'Erased A confirmed' },
          { responseId: byQA[4].id, correctedOption: 'D', reason: 'Half bubble clearly D' },
        ],
      },
    });
    expect(revRes.status).toBe(200);
    expect(revRes.body.remainingNeedsReview).toBe(0);
    const updatedQ3 = revRes.body.updatedResponses.find((u: any) => u.id === byQA[3].id);
    expect(updatedQ3.detectedOption).toBe('A,C');
    expect(updatedQ3.finalOption).toBe('C');
    expect(updatedQ3.isManuallyCorrected).toBe(true);

    const jobAfterRes = await dispatch(app, 'GET', `/api/examinations/omr/scans/${jobId}`, {
      headers: { authorization: `Bearer ${principalJwtA}` },
    });
    expect(jobAfterRes.body.scanJob.status).toBe('COMPLETED');

    // 6. Cross-tenant & Student RBAC rejection
    const crossRes = await dispatch(app, 'GET', `/api/examinations/omr/scans/${jobId}`, {
      headers: { authorization: `Bearer ${principalJwtB}` },
    });
    expect(crossRes.status).toBe(404);

    const stuRes = await dispatch(app, 'GET', '/api/examinations/omr/scans', {
      headers: { authorization: `Bearer ${studentJwtA}` },
    });
    expect(stuRes.status).toBe(403);

    // 7. Reprocess endpoint re-runs Python CV worker cleanly
    const reprocessRes = await dispatch(
      app,
      'POST',
      `/api/examinations/omr/scans/${jobId}/reprocess`,
      {
        headers: { authorization: `Bearer ${principalJwtA}` },
        jsonBody: { calibrationConfig: { filledThreshold: 0.42 }, synchronous: true },
      }
    );
    expect(reprocessRes.status).toBe(202);
    expect(reprocessRes.body.success).toBe(true);
    expect(reprocessRes.body.scanJob.processedPages).toBe(2);
  }, 60000);
});
