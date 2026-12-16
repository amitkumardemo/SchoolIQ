import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { spawn } from 'node:child_process';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { PrismaService } from '../prisma/prisma.service.js';
import type { JwtPayload } from '../auth/jwt.util.js';
import { EmailNotificationService } from '../notifications/email-notification.service.js';
import {
  assertExaminationsModuleEnabled,
  sanitizePagination,
} from './examination-access.util.js';
import { extractRawOmrToken, hashOmrToken } from './omr-crypto.util.js';
import {
  canonicalizeOptionResponse,
  invertOptionPermutation,
} from './evaluation-engine.util.js';
import { compileResultCardPdfBuffer } from './result-card-pdf.util.js';

export interface UploadedScanFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

export interface OmrCalibrationPayload {
  filledThreshold: number;
  emptyThreshold: number;
  ambiguousMinThreshold: number;
  minMarkerConfidence: number;
  minQrConfidence: number;
  renderDpi: number;
}

const DEFAULT_CALIBRATION: OmrCalibrationPayload = {
  filledThreshold: 0.42,
  emptyThreshold: 0.20,
  ambiguousMinThreshold: 0.22,
  minMarkerConfidence: 0.55,
  minQrConfidence: 0.5,
  renderDpi: 220,
};

const MAX_SCAN_SIZE_BYTES = 25 * 1024 * 1024;
const ALLOWED_VALID_OPTIONS = new Set(['A', 'B', 'C', 'D', 'E', 'BLANK', '']);

@Injectable()
export class OmrScannerService implements OnModuleInit {
  private readonly storageRoot = path.resolve(process.cwd(), 'storage', 'omr-scans');
  private cachedR2Client: S3Client | null | undefined;

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly notifications?: EmailNotificationService
  ) {}

  onModuleInit() {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') return;
    if (!this.getR2Client()) return;
    void this.backfillLocalScansToR2().catch((err: any) => {
      console.warn('OMR R2 startup backfill error:', err?.message || err);
    });
  }

  private getR2Bucket(): string {
    return (process.env.R2_BUCKET_NAME || 'schooliqcrm').trim();
  }

  private getR2Client(): S3Client | null {
    if (process.env.VITEST || process.env.NODE_ENV === 'test') {
      return null;
    }
    if (this.cachedR2Client !== undefined) {
      return this.cachedR2Client;
    }
    const accessKeyId = process.env.R2_ACCESS_KEY_ID?.trim();
    const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY?.trim();
    if (!accessKeyId || !secretAccessKey) {
      this.cachedR2Client = null;
      return null;
    }
    const endpoint = (
      process.env.R2_ENDPOINT ||
      'https://abcf07c0b804b76a85ee80be422efb89.r2.cloudflarestorage.com'
    ).trim();

    this.cachedR2Client = new S3Client({
      region: 'auto',
      endpoint,
      credentials: { accessKeyId, secretAccessKey },
      forcePathStyle: true,
    });
    return this.cachedR2Client;
  }

  private getScanPageR2Key(
    tenantId: string,
    scanJobId: string,
    pageId: string,
    kind: 'aligned' | 'raw'
  ): string {
    return `omr-scans/${tenantId}/${scanJobId}/${pageId}/${kind}`;
  }

  private inferImageMimeType(filePathOrType?: string | null): string {
    const lower = (filePathOrType || '').toLowerCase();
    if (lower.endsWith('.png') || lower.includes('png')) return 'image/png';
    if (lower.endsWith('.webp') || lower.includes('webp')) return 'image/webp';
    return 'image/jpeg';
  }

  private async syncScanPagesToR2(
    tenantId: string,
    scanJobId: string,
    items: Array<{ pageId: string; rawPath: string | null; alignedPath: string | null }>
  ): Promise<void> {
    const r2 = this.getR2Client();
    if (!r2 || items.length === 0) return;

    const bucket = this.getR2Bucket();
    const tasks: Array<() => Promise<void>> = [];

    for (const item of items) {
      const variants: Array<{ kind: 'aligned' | 'raw'; filePath: string | null }> = [
        { kind: 'aligned', filePath: item.alignedPath },
        { kind: 'raw', filePath: item.rawPath },
      ];
      for (const v of variants) {
        if (!v.filePath) continue;
        const resolved = path.resolve(v.filePath);
        if (!fs.existsSync(resolved)) continue;
        const key = this.getScanPageR2Key(tenantId, scanJobId, item.pageId, v.kind);
        const mimeType = this.inferImageMimeType(resolved);
        tasks.push(async () => {
          try {
            const body = await fsp.readFile(resolved);
            await r2.send(
              new PutObjectCommand({
                Bucket: bucket,
                Key: key,
                Body: body,
                ContentType: mimeType,
                CacheControl: 'private, max-age=86400',
              })
            );
          } catch (err: any) {
            console.warn(`OMR R2 sync failed for ${key}:`, err?.message || err);
          }
        });
      }
    }

    const batchSize = 4;
    for (let i = 0; i < tasks.length; i += batchSize) {
      await Promise.all(tasks.slice(i, i + batchSize).map((fn) => fn()));
    }
  }

  private resolveLocalPageImagePath(
    tenantId: string,
    examId: string,
    scanJobId: string,
    storedPath: string | null | undefined,
    pageIndex: number,
    kind: 'aligned' | 'raw'
  ): string | null {
    const tenantRoot = path.resolve(this.storageRoot, tenantId);
    const candidates: string[] = [];

    if (storedPath) {
      candidates.push(path.resolve(storedPath));
      const baseName = path.basename(storedPath.replace(/\\/g, '/'));
      if (baseName) {
        candidates.push(path.resolve(tenantRoot, examId, scanJobId, 'pages', baseName));
      }
    }
    candidates.push(
      path.resolve(tenantRoot, examId, scanJobId, 'pages', `page_${pageIndex}_${kind}.png`)
    );

    for (const candidate of candidates) {
      if (candidate.startsWith(tenantRoot) && fs.existsSync(candidate)) {
        return candidate;
      }
    }
    return null;
  }

  private async ensureVariantSyncedToR2(
    tenantId: string,
    scanJobId: string,
    pageId: string,
    kind: 'aligned' | 'raw',
    filePath: string
  ): Promise<void> {
    const r2 = this.getR2Client();
    if (!r2 || !fs.existsSync(filePath)) return;
    const bucket = this.getR2Bucket();
    const key = this.getScanPageR2Key(tenantId, scanJobId, pageId, kind);

    try {
      await r2.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
      return; // already stored in R2
    } catch {
      // missing -> upload now
    }

    try {
      const body = await fsp.readFile(filePath);
      await r2.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: key,
          Body: body,
          ContentType: this.inferImageMimeType(filePath),
          CacheControl: 'private, max-age=86400',
        })
      );
    } catch (err: any) {
      console.warn(`OMR R2 backfill upload failed for ${key}:`, err?.message || err);
    }
  }

  private async backfillLocalScansToR2(): Promise<void> {
    const r2 = this.getR2Client();
    if (!r2) return;

    const recentPages = await this.prisma.omrScanPage.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        tenantId: true,
        examId: true,
        scanJobId: true,
        pageIndex: true,
        alignedPageImagePath: true,
        rawPageImagePath: true,
      },
    });

    for (const p of recentPages) {
      const alignedLocal = this.resolveLocalPageImagePath(
        p.tenantId,
        p.examId,
        p.scanJobId,
        p.alignedPageImagePath,
        p.pageIndex,
        'aligned'
      );
      if (alignedLocal) {
        await this.ensureVariantSyncedToR2(p.tenantId, p.scanJobId, p.id, 'aligned', alignedLocal);
      }

      const rawLocal = this.resolveLocalPageImagePath(
        p.tenantId,
        p.examId,
        p.scanJobId,
        p.rawPageImagePath,
        p.pageIndex,
        'raw'
      );
      if (rawLocal) {
        await this.ensureVariantSyncedToR2(p.tenantId, p.scanJobId, p.id, 'raw', rawLocal);
      }
    }
  }

  private getWorkerSecret(): string {
    return (
      process.env.OMR_WORKER_SECRET ||
      process.env.JWT_SECRET ||
      'schooliq-omr-worker-dev-secret-change-in-prod'
    );
  }

  private getBackendLoopbackUrl(): string {
    const port = process.env.PORT || '4000';
    return (process.env.OMR_BACKEND_CALLBACK_URL || `http://127.0.0.1:${port}`).replace(
      /\/+$/,
      ''
    );
  }

  private resolvePythonExecutable(): string {
    if (process.env.OMR_PYTHON_PATH && fs.existsSync(process.env.OMR_PYTHON_PATH)) {
      return process.env.OMR_PYTHON_PATH;
    }
    const workspaceWorkerVenvWin = path.resolve(
      process.cwd(),
      '..',
      'schooliq-omr-worker',
      '.venv',
      'Scripts',
      'python.exe'
    );
    if (fs.existsSync(workspaceWorkerVenvWin)) return workspaceWorkerVenvWin;

    const workspaceWorkerVenvLinux = path.resolve(
      process.cwd(),
      '..',
      'schooliq-omr-worker',
      '.venv',
      'bin',
      'python'
    );
    if (fs.existsSync(workspaceWorkerVenvLinux)) return workspaceWorkerVenvLinux;

    return process.platform === 'win32' ? 'python' : 'python3';
  }

  private resolveWorkerScriptPath(): string {
    if (process.env.OMR_WORKER_SCRIPT && fs.existsSync(process.env.OMR_WORKER_SCRIPT)) {
      return process.env.OMR_WORKER_SCRIPT;
    }
    return path.resolve(process.cwd(), '..', 'schooliq-omr-worker', 'worker_main.py');
  }

  private runPythonWorkerWithStdioRpc(
    pythonBin: string,
    workerScript: string,
    manifestPath: string
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn(
        pythonBin,
        [workerScript, '--manifest', manifestPath, '--stdio-rpc'],
        {
          cwd: path.dirname(workerScript),
          stdio: ['pipe', 'pipe', 'pipe'],
        }
      );

      let stdoutBuf = '';
      let stderrBuf = '';
      let settled = false;

      const timeoutHandle = setTimeout(() => {
        if (!settled) {
          settled = true;
          child.kill();
          reject(new Error('Python OMR worker timed out after 180s.'));
        }
      }, 180000);

      child.stdout.on('data', (chunk: Buffer) => {
        stdoutBuf += chunk.toString('utf8');
        let nlIdx = stdoutBuf.indexOf('\n');
        while (nlIdx !== -1) {
          const line = stdoutBuf.slice(0, nlIdx).trim();
          stdoutBuf = stdoutBuf.slice(nlIdx + 1);
          nlIdx = stdoutBuf.indexOf('\n');
          if (!line) continue;

          let parsed: any = null;
          try {
            parsed = JSON.parse(line);
          } catch {
            continue;
          }

          if (parsed?.type === 'RESOLVE_QR') {
            void this.resolveQrForWorker(parsed.signature, parsed)
              .then((resPayload) => {
                if (!child.killed && child.stdin.writable) {
                  child.stdin.write(JSON.stringify(resPayload) + '\n');
                }
              })
              .catch((err: unknown) => {
                if (!child.killed && child.stdin.writable) {
                  child.stdin.write(
                    JSON.stringify({
                      valid: false,
                      reason: err instanceof Error ? err.message : 'RESOLVE_ERROR',
                    }) + '\n'
                  );
                }
              });
          }
        }
      });

      child.stderr.on('data', (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf8');
      });

      child.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timeoutHandle);
          reject(err);
        }
      });

      child.on('close', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timeoutHandle);
          if (code === 0) {
            resolve();
          } else {
            reject(
              new Error(
                `Python OMR worker exited with code ${code}: ${stderrBuf.slice(0, 400)}`
              )
            );
          }
        }
      });
    });
  }

  private sanitizeCalibration(raw?: any): OmrCalibrationPayload {
    const clamp = (val: unknown, fallback: number, min: number, max: number) => {
      const n = Number(val);
      if (!Number.isFinite(n)) return fallback;
      return Math.min(max, Math.max(min, n));
    };
    return {
      filledThreshold: clamp(raw?.filledThreshold, DEFAULT_CALIBRATION.filledThreshold, 0.25, 0.85),
      emptyThreshold: clamp(raw?.emptyThreshold, DEFAULT_CALIBRATION.emptyThreshold, 0.05, 0.4),
      ambiguousMinThreshold: clamp(
        raw?.ambiguousMinThreshold,
        DEFAULT_CALIBRATION.ambiguousMinThreshold,
        0.08,
        0.45
      ),
      minMarkerConfidence: clamp(
        raw?.minMarkerConfidence,
        DEFAULT_CALIBRATION.minMarkerConfidence,
        0.3,
        0.95
      ),
      minQrConfidence: clamp(raw?.minQrConfidence, DEFAULT_CALIBRATION.minQrConfidence, 0.3, 0.95),
      renderDpi: Math.round(clamp(raw?.renderDpi, DEFAULT_CALIBRATION.renderDpi, 150, 350)),
    };
  }

  private validateUploadedBuffer(file?: UploadedScanFile): {
    canonicalMime: 'application/pdf' | 'image/jpeg' | 'image/png';
    ext: string;
    sha256: string;
  } {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('A non-empty PDF, JPG, or PNG scan file is required.');
    }
    if (file.buffer.length > MAX_SCAN_SIZE_BYTES) {
      throw new BadRequestException('Uploaded scan exceeds 25 MB maximum size.');
    }

    const buf = file.buffer;
    const isPdf = buf.subarray(0, 5).toString('utf8') === '%PDF-';
    const isJpg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47;

    if (!isPdf && !isJpg && !isPng) {
      throw new BadRequestException(
        `Unsupported or malformed file "${file.originalname}". Only valid PDF, JPG, and PNG scans are accepted.`
      );
    }

    const canonicalMime = isPdf ? 'application/pdf' : isJpg ? 'image/jpeg' : 'image/png';
    const ext = isPdf ? '.pdf' : isJpg ? '.jpg' : '.png';
    const sha256 = createHash('sha256').update(buf).digest('hex');
    return { canonicalMime, ext, sha256 };
  }

  async ingestScanUpload(
    tenantId: string,
    actor: JwtPayload,
    file: UploadedScanFile | undefined,
    body: {
      examId?: string;
      classId?: string;
      dutyId?: string;
      allowDuplicate?: string | boolean;
      synchronous?: string | boolean;
      calibrationConfig?: string | Record<string, unknown>;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const examId = (body?.examId || '').trim();
    if (!examId) {
      throw new BadRequestException('examId is required when uploading OMR scans.');
    }

    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      select: { id: true, title: true, status: true },
    });
    if (!exam) {
      throw new NotFoundException(`Exam "${examId}" not found for this school.`);
    }

    const { canonicalMime, ext, sha256 } = this.validateUploadedBuffer(file);

    const requestedClassId = (body?.classId || '').trim() || null;
    const requestedDutyId = (body?.dutyId || '').trim() || null;
    const actorRole = String(actor?.role || '').toUpperCase();

    let resolvedClassId = requestedClassId;
    let resolvedDutyId = requestedDutyId;

    if (this.prisma.omrTeacherDuty) {
      if (resolvedDutyId) {
        const duty = await this.prisma.omrTeacherDuty.findFirst({
          where: { id: resolvedDutyId, tenantId, examId },
        });
        if (!duty) {
          throw new NotFoundException('Assigned teacher duty not found for this exam.');
        }
        if (actorRole === 'TEACHER' && duty.teacherId !== actor.sub) {
          throw new ForbiddenException('You cannot upload scans for another teacher duty.');
        }
        resolvedClassId = duty.classId;
      } else if (actorRole === 'TEACHER') {
        const teacherDuties = await this.prisma.omrTeacherDuty.findMany({
          where: {
            tenantId,
            examId,
            teacherId: actor.sub,
            ...(requestedClassId ? { classId: requestedClassId } : {}),
          },
          orderBy: { createdAt: 'desc' },
        });
        if (teacherDuties.length === 0) {
          throw new ForbiddenException(
            'You are not assigned OMR upload duty for this exam/class.'
          );
        }
        resolvedDutyId = teacherDuties[0].id;
        resolvedClassId = teacherDuties[0].classId;
      }
    }
    const allowDuplicate =
      body?.allowDuplicate === true || body?.allowDuplicate === 'true';

    if (!allowDuplicate) {
      const existingDup = await this.prisma.omrScanJob.findFirst({
        where: {
          tenantId,
          examId,
          fileSha256: sha256,
          status: { notIn: ['FAILED'] },
        },
        select: { id: true, createdAt: true, originalFileName: true },
      });
      if (existingDup) {
        throw new ConflictException(
          `Duplicate scan detected: "${existingDup.originalFileName}" was already uploaded (Job ID: ${existingDup.id}).`
        );
      }
    }

    let parsedCalib: any = body?.calibrationConfig;
    if (typeof parsedCalib === 'string' && parsedCalib.trim()) {
      try {
        parsedCalib = JSON.parse(parsedCalib);
      } catch {
        throw new BadRequestException('Invalid JSON in calibrationConfig.');
      }
    }
    const calibration = this.sanitizeCalibration(parsedCalib);

    const scanJob = await this.prisma.omrScanJob.create({
      data: {
        tenantId,
        examId,
        classId: resolvedClassId,
        dutyId: resolvedDutyId,
        uploadedByUserId: actor.sub || null,
        originalFileName: path.basename(file!.originalname || `scan${ext}`).slice(0, 180),
        mimeType: canonicalMime,
        fileSizeBytes: file!.buffer.length,
        fileSha256: sha256,
        originalStoragePath: 'pending',
        status: 'QUEUED',
        calibrationConfig: calibration as any,
      },
    });

    const jobDir = path.join(this.storageRoot, tenantId, examId, scanJob.id);
    await fsp.mkdir(jobDir, { recursive: true });
    const scanFilePath = path.join(jobDir, `original${ext}`);
    await fsp.writeFile(scanFilePath, file!.buffer);

    const updatedJob = await this.prisma.omrScanJob.update({
      where: { id: scanJob.id },
      data: { originalStoragePath: scanFilePath },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'OMR_SCAN_UPLOADED',
        resource: 'OmrScanJob',
        details: {
          scanJobId: scanJob.id,
          examId,
          fileName: updatedJob.originalFileName,
          mimeType: canonicalMime,
          fileSizeBytes: updatedJob.fileSizeBytes,
          fileSha256: sha256,
        },
      },
    });

    const runSync = body?.synchronous === true || body?.synchronous === 'true';
    if (runSync) {
      await this.executeWorkerForScanJob(scanJob.id);
      const finished = await this.prisma.omrScanJob.findUnique({
        where: { id: scanJob.id },
      });
      return { success: true, scanJob: finished };
    }

    setImmediate(() => {
      void this.executeWorkerForScanJob(scanJob.id);
    });

    return { success: true, scanJob: updatedJob };
  }

  /**
   * Executes the isolated Python OpenCV worker and persists immutable detections + page previews.
   */
  async executeWorkerForScanJob(scanJobId: string) {
    const job = await this.prisma.omrScanJob.findUnique({ where: { id: scanJobId } });
    if (!job) return;

    const jobDir = path.dirname(job.originalStoragePath);
    const pagesOutDir = path.join(jobDir, 'pages');
    const manifestPath = path.join(jobDir, 'worker_manifest.json');
    const resultJsonPath = path.join(jobDir, 'worker_result.json');

    await fsp.mkdir(pagesOutDir, { recursive: true });

    await this.prisma.omrScanJob.update({
      where: { id: job.id },
      data: {
        status: 'PROCESSING',
        startedAt: new Date(),
        errorSummary: null,
      },
    });

    try {
      const manifest = {
        jobId: job.id,
        tenantId: job.tenantId,
        examId: job.examId,
        scanFilePath: job.originalStoragePath,
        mimeType: job.mimeType,
        outputDir: pagesOutDir,
        resultJsonPath,
        backendUrl: this.getBackendLoopbackUrl(),
        workerSecret: this.getWorkerSecret(),
        calibrationConfig: job.calibrationConfig,
      };
      await fsp.writeFile(manifestPath, JSON.stringify(manifest), 'utf8');

      const pythonBin = this.resolvePythonExecutable();
      const workerScript = this.resolveWorkerScriptPath();

      await this.runPythonWorkerWithStdioRpc(pythonBin, workerScript, manifestPath);

      const workerOutput = JSON.parse(await fsp.readFile(resultJsonPath, 'utf8'));
      const pages: any[] = Array.isArray(workerOutput?.pages) ? workerOutput.pages : [];

      let processedCount = 0;
      let flaggedCount = 0;
      let failedCount = 0;
      const affectedExamIds = new Set<string>([job.examId]);
      const pagesToSyncR2: Array<{
        pageId: string;
        rawPath: string | null;
        alignedPath: string | null;
      }> = [];

      await this.prisma.$transaction(
        async (tx) => {
          // Clear existing pages if reprocessing
          await tx.omrScanPage.deleteMany({ where: { scanJobId: job.id } });

          for (const p of pages) {
            const isFailed =
              p.status === 'QR_INVALID' ||
              p.status === 'MARKER_FAILED' ||
              p.status === 'REJECTED';
            const uncertainCount = Number(p.diagnostics?.uncertainCount || 0);
            const resolvedPageExamId =
              typeof p.examId === 'string' && p.examId.trim()
                ? p.examId.trim()
                : job.examId;
            affectedExamIds.add(resolvedPageExamId);

            if (isFailed) {
              failedCount += 1;
            } else {
              processedCount += 1;
              if (uncertainCount > 0) flaggedCount += 1;
            }

            const createdPage = await tx.omrScanPage.create({
              data: {
                tenantId: job.tenantId,
                scanJobId: job.id,
                examId: resolvedPageExamId,
                omrSheetId: p.omrSheetId || null,
                studentExamId: p.studentExamId || null,
                studentId: p.studentId || null,
                pageIndex: Number(p.pageIndex),
                detectedOmrPage: p.detectedOmrPage ? Number(p.detectedOmrPage) : null,
                paperSetCode: p.paperSetCode || null,
                status: p.status,
                rawPageImagePath: p.rawPageImagePath || null,
                alignedPageImagePath: p.alignedPageImagePath || null,
                qrDetected: Boolean(p.qrDetected),
                qrConfidence:
                  p.qrConfidence !== undefined ? Number(p.qrConfidence) : null,
                qrStatus: p.qrStatus || null,
                alignmentConfidence:
                  p.alignmentConfidence !== undefined
                    ? Number(p.alignmentConfidence)
                    : null,
                markerDetails: p.markerDetails || null,
                diagnostics: p.diagnostics || null,
              },
            });

            pagesToSyncR2.push({
              pageId: createdPage.id,
              rawPath: p.rawPageImagePath || null,
              alignedPath: p.alignedPageImagePath || null,
            });

            const responses: any[] = Array.isArray(p.responses) ? p.responses : [];
            if (responses.length > 0) {
              await tx.omrScanResponse.createMany({
                data: responses.map((r) => ({
                  tenantId: job.tenantId,
                  scanJobId: job.id,
                  scanPageId: createdPage.id,
                  examId: resolvedPageExamId,
                  omrSheetId: p.omrSheetId || null,
                  studentExamId: p.studentExamId || null,
                  printedQuestionNumber: Number(r.printed_question_number),
                  baseQuestionNumber:
                    r.base_question_number !== null && r.base_question_number !== undefined
                      ? Number(r.base_question_number)
                      : null,
                  examQuestionId: r.exam_question_id || null,
                  detectedOption: r.detected_option ?? null,
                  detectionStatus: r.detection_status,
                  confidenceScore: Number(r.confidence_score),
                  fillRatios: r.fill_ratios || {},
                  omrPageNumber: Number(r.omr_page_number || 1),
                  coordinateRef: r.coordinate_ref || null,
                  needsReview: Boolean(r.needs_review),
                  finalOption: r.detected_option ?? null,
                  isManuallyCorrected: false,
                })),
              });
            }
          }

          const totalPages = pages.length;
          let finalStatus:
            | 'COMPLETED'
            | 'NEEDS_REVIEW'
            | 'PARTIAL_FAILED'
            | 'FAILED' = 'COMPLETED';

          if (totalPages === 0 || (processedCount === 0 && failedCount > 0)) {
            finalStatus = 'FAILED';
          } else if (failedCount > 0) {
            finalStatus = 'PARTIAL_FAILED';
          } else if (flaggedCount > 0) {
            finalStatus = 'NEEDS_REVIEW';
          }

          await tx.omrScanJob.update({
            where: { id: job.id },
            data: {
              status: finalStatus,
              workerVersion: workerOutput?.workerVersion || job.workerVersion,
              totalPages,
              processedPages: processedCount,
              flaggedPages: flaggedCount,
              failedPages: failedCount,
              completedAt: new Date(),
            },
          });
        },
        { timeout: 60000 }
      );

      await this.syncScanPagesToR2(job.tenantId, job.id, pagesToSyncR2);

      const completedJobSummary = await this.prisma.omrScanJob.findUnique({
        where: { id: job.id },
        select: {
          status: true,
          processedPages: true,
          flaggedPages: true,
          failedPages: true,
          totalPages: true,
          classId: true,
          dutyId: true,
          uploadedByUserId: true,
        },
      });

      for (const affectedExamId of affectedExamIds) {
        await this.syncTeacherDutyCountsForScanJob(job.tenantId, affectedExamId, {
          id: job.id,
          classId: completedJobSummary?.classId ?? job.classId ?? null,
          dutyId: completedJobSummary?.dutyId ?? job.dutyId ?? null,
          uploadedByUserId:
            completedJobSummary?.uploadedByUserId ?? job.uploadedByUserId ?? null,
          processedPages: completedJobSummary?.processedPages ?? 0,
        });
      }

      if (completedJobSummary) {
        void this.notifications?.emit({
          eventKey: 'OMR_SCAN_COMPLETED',
          tenantId: job.tenantId,
          idempotencyKey: `OMR_SCAN:${job.id}:${completedJobSummary.status}`,
          title: `OMR Scan Batch ${completedJobSummary.status} (${completedJobSummary.processedPages}/${completedJobSummary.totalPages} Pages)`,
          summary: `Optical scan batch processed ${completedJobSummary.processedPages} page(s); ${completedJobSummary.flaggedPages} flagged for review, ${completedJobSummary.failedPages} failed.`,
          audiences: ['SCHOOL_ADMIN'],
          details: [
            { label: 'Scan Job ID', value: job.id },
            { label: 'Total Pages', value: String(completedJobSummary.totalPages) },
            { label: 'Processed', value: String(completedJobSummary.processedPages) },
            { label: 'Flagged for Review', value: String(completedJobSummary.flaggedPages) },
            { label: 'Status', value: completedJobSummary.status },
          ],
          ctaLabel: 'Inspect OMR Scanner Queue',
          ctaPath: '/examination/omr-scanner',
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Python OMR worker execution failed.';
      await this.prisma.omrScanJob.update({
        where: { id: job.id },
        data: {
          status: 'FAILED',
          errorSummary: msg.slice(0, 600),
          completedAt: new Date(),
        },
      });
    }
  }

  /**
   * Protected worker-only callback verified via HMAC-SHA256.
   * Resolves opaque QR token to OmrSheet & immutable layoutSnapshot (NO answer keys or PII).
   */
  async resolveQrForWorker(
    signatureHeader: string | undefined,
    body: {
      jobId?: string;
      tenantId?: string;
      examId?: string;
      qrPayload?: string;
    }
  ) {
    const sig = (signatureHeader || '').trim();
    const jobId = (body?.jobId || '').trim();
    const tenantId = (body?.tenantId || '').trim();
    const examId = (body?.examId || '').trim();
    const qrPayload = (body?.qrPayload || '').trim();

    if (!sig || !jobId || !tenantId || !examId || !qrPayload) {
      throw new UnauthorizedException('Invalid OMR worker QR verification payload.');
    }

    const canonical = `${jobId}:${tenantId}:${examId}:${qrPayload}`;
    const expectedHex = createHmac('sha256', this.getWorkerSecret())
      .update(canonical, 'utf8')
      .digest('hex');

    const sigBuf = Buffer.from(sig, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
      throw new UnauthorizedException('Invalid OMR worker HMAC signature.');
    }

    const scanJob = await this.prisma.omrScanJob.findFirst({
      where: { id: jobId, tenantId, examId },
      select: { id: true },
    });
    if (!scanJob) {
      return { valid: false, reason: 'INVALID_SCAN_JOB_CONTEXT' };
    }

    const rawToken = extractRawOmrToken(qrPayload);
    if (!rawToken) {
      return { valid: false, reason: 'INVALID_QR_FORMAT' };
    }

    const tokenHash = hashOmrToken(rawToken);
    const sheet = await this.prisma.omrSheet.findFirst({
      where: { qrTokenHash: tokenHash, tenantId },
      select: {
        id: true,
        examId: true,
        studentExamId: true,
        studentId: true,
        paperSetCode: true,
        status: true,
        isRevoked: true,
        layoutSnapshot: true,
      },
    });

    if (!sheet) {
      return { valid: false, reason: 'NOT_FOUND_OR_CROSS_TENANT' };
    }
    if (sheet.isRevoked || sheet.status !== 'ACTIVE') {
      return { valid: false, reason: `SHEET_${sheet.status}` };
    }

    return {
      valid: true,
      omrSheetId: sheet.id,
      examId: sheet.examId,
      studentExamId: sheet.studentExamId,
      studentId: sheet.studentId,
      paperSetCode: sheet.paperSetCode,
      layoutSnapshot: sheet.layoutSnapshot,
    };
  }

  async deleteScanJob(tenantId: string, scanJobId: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const existing = await this.prisma.omrScanJob.findFirst({
      where: { id: scanJobId, tenantId },
      select: { id: true, examId: true, classId: true, dutyId: true, uploadedByUserId: true },
    });
    if (!existing) {
      throw new NotFoundException(`OMR scan job "${scanJobId}" not found.`);
    }
    await this.prisma.omrScanJob.delete({
      where: { id: scanJobId },
    });
    await this.syncTeacherDutyCountsForScanJob(tenantId, existing.examId, {
      id: existing.id,
      classId: existing.classId,
      dutyId: existing.dutyId,
      uploadedByUserId: existing.uploadedByUserId,
      processedPages: 0,
    });
    return { success: true, deletedId: scanJobId };
  }

  private normalizeGenderBucket(raw?: string | null): 'BOY' | 'GIRL' | 'OTHER' {
    const val = String(raw || '').trim().toUpperCase();
    if (val === 'MALE' || val === 'M' || val === 'BOY' || val === 'BOYS') return 'BOY';
    if (val === 'FEMALE' || val === 'F' || val === 'GIRL' || val === 'GIRLS') return 'GIRL';
    return 'OTHER';
  }

  private async syncTeacherDutyCountsForScanJob(
    tenantId: string,
    examId: string,
    jobMeta: {
      id: string;
      classId: string | null;
      dutyId: string | null;
      uploadedByUserId: string | null;
      processedPages: number;
    }
  ) {
    if (!this.prisma.omrTeacherDuty) return;
    const duties = await this.prisma.omrTeacherDuty.findMany({
      where: { tenantId, examId },
    });
    if (duties.length === 0) return;

    // Inspect processed/aligned pages across the whole exam to get accurate unique student counts per class
    const pages = await this.prisma.omrScanPage.findMany({
      where: {
        tenantId,
        examId,
        status: { in: ['PROCESSED', 'ALIGNED'] },
      },
      select: {
        id: true,
        studentId: true,
        scanJobId: true,
        scanJob: { select: { classId: true, dutyId: true } },
        student: { select: { section: { select: { classId: true } } } },
      },
    });

    const uniqueStudentsByClass = new Map<string, Set<string>>();
    const fallbackPagesByClass = new Map<string, number>();
    for (const p of pages) {
      const clsId = p.student?.section?.classId || p.scanJob?.classId || null;
      if (!clsId) continue;
      if (p.studentId) {
        const set = uniqueStudentsByClass.get(clsId) || new Set<string>();
        set.add(p.studentId);
        uniqueStudentsByClass.set(clsId, set);
      } else {
        fallbackPagesByClass.set(clsId, (fallbackPagesByClass.get(clsId) || 0) + 1);
      }
    }

    for (const duty of duties) {
      const matched =
        (jobMeta.dutyId && duty.id === jobMeta.dutyId) ||
        (jobMeta.classId && duty.classId === jobMeta.classId) ||
        (jobMeta.uploadedByUserId && duty.teacherId === jobMeta.uploadedByUserId) ||
        uniqueStudentsByClass.has(duty.classId);
      if (!matched) continue;

      const uniqueCount = uniqueStudentsByClass.get(duty.classId)?.size || 0;
      const unmappedCount = fallbackPagesByClass.get(duty.classId) || 0;
      const computedCount = uniqueCount > 0 ? uniqueCount : unmappedCount;

      const nextStatus =
        duty.status === 'EVALUATED'
          ? 'EVALUATED'
          : computedCount > 0 || (duty.id === jobMeta.dutyId && jobMeta.processedPages > 0)
          ? 'UPLOADED'
          : 'PENDING';

      await this.prisma.omrTeacherDuty.update({
        where: { id: duty.id },
        data: {
          uploadedCount: computedCount,
          status: nextStatus,
          ...(duty.id === jobMeta.dutyId || duty.classId === jobMeta.classId
            ? { scanJobId: jobMeta.id }
            : {}),
        },
      });
    }
  }

  /**
   * Centralized Class-Wise OMR Command Hub:
   * Aggregates duties, total vs uploaded vs missing students, participating schools,
   * boys/girls split, scan metadata (no heavy blobs/images), and evaluation readiness.
   */
  async getCentralOmrHub(tenantId: string, requestedExamId?: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const [tenant, exams] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { id: true, name: true, schoolCode: true },
      }),
      this.prisma.exam.findMany({
        where: { tenantId },
        orderBy: [{ createdAt: 'desc' }],
        select: {
          id: true,
          title: true,
          paperCode: true,
          status: true,
          examDate: true,
          classId: true,
          maxMarks: true,
          passingMarks: true,
          class: { select: { id: true, name: true } },
          subject: { select: { id: true, name: true, code: true } },
        },
      }),
    ]);

    const defaultSchoolName = tenant?.name || 'Home School';
    const published = exams.filter((e) => e.status === 'PUBLISHED');
    const targetExam =
      (requestedExamId ? exams.find((e) => e.id === requestedExamId) : undefined) ||
      published[0] ||
      exams[0] ||
      null;

    if (!targetExam) {
      return {
        success: true,
        exams: [],
        selectedExam: null,
        totals: {
          totalClasses: 0,
          totalStudents: 0,
          uploadedStudents: 0,
          pendingStudents: 0,
          flaggedPages: 0,
          boysTotal: 0,
          girlsTotal: 0,
          otherTotal: 0,
          boysUploaded: 0,
          girlsUploaded: 0,
          schoolCount: 0,
        },
        schools: [],
        classes: [],
      };
    }

    const [
      studentExams,
      duties,
      scanJobs,
      scanPages,
      latestEvaluation,
      publishedResults,
    ] = await Promise.all([
      this.prisma.studentExam.findMany({
        where: { tenantId, examId: targetExam.id },
        select: {
          id: true,
          studentId: true,
          status: true,
          paperSet: { select: { setCode: true } },
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              admissionNo: true,
              rollNo: true,
              gender: true,
              recordType: true,
              externalSchoolName: true,
              section: {
                select: {
                  id: true,
                  name: true,
                  classId: true,
                  class: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.omrTeacherDuty.findMany({
        where: { tenantId, examId: targetExam.id },
        orderBy: [{ className: 'asc' }, { createdAt: 'desc' }],
      }),
      this.prisma.omrScanJob.findMany({
        where: {
          tenantId,
          OR: [
            { examId: targetExam.id },
            { pages: { some: { examId: targetExam.id } } },
          ],
        },
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          classId: true,
          dutyId: true,
          uploadedByUserId: true,
          originalFileName: true,
          status: true,
          totalPages: true,
          processedPages: true,
          flaggedPages: true,
          failedPages: true,
          createdAt: true,
          completedAt: true,
        },
      }),
      this.prisma.omrScanPage.findMany({
        where: { tenantId, examId: targetExam.id },
        select: {
          id: true,
          scanJobId: true,
          studentId: true,
          studentExamId: true,
          status: true,
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              admissionNo: true,
              rollNo: true,
              gender: true,
              recordType: true,
              externalSchoolName: true,
              section: {
                select: {
                  id: true,
                  name: true,
                  classId: true,
                  class: { select: { id: true, name: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.examEvaluation.findFirst({
        where: { tenantId, examId: targetExam.id },
        orderBy: { version: 'desc' },
        select: { id: true, version: true, status: true, publishedAt: true },
      }),
      this.prisma.studentExamResult.findMany({
        where: { tenantId, examId: targetExam.id, isPublished: true },
        orderBy: { evaluationVersion: 'desc' },
        select: {
          studentId: true,
          obtainedMarks: true,
          maxMarks: true,
          percentage: true,
          isPassed: true,
          evaluationVersion: true,
        },
      }),
    ]);

    const uploaderIds = Array.from(
      new Set([
        ...scanJobs.map((j) => j.uploadedByUserId).filter(Boolean),
        ...duties.map((d) => d.teacherId),
      ])
    ) as string[];
    const uploaderUsers = uploaderIds.length
      ? await this.prisma.user.findMany({
          where: { id: { in: uploaderIds } },
          select: { id: true, name: true, email: true },
        })
      : [];
    const userMap = new Map(uploaderUsers.map((u) => [u.id, u]));

    // Map latest published result per student
    const latestResultByStudent = new Map<string, (typeof publishedResults)[number]>();
    for (const r of publishedResults) {
      if (!latestResultByStudent.has(r.studentId)) {
        latestResultByStudent.set(r.studentId, r);
      }
    }

    // Track which scanPages belong to which class & student
    const jobById = new Map(scanJobs.map((j) => [j.id, j]));
    const uploadedStudentIdsByClass = new Map<string, Set<string>>();
    const allUploadedStudentIds = new Set<string>();
    const pageClassIdsByJob = new Map<string, Set<string>>();

    for (const p of scanPages) {
      const parentJob = jobById.get(p.scanJobId);
      const clsId =
        p.student?.section?.classId || parentJob?.classId || targetExam.classId || '';
      if (clsId) {
        const jobClsSet = pageClassIdsByJob.get(p.scanJobId) || new Set<string>();
        jobClsSet.add(clsId);
        pageClassIdsByJob.set(p.scanJobId, jobClsSet);
      }
      if ((p.status === 'PROCESSED' || p.status === 'ALIGNED') && p.studentId) {
        allUploadedStudentIds.add(p.studentId);
        if (clsId) {
          const stSet = uploadedStudentIdsByClass.get(clsId) || new Set<string>();
          stSet.add(p.studentId);
          uploadedStudentIdsByClass.set(clsId, stSet);
        }
      }
    }

    interface ClassBucket {
      classId: string;
      className: string;
      studentsMap: Map<
        string,
        {
          id: string;
          firstName: string;
          lastName: string;
          admissionNo: string;
          rollNo: string | null;
          genderBucket: 'BOY' | 'GIRL' | 'OTHER';
          rawGender: string;
          schoolName: string;
          externalSchoolName: string | null;
          sectionName: string;
          recordType: string;
          paperSetCode: string | null;
          uploaded: boolean;
        }
      >;
      duties: typeof duties;
      scanJobs: typeof scanJobs;
    }

    const buckets = new Map<string, ClassBucket>();
    const ensureBucket = (classId: string, className: string): ClassBucket => {
      let b = buckets.get(classId);
      if (!b) {
        b = {
          classId,
          className,
          studentsMap: new Map(),
          duties: [],
          scanJobs: [],
        };
        buckets.set(classId, b);
      }
      return b;
    };

    if (targetExam.classId && targetExam.class?.name) {
      ensureBucket(targetExam.classId, targetExam.class.name);
    }

    for (const d of duties) {
      ensureBucket(d.classId, d.className).duties.push(d);
    }

    for (const se of studentExams) {
      const st = se.student;
      if (!st) continue;
      const clsId = st.section?.classId || targetExam.classId || 'unassigned';
      const clsName = st.section?.class?.name || targetExam.class?.name || 'Unassigned';
      const b = ensureBucket(clsId, clsName);
      const uploaded =
        uploadedStudentIdsByClass.get(clsId)?.has(st.id) ||
        allUploadedStudentIds.has(st.id);
      b.studentsMap.set(st.id, {
        id: st.id,
        firstName: st.firstName,
        lastName: st.lastName,
        admissionNo: st.admissionNo,
        rollNo: st.rollNo,
        genderBucket: this.normalizeGenderBucket(st.gender),
        rawGender: String(st.gender || 'OTHER').toUpperCase(),
        schoolName: (st.externalSchoolName || '').trim() || defaultSchoolName,
        externalSchoolName: (st.externalSchoolName || '').trim() || null,
        sectionName: st.section?.name || '-',
        recordType: String(st.recordType || 'REGULAR'),
        paperSetCode: se.paperSet?.setCode || null,
        uploaded,
      });
    }

    // Also include scanned students who were resolved via QR even if not pre-listed in studentExams filter
    for (const p of scanPages) {
      const st = p.student;
      if (!st) continue;
      const parentJob = jobById.get(p.scanJobId);
      const clsId = st.section?.classId || parentJob?.classId || targetExam.classId || 'unassigned';
      const clsName = st.section?.class?.name || targetExam.class?.name || 'Unassigned';
      const b = ensureBucket(clsId, clsName);
      const isUploaded = p.status === 'PROCESSED' || p.status === 'ALIGNED';
      const existing = b.studentsMap.get(st.id);
      if (!existing) {
        b.studentsMap.set(st.id, {
          id: st.id,
          firstName: st.firstName,
          lastName: st.lastName,
          admissionNo: st.admissionNo,
          rollNo: st.rollNo,
          genderBucket: this.normalizeGenderBucket(st.gender),
          rawGender: String(st.gender || 'OTHER').toUpperCase(),
          schoolName: (st.externalSchoolName || '').trim() || defaultSchoolName,
          externalSchoolName: (st.externalSchoolName || '').trim() || null,
          sectionName: st.section?.name || '-',
          recordType: String(st.recordType || 'REGULAR'),
          paperSetCode: null,
          uploaded: isUploaded,
        });
      } else if (isUploaded) {
        existing.uploaded = true;
      }
    }

    for (const job of scanJobs) {
      const pageClsIds = pageClassIdsByJob.get(job.id);
      const matchedDuty = job.dutyId ? duties.find((d) => d.id === job.dutyId) : undefined;
      const targetClassIds = new Set<string>();
      if (job.classId) targetClassIds.add(job.classId);
      if (matchedDuty?.classId) targetClassIds.add(matchedDuty.classId);
      if (pageClsIds) {
        for (const cid of pageClsIds) targetClassIds.add(cid);
      }
      if (targetClassIds.size === 0 && targetExam.classId) {
        targetClassIds.add(targetExam.classId);
      }
      for (const cid of targetClassIds) {
        const b = buckets.get(cid);
        if (b && !b.scanJobs.some((existing) => existing.id === job.id)) {
          b.scanJobs.push(job);
        }
      }
    }

    const globalSchoolsMap = new Map<
      string,
      {
        schoolName: string;
        totalCount: number;
        uploadedCount: number;
        pendingCount: number;
        boysCount: number;
        girlsCount: number;
      }
    >();

    const classSummaries = Array.from(buckets.values())
      .map((b) => {
        const studentsList = Array.from(b.studentsMap.values());
        let boysTotal = 0;
        let girlsTotal = 0;
        let otherTotal = 0;
        let boysUploaded = 0;
        let girlsUploaded = 0;
        let otherUploaded = 0;
        let uploadedStudents = 0;

        const classSchoolsMap = new Map<
          string,
          {
            schoolName: string;
            totalCount: number;
            uploadedCount: number;
            pendingCount: number;
            boysCount: number;
            girlsCount: number;
          }
        >();

        const missingStudents: Array<{
          id: string;
          name: string;
          admissionNo: string;
          rollNo: string | null;
          gender: 'BOY' | 'GIRL' | 'OTHER';
          schoolName: string;
          sectionName: string;
        }> = [];

        let evaluatedCount = 0;
        let passedCount = 0;
        let pctSum = 0;

        for (const st of studentsList) {
          if (st.genderBucket === 'BOY') boysTotal += 1;
          else if (st.genderBucket === 'GIRL') girlsTotal += 1;
          else otherTotal += 1;

          if (st.uploaded) {
            uploadedStudents += 1;
            if (st.genderBucket === 'BOY') boysUploaded += 1;
            else if (st.genderBucket === 'GIRL') girlsUploaded += 1;
            else otherUploaded += 1;
          } else {
            if (missingStudents.length < 200) {
              missingStudents.push({
                id: st.id,
                name: `${st.firstName} ${st.lastName}`.trim(),
                admissionNo: st.admissionNo,
                rollNo: st.rollNo,
                gender: st.genderBucket,
                schoolName: st.schoolName,
                sectionName: st.sectionName,
              });
            }
          }

          const addToSchool = (
            map: Map<string, any>,
            schoolName: string
          ) => {
            const entry = map.get(schoolName) || {
              schoolName,
              totalCount: 0,
              uploadedCount: 0,
              pendingCount: 0,
              boysCount: 0,
              girlsCount: 0,
              otherCount: 0,
            };
            entry.totalCount += 1;
            if (st.uploaded) entry.uploadedCount += 1;
            else entry.pendingCount += 1;
            if (st.genderBucket === 'BOY') entry.boysCount += 1;
            else if (st.genderBucket === 'GIRL') entry.girlsCount += 1;
            else entry.otherCount += 1;
            map.set(schoolName, entry);
          };

          addToSchool(classSchoolsMap, st.schoolName);
          addToSchool(globalSchoolsMap, st.schoolName);

          const res = latestResultByStudent.get(st.id);
          if (res) {
            evaluatedCount += 1;
            if (res.isPassed) passedCount += 1;
            pctSum += Number(res.percentage || 0);
          }
        }

        const totalStudents = studentsList.length;
        const pendingStudents = Math.max(0, totalStudents - uploadedStudents);
        const flaggedPages = b.scanJobs.reduce((acc, j) => acc + (j.flaggedPages || 0), 0);
        const failedPages = b.scanJobs.reduce((acc, j) => acc + (j.failedPages || 0), 0);

        const teachers = b.duties.map((d) => {
          const dutyJobs = b.scanJobs.filter(
            (j) => j.dutyId === d.id || j.uploadedByUserId === d.teacherId
          );
          const lastUploadedAt = dutyJobs[0]?.createdAt || d.updatedAt;
          return {
            dutyId: d.id,
            teacherId: d.teacherId,
            teacherName: d.teacherName,
            teacherEmail: d.teacherEmail,
            status: d.status,
            uploadedCount: uploadedStudents > 0 ? uploadedStudents : d.uploadedCount,
            scanCount: dutyJobs.length,
            lastUploadedAt,
          };
        });

        const scans = b.scanJobs.map((j) => {
          const u = j.uploadedByUserId ? userMap.get(j.uploadedByUserId) : undefined;
          const matchingDuty =
            (j.dutyId ? b.duties.find((d) => d.id === j.dutyId) : undefined) ||
            (j.uploadedByUserId
              ? b.duties.find((d) => d.teacherId === j.uploadedByUserId)
              : undefined);
          return {
            id: j.id,
            originalFileName: j.originalFileName,
            status: j.status,
            totalPages: j.totalPages,
            processedPages: j.processedPages,
            flaggedPages: j.flaggedPages,
            failedPages: j.failedPages,
            uploadedByName: matchingDuty?.teacherName || u?.name || 'Admin / Staff',
            uploadedByEmail: u?.email || null,
            createdAt: j.createdAt,
            completedAt: j.completedAt,
          };
        });

        const schools = Array.from(classSchoolsMap.values()).sort(
          (a, c) => c.totalCount - a.totalCount
        );

        const students = studentsList
          .map((st) => ({
            id: st.id,
            name: `${st.firstName} ${st.lastName}`.trim(),
            admissionNo: st.admissionNo,
            rollNo: st.rollNo,
            gender: st.genderBucket,
            rawGender: st.rawGender,
            schoolName: st.schoolName,
            externalSchoolName: st.externalSchoolName,
            sectionName: st.sectionName,
            classId: b.classId,
            className: b.className,
            paperSetCode: st.paperSetCode,
            recordType: st.recordType,
            uploaded: st.uploaded,
          }))
          .sort((a, c) => {
            const rollCompare = (a.rollNo || '').localeCompare(c.rollNo || '', undefined, {
              numeric: true,
            });
            return rollCompare !== 0 ? rollCompare : a.name.localeCompare(c.name);
          });

        return {
          classId: b.classId,
          className: b.className,
          teachers,
          totalStudents,
          uploadedStudents,
          pendingStudents,
          flaggedPages,
          failedPages,
          boysTotal,
          girlsTotal,
          otherTotal,
          boysUploaded,
          girlsUploaded,
          otherUploaded,
          schools,
          missingStudents,
          students,
          scans,
          evaluation: {
            evaluatedCount,
            passedCount,
            avgPercentage:
              evaluatedCount > 0 ? Number((pctSum / evaluatedCount).toFixed(2)) : 0,
            latestVersion: latestEvaluation?.version ?? null,
            status: evaluatedCount > 0 ? 'PUBLISHED' : uploadedStudents > 0 ? 'READY' : 'PENDING',
          },
        };
      })
      .sort((a, b) => a.className.localeCompare(b.className, undefined, { numeric: true }));

    const globalSchools = Array.from(globalSchoolsMap.values()).sort(
      (a, b) => b.totalCount - a.totalCount
    );

    const totals = classSummaries.reduce(
      (acc, c) => {
        acc.totalClasses += 1;
        acc.totalStudents += c.totalStudents;
        acc.uploadedStudents += c.uploadedStudents;
        acc.pendingStudents += c.pendingStudents;
        acc.flaggedPages += c.flaggedPages;
        acc.boysTotal += c.boysTotal;
        acc.girlsTotal += c.girlsTotal;
        acc.otherTotal += c.otherTotal;
        acc.boysUploaded += c.boysUploaded;
        acc.girlsUploaded += c.girlsUploaded;
        acc.otherUploaded += c.otherUploaded;
        return acc;
      },
      {
        totalClasses: 0,
        totalStudents: 0,
        uploadedStudents: 0,
        pendingStudents: 0,
        flaggedPages: 0,
        boysTotal: 0,
        girlsTotal: 0,
        otherTotal: 0,
        boysUploaded: 0,
        girlsUploaded: 0,
        otherUploaded: 0,
        schoolCount: globalSchools.length,
      }
    );

    return {
      success: true,
      exams,
      selectedExam: targetExam,
      totals,
      schools: globalSchools,
      classes: classSummaries,
    };
  }

  async bulkUpdateStudentMeta(
    tenantId: string,
    actor: JwtPayload,
    body: {
      studentIds?: string[];
      gender?: string;
      externalSchoolName?: string | null;
      clearExternalSchool?: boolean;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const ids = Array.from(
      new Set(
        (Array.isArray(body?.studentIds) ? body.studentIds : [])
          .map((id) => String(id || '').trim())
          .filter(Boolean)
      )
    );
    if (ids.length === 0) {
      throw new BadRequestException('Select at least one student to update.');
    }
    if (ids.length > 500) {
      throw new BadRequestException('Cannot update more than 500 students in one batch.');
    }

    const data: Record<string, any> = {};
    if (body?.gender !== undefined) {
      const g = String(body.gender || '').trim().toUpperCase();
      if (!['MALE', 'FEMALE', 'OTHER'].includes(g)) {
        throw new BadRequestException('gender must be MALE, FEMALE, or OTHER.');
      }
      data.gender = g;
    }
    if (body?.clearExternalSchool) {
      data.externalSchoolName = null;
    } else if (body?.externalSchoolName !== undefined) {
      data.externalSchoolName = String(body.externalSchoolName || '').trim() || null;
    }

    if (Object.keys(data).length === 0) {
      throw new BadRequestException('Provide gender or externalSchoolName to update.');
    }

    const updated = await this.prisma.student.updateMany({
      where: { tenantId, id: { in: ids } },
      data,
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'OMR_HUB_STUDENT_META_UPDATED',
        resource: 'Student',
        details: { studentIds: ids, changes: data, updatedCount: updated.count },
      },
    });

    return {
      success: true,
      updatedCount: updated.count,
      changes: data,
    };
  }

  async listScanJobs(
    tenantId: string,
    query: {
      examId?: string;
      classId?: string;
      dutyId?: string;
      status?: string;
      page?: string;
      limit?: string;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const { page, limit, skip } = sanitizePagination(query?.page, query?.limit);
    const where: any = { tenantId };
    if (query?.examId?.trim()) where.examId = query.examId.trim();
    if (query?.dutyId?.trim()) where.dutyId = query.dutyId.trim();
    if (query?.status?.trim()) where.status = query.status.trim().toUpperCase();
    if (query?.classId?.trim()) {
      const filterClassId = query.classId.trim();
      where.OR = [
        { classId: filterClassId },
        {
          pages: {
            some: {
              student: { section: { classId: filterClassId } },
            },
          },
        },
      ];
    }

    const [total, scans] = await Promise.all([
      this.prisma.omrScanJob.count({ where }),
      this.prisma.omrScanJob.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          exam: {
            select: {
              id: true,
              title: true,
              paperCode: true,
              class: { select: { id: true, name: true } },
              subject: { select: { name: true, code: true } },
            },
          },
        },
      }),
    ]);

    const userIds = Array.from(
      new Set(scans.map((s: any) => s.uploadedByUserId).filter(Boolean))
    ) as string[];
    const classIds = Array.from(
      new Set(scans.map((s: any) => s.classId).filter(Boolean))
    ) as string[];

    const [users, duties, classes] = await Promise.all([
      userIds.length
        ? this.prisma.user.findMany({
            where: { id: { in: userIds } },
            select: { id: true, name: true, email: true },
          })
        : [],
      userIds.length
        ? this.prisma.omrTeacherDuty.findMany({
            where: { tenantId, teacherId: { in: userIds } },
            select: {
              id: true,
              examId: true,
              teacherId: true,
              classId: true,
              className: true,
              teacherName: true,
            },
          })
        : [],
      classIds.length
        ? this.prisma.class.findMany({
            where: { tenantId, id: { in: classIds } },
            select: { id: true, name: true },
          })
        : [],
    ]);

    const userMap = new Map<string, any>(users.map((u: any) => [u.id, u]));
    const classMap = new Map<string, any>(classes.map((c: any) => [c.id, c]));
    const dutyById = new Map<string, any>(duties.map((d: any) => [d.id, d]));
    const dutyByTeacher = new Map<string, any>();
    for (const d of duties) {
      dutyByTeacher.set(`${d.teacherId}:${d.examId}`, d);
      if (!dutyByTeacher.has(d.teacherId)) dutyByTeacher.set(d.teacherId, d);
    }

    const enrichedScans = scans.map((s: any) => {
      const u = s.uploadedByUserId ? userMap.get(s.uploadedByUserId) : undefined;
      const d =
        (s.dutyId ? dutyById.get(s.dutyId) : undefined) ||
        (s.uploadedByUserId
          ? dutyByTeacher.get(`${s.uploadedByUserId}:${s.examId}`) ||
            dutyByTeacher.get(s.uploadedByUserId)
          : undefined);
      const cls = s.classId ? classMap.get(s.classId) : undefined;
      return {
        ...s,
        uploadedByName: d?.teacherName || u?.name || 'Admin / Staff',
        uploadedByEmail: u?.email || null,
        assignedClass: cls?.name || d?.className || s.exam?.class?.name || null,
        classId: s.classId || d?.classId || s.exam?.class?.id || null,
      };
    });

    return {
      success: true,
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
      scans: enrichedScans,
    };
  }

  async getScanDetail(tenantId: string, scanJobId: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const scanJob = await this.prisma.omrScanJob.findFirst({
      where: { id: scanJobId, tenantId },
      include: {
        exam: {
          select: {
            id: true,
            title: true,
            paperCode: true,
            class: { select: { name: true } },
            subject: { select: { name: true, code: true } },
          },
        },
        pages: {
          orderBy: { pageIndex: 'asc' },
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                rollNo: true,
                admissionNo: true,
                section: { select: { name: true } },
              },
            },
            omrSheet: {
              select: {
                id: true,
                paperSetCode: true,
                generationNumber: true,
                templateCode: true,
                templateVersion: true,
                tokenHint: true,
              },
            },
            _count: {
              select: {
                responses: true,
              },
            },
          },
        },
      },
    });

    if (!scanJob) {
      throw new NotFoundException(`OMR scan job "${scanJobId}" not found for this school.`);
    }

    return { success: true, scanJob };
  }

  async getScanPages(tenantId: string, scanJobId: string) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exists = await this.prisma.omrScanJob.findFirst({
      where: { id: scanJobId, tenantId },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException(`OMR scan job "${scanJobId}" not found for this school.`);
    }

    const pages = await this.prisma.omrScanPage.findMany({
      where: { scanJobId, tenantId },
      orderBy: { pageIndex: 'asc' },
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            rollNo: true,
            admissionNo: true,
            section: { select: { name: true } },
          },
        },
        omrSheet: {
          select: {
            id: true,
            paperSetCode: true,
            generationNumber: true,
            templateCode: true,
            templateVersion: true,
          },
        },
      },
    });

    return { success: true, pages };
  }

  async getScanPageImagePath(
    tenantId: string,
    scanJobId: string,
    pageId: string,
    kind: 'aligned' | 'raw' = 'aligned'
  ): Promise<string> {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const page = await this.prisma.omrScanPage.findFirst({
      where: { id: pageId, scanJobId, tenantId },
      select: { alignedPageImagePath: true, rawPageImagePath: true },
    });
    if (!page) {
      throw new NotFoundException(`Scan page "${pageId}" not found for this school.`);
    }

    const chosen =
      kind === 'raw'
        ? page.rawPageImagePath || page.alignedPageImagePath
        : page.alignedPageImagePath || page.rawPageImagePath;
    if (!chosen) {
      throw new NotFoundException('No preview image available for this scan page.');
    }

    const resolved = path.resolve(chosen);
    const tenantRoot = path.resolve(this.storageRoot, tenantId);
    if (!resolved.startsWith(tenantRoot) || !fs.existsSync(resolved)) {
      throw new NotFoundException('Preview image file not found on storage.');
    }

    return resolved;
  }

  async getScanPageImageData(
    tenantId: string,
    scanJobId: string,
    pageId: string,
    kind: 'aligned' | 'raw' = 'aligned'
  ): Promise<{ buffer: Buffer; mimeType: string }> {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const page = await this.prisma.omrScanPage.findFirst({
      where: { id: pageId, scanJobId, tenantId },
      select: {
        examId: true,
        pageIndex: true,
        alignedPageImagePath: true,
        rawPageImagePath: true,
      },
    });
    if (!page) {
      throw new NotFoundException(`Scan page "${pageId}" not found for this school.`);
    }

    const chosen =
      kind === 'raw'
        ? page.rawPageImagePath || page.alignedPageImagePath
        : page.alignedPageImagePath || page.rawPageImagePath;

    const resolvedLocal =
      this.resolveLocalPageImagePath(
        tenantId,
        page.examId,
        scanJobId,
        chosen,
        page.pageIndex,
        kind
      ) ||
      this.resolveLocalPageImagePath(
        tenantId,
        page.examId,
        scanJobId,
        kind === 'raw' ? page.alignedPageImagePath : page.rawPageImagePath,
        page.pageIndex,
        kind === 'raw' ? 'aligned' : 'raw'
      );

    if (resolvedLocal) {
      const buffer = await fsp.readFile(resolvedLocal);
      void this.ensureVariantSyncedToR2(tenantId, scanJobId, pageId, kind, resolvedLocal);
      return { buffer, mimeType: this.inferImageMimeType(resolvedLocal) };
    }

    const r2 = this.getR2Client();
    if (r2) {
      const bucket = this.getR2Bucket();
      const kindsToTry: Array<'aligned' | 'raw'> =
        kind === 'raw' ? ['raw', 'aligned'] : ['aligned', 'raw'];
      for (const candidateKind of kindsToTry) {
        const key = this.getScanPageR2Key(tenantId, scanJobId, pageId, candidateKind);
        try {
          const obj = await r2.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
          if (obj.Body) {
            const bytes = await obj.Body.transformToByteArray();
            return {
              buffer: Buffer.from(bytes),
              mimeType: obj.ContentType || this.inferImageMimeType(chosen),
            };
          }
        } catch (err: any) {
          const status = err?.$metadata?.httpStatusCode;
          if (status !== 404 && err?.name !== 'NoSuchKey') {
            console.warn(`OMR R2 fetch failed for ${key}:`, err?.message || err);
          }
        }
      }
    }

    throw new NotFoundException('Preview image file not found on storage.');
  }

  async getScanResponses(
    tenantId: string,
    scanJobId: string,
    query: { scanPageId?: string; needsReview?: string }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const exists = await this.prisma.omrScanJob.findFirst({
      where: { id: scanJobId, tenantId },
      select: { id: true },
    });
    if (!exists) {
      throw new NotFoundException(`OMR scan job "${scanJobId}" not found for this school.`);
    }

    const where: any = { tenantId, scanJobId };
    if (query?.scanPageId?.trim()) where.scanPageId = query.scanPageId.trim();
    if (query?.needsReview === 'true') where.needsReview = true;

    const responses = await this.prisma.omrScanResponse.findMany({
      where,
      orderBy: [{ omrPageNumber: 'asc' }, { printedQuestionNumber: 'asc' }],
      include: {
        corrections: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    return { success: true, responses };
  }

  async reprocessScanJob(
    tenantId: string,
    scanJobId: string,
    actor: JwtPayload,
    body?: { calibrationConfig?: any; synchronous?: boolean }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const job = await this.prisma.omrScanJob.findFirst({
      where: { id: scanJobId, tenantId },
    });
    if (!job) {
      throw new NotFoundException(`OMR scan job "${scanJobId}" not found for this school.`);
    }
    if (!fs.existsSync(job.originalStoragePath)) {
      throw new NotFoundException('Original scan file is missing; cannot reprocess.');
    }

    const nextCalibration = body?.calibrationConfig
      ? this.sanitizeCalibration(body.calibrationConfig)
      : (job.calibrationConfig as any);

    const resetJob = await this.prisma.omrScanJob.update({
      where: { id: job.id },
      data: {
        status: 'QUEUED',
        calibrationConfig: nextCalibration,
        errorSummary: null,
        processedPages: 0,
        flaggedPages: 0,
        failedPages: 0,
      },
    });

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'OMR_SCAN_REPROCESSED',
        resource: 'OmrScanJob',
        details: { scanJobId: job.id, examId: job.examId, calibration: nextCalibration },
      },
    });

    if (body?.synchronous) {
      await this.executeWorkerForScanJob(job.id);
      const finished = await this.prisma.omrScanJob.findUnique({ where: { id: job.id } });
      return { success: true, scanJob: finished };
    }

    setImmediate(() => {
      void this.executeWorkerForScanJob(job.id);
    });

    return { success: true, scanJob: resetJob };
  }

  async submitManualReview(
    tenantId: string,
    scanJobId: string,
    actor: JwtPayload,
    body: {
      corrections?: Array<{
        responseId?: string;
        correctedOption?: string | null;
        reason?: string;
      }>;
    }
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const job = await this.prisma.omrScanJob.findFirst({
      where: { id: scanJobId, tenantId },
      select: { id: true, examId: true },
    });
    if (!job) {
      throw new NotFoundException(`OMR scan job "${scanJobId}" not found for this school.`);
    }

    const items = Array.isArray(body?.corrections) ? body.corrections : [];
    if (items.length === 0) {
      throw new BadRequestException('At least one correction entry is required.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedResponses = [];

      for (const item of items) {
        const responseId = (item?.responseId || '').trim();
        const reason = (item?.reason || '').trim();
        if (!responseId) {
          throw new BadRequestException('Each correction requires a valid responseId.');
        }
        if (reason.length < 3) {
          throw new BadRequestException(
            'A review reason (minimum 3 characters) is required for audit compliance.'
          );
        }

        const existing = await tx.omrScanResponse.findFirst({
          where: { id: responseId, scanJobId, tenantId },
        });
        if (!existing) {
          throw new NotFoundException(
            `OMR response "${responseId}" not found in scan job "${scanJobId}".`
          );
        }

        const rawOpt =
          item.correctedOption === null || item.correctedOption === undefined
            ? ''
            : String(item.correctedOption).trim().toUpperCase();
        if (!ALLOWED_VALID_OPTIONS.has(rawOpt)) {
          throw new BadRequestException(
            `Invalid correctedOption "${rawOpt}". Allowed: A, B, C, D, E, BLANK.`
          );
        }

        const normalizedFinal = rawOpt === '' || rawOpt === 'BLANK' ? null : rawOpt;

        await tx.omrScanCorrection.create({
          data: {
            tenantId,
            responseId: existing.id,
            previousOption: existing.finalOption,
            correctedOption: normalizedFinal,
            previousStatus: existing.detectionStatus,
            correctedByUserId: actor.sub || 'unknown',
            correctedByName: actor.name || actor.email || 'Staff Reviewer',
            reason,
          },
        });

        // Update review decision while preserving machine-detected fields immutably
        const updated = await tx.omrScanResponse.update({
          where: { id: existing.id },
          data: {
            finalOption: normalizedFinal,
            isManuallyCorrected: true,
            needsReview: false,
            correctedByUserId: actor.sub || null,
            correctedAt: new Date(),
            correctionReason: reason,
          },
          include: {
            corrections: { orderBy: { createdAt: 'desc' } },
          },
        });
        updatedResponses.push(updated);
      }

      // Refresh job review status cleanly
      const remainingReview = await tx.omrScanResponse.count({
        where: { scanJobId, tenantId, needsReview: true },
      });

      const jobRow = await tx.omrScanJob.findUnique({ where: { id: scanJobId } });
      if (jobRow && jobRow.status !== 'FAILED' && jobRow.status !== 'PARTIAL_FAILED') {
        await tx.omrScanJob.update({
          where: { id: scanJobId },
          data: {
            status: remainingReview > 0 ? 'NEEDS_REVIEW' : 'COMPLETED',
            flaggedPages:
              remainingReview === 0
                ? 0
                : await tx.omrScanPage.count({
                    where: {
                      scanJobId,
                      responses: { some: { needsReview: true } },
                    },
                  }),
          },
        });
      }

      await tx.auditLog?.create({
        data: {
          tenantId,
          userId: actor.sub || null,
          action: 'OMR_SCAN_MANUAL_CORRECTION',
          resource: 'OmrScanJob',
          details: {
            scanJobId,
            examId: job.examId,
            correctedCount: updatedResponses.length,
            remainingNeedsReview: remainingReview,
          },
        },
      });

      return { updatedResponses, remainingNeedsReview: remainingReview };
    });

    return { success: true, ...result };
  }

  /**
   * 1-click Instant OMR Result: auto-approves detected bubbles on the scanned page
   * and immediately grades them against the Exam's Answer Key (or QuestionOption.isCorrect)
   * without requiring multi-step manual review or approval.
   */
  async instantGradeScanPage(
    tenantId: string,
    scanJobId: string,
    pageId: string,
    actor: JwtPayload
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const page = await this.prisma.omrScanPage.findFirst({
      where: { id: pageId, scanJobId, tenantId },
      include: {
        student: { select: { firstName: true, lastName: true, admissionNo: true, rollNo: true } },
        responses: { orderBy: { printedQuestionNumber: 'asc' } },
        scanJob: { select: { id: true, examId: true } },
      },
    });
    if (!page) {
      throw new NotFoundException('Scanned OMR page not found for this school.');
    }

    const exam = await this.prisma.exam.findFirst({
      where: { id: page.scanJob.examId, tenantId },
      include: {
        examQuestions: {
          orderBy: { questionNumber: 'asc' },
          include: {
            question: {
              include: { options: { select: { label: true, isCorrect: true } } },
            },
          },
        },
        answerKeys: {
          where: { isActive: true },
          orderBy: { version: 'desc' },
          take: 1,
          include: { entries: true },
        },
      },
    });
    if (!exam) {
      throw new NotFoundException('Examination not found for this scan.');
    }

    // Auto-clear any pending review flags using detected options so workflow isn't blocked
    const pendingIds = page.responses.filter((r) => r.needsReview).map((r) => r.id);
    if (pendingIds.length > 0) {
      await this.prisma.omrScanResponse.updateMany({
        where: { id: { in: pendingIds }, tenantId },
        data: { needsReview: false },
      });
    }

    const activeKeyEntries = new Map(
      (exam.answerKeys?.[0]?.entries || []).map((e) => [e.examQuestionId, e])
    );
    const eqById = new Map(exam.examQuestions.map((eq) => [eq.id, eq]));
    const eqByNo = new Map(exam.examQuestions.map((eq) => [eq.questionNumber, eq]));

    let correctCount = 0;
    let incorrectCount = 0;
    let unansweredCount = 0;
    let obtainedMarks = 0;
    let maxMarks = 0;

    const gradedQuestions = page.responses.map((resp) => {
      const eq =
        (resp.examQuestionId ? eqById.get(resp.examQuestionId) : undefined) ||
        (resp.baseQuestionNumber ? eqByNo.get(resp.baseQuestionNumber) : undefined) ||
        eqByNo.get(resp.printedQuestionNumber);

      const keyEntry = eq ? activeKeyEntries.get(eq.id) : undefined;
      const correctOptions: string[] = keyEntry?.correctOptionLabels?.length
        ? keyEntry.correctOptionLabels.map((l) => l.trim().toUpperCase())
        : (eq?.question?.options || [])
            .filter((o) => o.isCorrect)
            .map((o) => o.label.trim().toUpperCase());

      const posMarks = Number(keyEntry?.correctMarks ?? eq?.marks ?? 1);
      const negMarks = Number(keyEntry?.negativeMarks ?? eq?.negativeMarks ?? 0);
      maxMarks += posMarks;

      const marked = (resp.finalOption || resp.detectedOption || '').trim().toUpperCase();
      const isBlank = !marked || marked === 'BLANK';

      let isCorrect = false;
      let marksAwarded = 0;

      if (isBlank) {
        unansweredCount += 1;
      } else if (correctOptions.includes(marked)) {
        isCorrect = true;
        correctCount += 1;
        marksAwarded = posMarks;
      } else {
        incorrectCount += 1;
        marksAwarded = -negMarks;
      }
      obtainedMarks += marksAwarded;

      return {
        printedQuestionNumber: resp.printedQuestionNumber,
        markedOption: isBlank ? null : marked,
        correctOptions,
        isCorrect,
        isBlank,
        marksAwarded: Number(marksAwarded.toFixed(2)),
      };
    });

    const percentage =
      maxMarks > 0 ? Number(((obtainedMarks / maxMarks) * 100).toFixed(2)) : 0;

    await this.prisma.auditLog?.create({
      data: {
        tenantId,
        userId: actor.sub || null,
        action: 'OMR_INSTANT_RESULT_GENERATED',
        resource: 'OmrScanPage',
        details: {
          scanJobId,
          pageId,
          examId: exam.id,
          obtainedMarks,
          maxMarks,
          percentage,
        },
      },
    });

    return {
      success: true,
      result: {
        examTitle: exam.title,
        studentName: page.student
          ? `${page.student.firstName} ${page.student.lastName}`.trim()
          : `Page #${page.pageIndex}`,
        admissionNo: page.student?.admissionNo || '-',
        paperSetCode: page.paperSetCode || 'MASTER',
        correctCount,
        incorrectCount,
        unansweredCount,
        obtainedMarks: Number(obtainedMarks.toFixed(2)),
        maxMarks: Number(maxMarks.toFixed(2)),
        percentage,
        questions: gradedQuestions,
      },
    };
  }

  private async scoreAndRankOmrPages(
    tenantId: string,
    examId: string,
    rawPages: Array<{
      id: string;
      pageIndex: number;
      studentId: string | null;
      studentExamId: string | null;
      paperSetCode: string | null;
      student: {
        id: string;
        firstName: string;
        lastName: string;
        admissionNo: string;
        rollNo: string | null;
        gender?: string | null;
        externalSchoolName?: string | null;
        section?: {
          name: string;
          class?: { id: string; name: string } | null;
        } | null;
      } | null;
      responses: Array<{
        id: string;
        printedQuestionNumber: number;
        baseQuestionNumber: number | null;
        examQuestionId: string | null;
        detectedOption: string | null;
        finalOption: string | null;
        needsReview: boolean;
      }>;
    }>,
    actor: JwtPayload,
    options: { publish?: boolean; classLabel?: string; publishSource?: string } = {}
  ) {
    const exam = await this.prisma.exam.findFirst({
      where: { id: examId, tenantId },
      include: {
        tenant: { select: { name: true, schoolCode: true, city: true, state: true, logoUrl: true } },
        subject: { select: { name: true } },
        class: { select: { id: true, name: true } },
        paperSets: {
          select: { id: true, setCode: true, questionMapping: true },
        },
        examQuestions: {
          orderBy: { questionNumber: 'asc' },
          include: {
            question: { include: { options: { select: { label: true, isCorrect: true } } } },
          },
        },
        answerKeys: {
          where: { isActive: true },
          orderBy: [{ isFrozen: 'desc' }, { version: 'desc' }],
          take: 1,
          include: { entries: true },
        },
      },
    });
    if (!exam) {
      throw new NotFoundException('Examination not found for evaluation.');
    }

    const defaultSchoolName = exam.tenant?.name || 'Home School';

    // Auto-clear all pending review flags across processed pages in chunks
    const allPendingIds = rawPages
      .flatMap((p) => p.responses)
      .filter((r) => r.needsReview)
      .map((r) => r.id);
    if (allPendingIds.length > 0) {
      for (let i = 0; i < allPendingIds.length; i += 500) {
        const chunk = allPendingIds.slice(i, i + 500);
        await this.prisma.omrScanResponse.updateMany({
          where: { id: { in: chunk }, tenantId },
          data: { needsReview: false },
        });
      }
    }

    const activeKeyEntries = new Map(
      (exam.answerKeys?.[0]?.entries || []).map((e) => [e.examQuestionId, e])
    );
    const activeKeyPaperSetId = exam.answerKeys?.[0]?.paperSetId || null;
    const eqById = new Map(exam.examQuestions.map((eq) => [eq.id, eq]));
    const eqByNo = new Map(exam.examQuestions.map((eq) => [eq.questionNumber, eq]));

    // Build inverse option permutation maps by paperSetCode -> examQuestionId
    const inversePermBySetAndQ = new Map<string, Record<string, string>>();
    for (const ps of exam.paperSets || []) {
      const mapping = Array.isArray(ps.questionMapping) ? (ps.questionMapping as any[]) : [];
      for (const m of mapping) {
        if (m?.examQuestionId && m?.optionPermutation) {
          inversePermBySetAndQ.set(
            `${ps.setCode}:${m.examQuestionId}`,
            invertOptionPermutation(m.optionPermutation)
          );
        }
      }
    }

    const gradedPages = rawPages.map((page) => {
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;
      let obtainedMarks = 0;
      let maxMarks = 0;
      const setCode = page.paperSetCode || 'MASTER';

      const questions = page.responses.map((resp) => {
        const eq =
          (resp.examQuestionId ? eqById.get(resp.examQuestionId) : undefined) ||
          (resp.baseQuestionNumber ? eqByNo.get(resp.baseQuestionNumber) : undefined) ||
          eqByNo.get(resp.printedQuestionNumber);

        const keyEntry = eq ? activeKeyEntries.get(eq.id) : undefined;
        const correctOptions: string[] = keyEntry?.correctOptionLabels?.length
          ? keyEntry.correctOptionLabels.map((l) => l.trim().toUpperCase())
          : (eq?.question?.options || [])
              .filter((o) => o.isCorrect)
              .map((o) => o.label.trim().toUpperCase());

        const posMarks = Number(keyEntry?.correctMarks ?? eq?.marks ?? 1);
        const negMarks = Number(keyEntry?.negativeMarks ?? eq?.negativeMarks ?? 0);
        maxMarks += posMarks;

        const rawMarked = (resp.finalOption || resp.detectedOption || '').trim().toUpperCase();
        const inversePerm =
          !activeKeyPaperSetId && eq
            ? inversePermBySetAndQ.get(`${setCode}:${eq.id}`) || null
            : null;
        const canonicalLabels = canonicalizeOptionResponse(rawMarked, inversePerm);
        const marked = canonicalLabels[0] || '';
        const isBlank = canonicalLabels.length === 0;

        let isCorrect = false;
        let marksAwarded = 0;

        if (isBlank) {
          unansweredCount += 1;
        } else if (correctOptions.includes(marked)) {
          isCorrect = true;
          correctCount += 1;
          marksAwarded = posMarks;
        } else {
          incorrectCount += 1;
          marksAwarded = -negMarks;
        }
        obtainedMarks += marksAwarded;

        return {
          printedQuestionNumber: resp.printedQuestionNumber,
          markedOption: isBlank ? null : rawMarked,
          correctOptions,
          isCorrect,
          isBlank,
          marksAwarded: Number(marksAwarded.toFixed(2)),
        };
      });

      const percentage =
        maxMarks > 0 ? Number(((obtainedMarks / maxMarks) * 100).toFixed(2)) : 0;

      return {
        pageId: page.id,
        pageIndex: page.pageIndex,
        examId: exam.id,
        examTitle: exam.title,
        studentId: page.studentId,
        studentExamId: page.studentExamId,
        studentName: page.student
          ? `${page.student.firstName} ${page.student.lastName}`.trim()
          : `Page #${page.pageIndex}`,
        admissionNo: page.student?.admissionNo || '-',
        rollNo: page.student?.rollNo || '-',
        gender: this.normalizeGenderBucket(page.student?.gender),
        schoolName: (page.student?.externalSchoolName || '').trim() || defaultSchoolName,
        classId: page.student?.section?.class?.id || exam.class?.id || null,
        className: page.student?.section?.class?.name || options.classLabel || exam.class?.name || '-',
        sectionName: page.student?.section?.name || '-',
        paperSetCode: setCode,
        correctCount,
        incorrectCount,
        unansweredCount,
        obtainedMarks: Number(obtainedMarks.toFixed(2)),
        maxMarks: Number(maxMarks.toFixed(2)),
        percentage,
        isPassed: percentage >= 33,
        questions,
      };
    });

    const sorted = [...gradedPages].sort((a, b) => {
      if (b.percentage !== a.percentage) return b.percentage - a.percentage;
      if (b.obtainedMarks !== a.obtainedMarks) return b.obtainedMarks - a.obtainedMarks;
      if (a.incorrectCount !== b.incorrectCount) return a.incorrectCount - b.incorrectCount;
      return String(a.admissionNo || '').localeCompare(String(b.admissionNo || ''));
    });

    const rankByPageId = new Map<string, number>();
    let currentRank = 1;
    sorted.forEach((s, idx) => {
      if (idx > 0) {
        const prev = sorted[idx - 1];
        if (s.percentage !== prev.percentage || s.obtainedMarks !== prev.obtainedMarks) {
          currentRank = idx + 1;
        }
      }
      rankByPageId.set(s.pageId, currentRank);
    });

    const students = sorted.map((s) => ({
      ...s,
      rank: rankByPageId.get(s.pageId) || 1,
      isBlankSheet: s.questions.length > 0 && s.unansweredCount === s.questions.length,
    }));

    let publishedCount = 0;
    if (options.publish && students.length > 0) {
      const validStudents = students.filter((s) => s.studentId && s.studentExamId);
      if (validStudents.length > 0) {
        const now = new Date();
        await this.prisma.$transaction(
          async (tx) => {
            const latestEval = await tx.examEvaluation.findFirst({
              where: { tenantId, examId: exam.id },
              orderBy: { version: 'desc' },
              select: { version: true },
            });
            const nextVersion = (latestEval?.version || 0) + 1;

            const evaluation = await tx.examEvaluation.create({
              data: {
                tenantId,
                examId: exam.id,
                version: nextVersion,
                answerKeyVersion: exam.answerKeys?.[0]?.version || 1,
                answerKeySnapshot: {},
                status: 'PUBLISHED',
                evaluatedCount: validStudents.length,
                approvedByUserId: actor.sub || null,
                approvedAt: now,
                publishedAt: now,
              },
            });

            await tx.studentExamResult.updateMany({
              where: { tenantId, examId: exam.id, isLatestPublished: true },
              data: { isLatestPublished: false },
            });

            const resultRows = validStudents.map((st) => ({
              tenantId,
              examId: exam.id,
              examEvaluationId: evaluation.id,
              studentExamId: st.studentExamId!,
              studentId: st.studentId!,
              paperSetCode: st.paperSetCode,
              scanPageId: st.pageId,
              evaluationVersion: nextVersion,
              answerKeyVersion: exam.answerKeys?.[0]?.version || 1,
              sectionScores: [],
              totalMarks: st.maxMarks,
              maxMarks: st.maxMarks,
              obtainedMarks: st.obtainedMarks,
              percentage: st.percentage,
              grade:
                st.percentage >= 90
                  ? 'A+'
                  : st.percentage >= 80
                  ? 'A'
                  : st.percentage >= 70
                  ? 'B'
                  : st.percentage >= 60
                  ? 'C'
                  : st.percentage >= 40
                  ? 'D'
                  : 'F',
              isPassed: st.percentage >= 33,
              passingMarks: Number((st.maxMarks * 0.33).toFixed(2)),
              correctCount: st.correctCount,
              incorrectCount: st.incorrectCount,
              unansweredCount: st.unansweredCount,
              isPublished: true,
              isLatestPublished: true,
              publishedAt: now,
            }));

            for (let i = 0; i < resultRows.length; i += 500) {
              await tx.studentExamResult.createMany({
                data: resultRows.slice(i, i + 500),
              });
            }

            await tx.resultPublication.updateMany({
              where: { tenantId, examId: exam.id, isActive: true },
              data: { isActive: false },
            });
            await tx.resultPublication.create({
              data: {
                tenantId,
                examId: exam.id,
                examEvaluationId: evaluation.id,
                version: nextVersion,
                isActive: true,
                publishedByUserId: actor.sub || 'system',
                summarySnapshot: {
                  publishedCount: validStudents.length,
                  source: options.publishSource || 'OMR_SCANNER',
                },
                notes: 'Published directly from OMR Scanner',
              },
            });

            publishedCount = validStudents.length;
          },
          { timeout: 60000 }
        );
      }
    }

    return {
      success: true,
      published: Boolean(options.publish),
      publishedCount,
      school: {
        name: exam.tenant?.name || 'School',
        schoolCode: exam.tenant?.schoolCode || '',
        city: exam.tenant?.city || '',
        state: exam.tenant?.state || '',
        logoUrl: exam.tenant?.logoUrl || null,
      },
      examTitle: exam.title,
      subjectName: exam.subject?.name || '',
      className: options.classLabel || exam.class?.name || '',
      gradedCount: students.length,
      students,
    };
  }

  /**
   * Grades ALL processed pages in an OMR Scan Job (single or multi-page PDF) against
   * the Exam's Answer Key, ranks students, and optionally publishes straight to Published Results.
   */
  async gradeScanJobBatch(
    tenantId: string,
    scanJobId: string,
    actor: JwtPayload,
    options: { publish?: boolean } = {}
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    const job = await this.prisma.omrScanJob.findFirst({
      where: { id: scanJobId, tenantId },
      include: {
        pages: {
          where: { status: 'PROCESSED' },
          orderBy: { pageIndex: 'asc' },
          include: {
            student: {
              select: {
                id: true,
                firstName: true,
                lastName: true,
                admissionNo: true,
                rollNo: true,
                gender: true,
                externalSchoolName: true,
                section: { select: { name: true, class: { select: { id: true, name: true } } } },
              },
            },
            responses: { orderBy: { printedQuestionNumber: 'asc' } },
          },
        },
      },
    });
    if (!job) {
      throw new NotFoundException(`OMR Scan Job "${scanJobId}" not found for this school.`);
    }

    return this.scoreAndRankOmrPages(tenantId, job.examId, job.pages, actor, {
      publish: options.publish,
      publishSource: 'OMR_SCANNER',
    });
  }

  /**
   * Class-Wise On-Demand Result Checking & Evaluation:
   * Consolidates the latest PROCESSED OMR sheet per student across all scan jobs belonging
   * to a class, grades them cleanly with School + Gender breakdown, and optionally publishes.
   */
  async gradeClassBatch(
    tenantId: string,
    examId: string,
    classId: string,
    actor: JwtPayload,
    options: { publish?: boolean } = {}
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);
    if (!examId?.trim() || !classId?.trim()) {
      throw new BadRequestException('Both examId and classId are required.');
    }

    const [cls, pages] = await Promise.all([
      this.prisma.class.findFirst({
        where: { id: classId, tenantId },
        select: { id: true, name: true },
      }),
      this.prisma.omrScanPage.findMany({
        where: {
          tenantId,
          examId,
          status: 'PROCESSED',
          OR: [
            { student: { section: { classId } } },
            { AND: [{ studentId: null }, { scanJob: { classId } }] },
          ],
        },
        orderBy: [{ createdAt: 'desc' }, { pageIndex: 'asc' }],
        include: {
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              admissionNo: true,
              rollNo: true,
              gender: true,
              recordType: true,
              externalSchoolName: true,
              section: { select: { name: true, class: { select: { id: true, name: true } } } },
            },
          },
          responses: { orderBy: { printedQuestionNumber: 'asc' } },
        },
      }),
    ]);

    // Deduplicate: keep only the newest PROCESSED page per unique student (or page id if unmapped)
    const dedupedPages: typeof pages = [];
    const seenKeys = new Set<string>();
    for (const p of pages) {
      const key = p.studentExamId || p.studentId || p.id;
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
      dedupedPages.push(p);
    }

    const result = await this.scoreAndRankOmrPages(
      tenantId,
      examId,
      dedupedPages,
      actor,
      {
        publish: options.publish,
        classLabel: cls?.name || undefined,
        publishSource: 'OMR_CLASS_HUB',
      }
    );

    if (options.publish && result.publishedCount > 0) {
      await this.prisma.omrTeacherDuty.updateMany({
        where: { tenantId, examId, classId },
        data: { status: 'EVALUATED' },
      });
    }

    return {
      ...result,
      classId,
    };
  }

  /**
   * Consolidated Multi-Exam Dual Merit Engine (Class-Wise Top 3 + Final Overall Top 3):
   * Evaluates every student across selected class-level exams strictly against their own
   * Exam's Answer Key, then ranks both within each Class (Class Top 3) and across ALL
   * participating students combined (Final Overall Top 3).
   */
  async computeConsolidatedMerit(
    tenantId: string,
    actor: JwtPayload,
    body: { examIds?: string[]; publish?: boolean } = {}
  ) {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const requestedIds = Array.isArray(body?.examIds)
      ? Array.from(new Set(body.examIds.map((id) => String(id || '').trim()).filter(Boolean)))
      : [];

    const examWhere: any = { tenantId };
    if (requestedIds.length > 0) {
      examWhere.id = { in: requestedIds };
    } else {
      examWhere.status = { in: ['PUBLISHED', 'COMPLETED'] };
    }

    const targetExams = await this.prisma.exam.findMany({
      where: examWhere,
      orderBy: [{ createdAt: 'desc' }],
      select: {
        id: true,
        title: true,
        status: true,
        classId: true,
        class: { select: { id: true, name: true } },
        subject: { select: { name: true } },
      },
    });

    if (targetExams.length === 0) {
      throw new NotFoundException('No examinations found for consolidated merit calculation.');
    }

    const allGradedStudents: Array<{
      pageId: string;
      examId: string;
      examTitle: string;
      studentId: string | null;
      studentExamId: string | null;
      studentName: string;
      admissionNo: string;
      rollNo: string;
      gender: 'BOY' | 'GIRL' | 'OTHER';
      schoolName: string;
      classId: string | null;
      className: string;
      sectionName: string;
      paperSetCode: string;
      correctCount: number;
      incorrectCount: number;
      unansweredCount: number;
      obtainedMarks: number;
      maxMarks: number;
      percentage: number;
      isPassed: boolean;
      isBlankSheet: boolean;
      classRank: number;
      overallRank: number;
    }> = [];

    const examSummaries: Array<{
      examId: string;
      examTitle: string;
      className: string;
      gradedCount: number;
      publishedCount: number;
      avgPct: number;
    }> = [];

    let totalPublishedCount = 0;

    for (const ex of targetExams) {
      const pages = await this.prisma.omrScanPage.findMany({
        where: {
          tenantId,
          examId: ex.id,
          status: 'PROCESSED',
        },
        orderBy: [{ createdAt: 'desc' }, { pageIndex: 'asc' }],
        include: {
          student: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              admissionNo: true,
              rollNo: true,
              gender: true,
              recordType: true,
              externalSchoolName: true,
              section: {
                select: {
                  name: true,
                  class: { select: { id: true, name: true } },
                },
              },
            },
          },
          responses: { orderBy: { printedQuestionNumber: 'asc' } },
        },
      });

      const dedupedPages: typeof pages = [];
      const seenKeys = new Set<string>();
      for (const p of pages) {
        const key = p.studentExamId || p.studentId || p.id;
        if (seenKeys.has(key)) continue;
        seenKeys.add(key);
        dedupedPages.push(p);
      }

      if (dedupedPages.length === 0) {
        examSummaries.push({
          examId: ex.id,
          examTitle: ex.title,
          className: ex.class?.name || '-',
          gradedCount: 0,
          publishedCount: 0,
          avgPct: 0,
        });
        continue;
      }

      const examResult = await this.scoreAndRankOmrPages(
        tenantId,
        ex.id,
        dedupedPages,
        actor,
        {
          publish: Boolean(body?.publish),
          classLabel: ex.class?.name || undefined,
          publishSource: 'CONSOLIDATED_MERIT_HUB',
        }
      );

      if (body?.publish && examResult.publishedCount > 0) {
        await this.prisma.omrTeacherDuty.updateMany({
          where: { tenantId, examId: ex.id },
          data: { status: 'EVALUATED' },
        });
      }

      totalPublishedCount += examResult.publishedCount;
      const pctSum = examResult.students.reduce((sum, st) => sum + st.percentage, 0);
      examSummaries.push({
        examId: ex.id,
        examTitle: ex.title,
        className: ex.class?.name || '-',
        gradedCount: examResult.students.length,
        publishedCount: examResult.publishedCount,
        avgPct: examResult.students.length
          ? Number((pctSum / examResult.students.length).toFixed(2))
          : 0,
      });

      for (const st of examResult.students) {
        allGradedStudents.push({
          pageId: st.pageId,
          examId: st.examId,
          examTitle: st.examTitle,
          studentId: st.studentId,
          studentExamId: st.studentExamId,
          studentName: st.studentName,
          admissionNo: st.admissionNo,
          rollNo: st.rollNo,
          gender: st.gender,
          schoolName: st.schoolName,
          classId: st.classId,
          className: st.className,
          sectionName: st.sectionName,
          paperSetCode: st.paperSetCode,
          correctCount: st.correctCount,
          incorrectCount: st.incorrectCount,
          unansweredCount: st.unansweredCount,
          obtainedMarks: st.obtainedMarks,
          maxMarks: st.maxMarks,
          percentage: st.percentage,
          isPassed: st.isPassed,
          isBlankSheet: st.isBlankSheet,
          classRank: 1,
          overallRank: 1,
        });
      }
    }

    const compareMerit = (
      a: (typeof allGradedStudents)[number],
      b: (typeof allGradedStudents)[number]
    ) => {
      if (b.percentage !== a.percentage) return b.percentage - a.percentage;
      if (b.obtainedMarks !== a.obtainedMarks) return b.obtainedMarks - a.obtainedMarks;
      if (a.incorrectCount !== b.incorrectCount) return a.incorrectCount - b.incorrectCount;
      return String(a.admissionNo || '').localeCompare(String(b.admissionNo || ''));
    };

    // 1. Overall combined merit across ALL selected exams & classes
    const overallSorted = [...allGradedStudents].sort(compareMerit);
    let currentOverallRank = 1;
    overallSorted.forEach((s, idx) => {
      if (idx > 0) {
        const prev = overallSorted[idx - 1];
        if (s.percentage !== prev.percentage || s.obtainedMarks !== prev.obtainedMarks) {
          currentOverallRank = idx + 1;
        }
      }
      s.overallRank = currentOverallRank;
    });

    // 2. Class-wise grouping & Top 3 per class
    const byClass = new Map<string, typeof overallSorted>();
    for (const s of overallSorted) {
      const clsKey = s.className || 'Unassigned';
      const arr = byClass.get(clsKey) || [];
      arr.push(s);
      byClass.set(clsKey, arr);
    }

    const classSummaries = Array.from(byClass.entries())
      .map(([className, list]) => {
        const classSorted = [...list].sort(compareMerit);
        let cRank = 1;
        classSorted.forEach((s, idx) => {
          if (idx > 0) {
            const prev = classSorted[idx - 1];
            if (s.percentage !== prev.percentage || s.obtainedMarks !== prev.obtainedMarks) {
              cRank = idx + 1;
            }
          }
          s.classRank = cRank;
        });

        const passedCount = classSorted.filter((s) => s.isPassed).length;
        const avgPct = classSorted.length
          ? Number(
              (classSorted.reduce((sum, s) => sum + s.percentage, 0) / classSorted.length).toFixed(2)
            )
          : 0;

        return {
          className,
          totalStudents: classSorted.length,
          passedCount,
          boysCount: classSorted.filter((s) => s.gender === 'BOY').length,
          girlsCount: classSorted.filter((s) => s.gender === 'GIRL').length,
          avgPct,
          topScorePct: classSorted[0]?.percentage ?? 0,
          classTop3: classSorted.slice(0, 3),
        };
      })
      .sort((a, b) =>
        a.className.localeCompare(b.className, undefined, { numeric: true })
      );

    const overallTop3 = overallSorted.slice(0, 3);
    const schools = Array.from(
      new Set(overallSorted.map((s) => s.schoolName).filter(Boolean))
    ).sort();

    return {
      success: true,
      published: Boolean(body?.publish),
      publishedCount: totalPublishedCount,
      totalStudents: overallSorted.length,
      passedCount: overallSorted.filter((s) => s.isPassed).length,
      boysCount: overallSorted.filter((s) => s.gender === 'BOY').length,
      girlsCount: overallSorted.filter((s) => s.gender === 'GIRL').length,
      avgPct: overallSorted.length
        ? Number(
            (overallSorted.reduce((sum, s) => sum + s.percentage, 0) / overallSorted.length).toFixed(2)
          )
        : 0,
      examCount: targetExams.length,
      examSummaries,
      schools,
      overallTop3,
      classSummaries,
      students: overallSorted,
    };
  }

  async renderScanPageResultCardPdf(
    tenantId: string,
    scanId: string,
    pageId: string,
    actor: JwtPayload
  ): Promise<{ buffer: Buffer; filename: string }> {
    const graded = await this.instantGradeScanPage(tenantId, scanId, pageId, actor);
    const r = graded.result;

    const [tenant, pageMeta] = await Promise.all([
      this.prisma.tenant.findUnique({
        where: { id: tenantId },
        select: {
          name: true,
          schoolCode: true,
          campusAddress: true,
          city: true,
          state: true,
          logoUrl: true,
          olympiadLogoUrl: true,
          coordinatorSignatureUrl: true,
          coordinatorName: true,
          coordinatorDesignation: true,
        },
      }),
      this.prisma.omrScanPage.findUnique({
        where: { id: pageId },
        select: {
          student: {
            select: {
              section: {
                select: {
                  name: true,
                  class: { select: { name: true } },
                },
              },
            },
          },
          scanJob: {
            select: {
              exam: {
                select: {
                  class: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
    ]);

    const addressParts = [tenant?.campusAddress, tenant?.city, tenant?.state]
      .filter((p): p is string => Boolean(p && p.trim()));

    const formatDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    const studentName = r.studentName || 'Student';
    const admissionNo = r.admissionNo || 'N/A';

    const buffer = await compileResultCardPdfBuffer({
      school: {
        name: tenant?.name || 'School',
        schoolCode: tenant?.schoolCode || '',
        address: addressParts.join(', '),
        logoUrl: tenant?.logoUrl || null,
      },
      branding: {
        olympiadLogoUrl: tenant?.olympiadLogoUrl || null,
        coordinatorSignatureUrl: tenant?.coordinatorSignatureUrl || null,
        coordinatorName: tenant?.coordinatorName || 'Exam Co-ordinator',
        coordinatorDesignation:
          tenant?.coordinatorDesignation || tenant?.name || 'School Administration',
      },
      exam: {
        title: r.examTitle || 'Examination',
        year: String(new Date().getFullYear()),
        examDate: formatDate(new Date()),
        resultDate: formatDate(new Date()),
      },
      student: {
        name: studentName,
        admissionNo,
        className:
          pageMeta?.student?.section?.class?.name ||
          pageMeta?.scanJob?.exam?.class?.name ||
          '—',
        sectionName: pageMeta?.student?.section?.name || '—',
        paperSetCode: r.paperSetCode || 'MASTER',
        rank: 1,
      },
      summary: {
        obtainedMarks: r.obtainedMarks,
        maxMarks: r.maxMarks,
        percentage: r.percentage,
        correctCount: r.correctCount,
        incorrectCount: r.incorrectCount,
        unansweredCount: r.unansweredCount,
      },
      questions: r.questions.map((q: any) => ({
        printedQuestionNumber: q.printedQuestionNumber,
        markedOption: q.markedOption || null,
        correctOptions: Array.isArray(q.correctOptions) ? q.correctOptions : [],
        marksAwarded: Number(q.marksAwarded || 0),
        isCorrect: Boolean(q.isCorrect),
        isBlank: Boolean(q.isBlank),
      })),
    });

    const safeName = studentName.replace(/[^a-zA-Z0-9_-]+/g, '_');
    return {
      buffer,
      filename: `ResultCard_${safeName}_${admissionNo}.pdf`,
    };
  }

  async renderTestResultCardPdf(
    tenantId: string
  ): Promise<{ buffer: Buffer; filename: string }> {
    await assertExaminationsModuleEnabled(this.prisma, tenantId);

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: {
        name: true,
        schoolCode: true,
        campusAddress: true,
        city: true,
        state: true,
        logoUrl: true,
        olympiadLogoUrl: true,
        coordinatorSignatureUrl: true,
        coordinatorName: true,
        coordinatorDesignation: true,
      },
    });

    if (!tenant) {
      throw new NotFoundException(`Tenant "${tenantId}" not found.`);
    }

    const addressParts = [tenant.campusAddress, tenant.city, tenant.state]
      .filter((p): p is string => Boolean(p && p.trim()));

    const formatDate = (d: Date) =>
      d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

    const sampleQuestions = Array.from({ length: 20 }, (_, idx) => {
      const qNo = idx + 1;
      const keys = ['A', 'B', 'C', 'D'];
      const correct = keys[(qNo * 3) % 4];
      const isBlank = qNo === 12 || qNo === 18;
      const isCorrect = !isBlank && qNo % 3 !== 0;
      const marked = isBlank ? null : isCorrect ? correct : keys[(qNo + 1) % 4];
      return {
        printedQuestionNumber: qNo,
        markedOption: marked,
        correctOptions: [correct],
        marksAwarded: isCorrect ? 4 : 0,
        isCorrect,
        isBlank,
      };
    });

    const correctCount = sampleQuestions.filter((q) => q.isCorrect).length;
    const incorrectCount = sampleQuestions.filter((q) => !q.isCorrect && !q.isBlank).length;
    const unansweredCount = sampleQuestions.filter((q) => q.isBlank).length;
    const obtainedMarks = sampleQuestions.reduce((acc, q) => acc + q.marksAwarded, 0);
    const maxMarks = sampleQuestions.length * 4;

    const buffer = await compileResultCardPdfBuffer({
      school: {
        name: tenant.name,
        schoolCode: tenant.schoolCode,
        address: addressParts.join(', '),
        logoUrl: tenant.logoUrl || null,
      },
      branding: {
        olympiadLogoUrl: tenant.olympiadLogoUrl || null,
        coordinatorSignatureUrl: tenant.coordinatorSignatureUrl || null,
        coordinatorName: tenant.coordinatorName || 'Exam Co-ordinator',
        coordinatorDesignation: tenant.coordinatorDesignation || tenant.name,
      },
      exam: {
        title: 'SAMPLE OLYMPIAD EXAMINATION',
        year: String(new Date().getFullYear()),
        examDate: formatDate(new Date()),
        resultDate: formatDate(new Date()),
      },
      student: {
        name: 'Aarav Sharma (Sample)',
        admissionNo: 'SAMPLE-2026-0001',
        className: '8',
        sectionName: 'A',
        paperSetCode: 'MASTER',
        rank: 1,
      },
      summary: {
        obtainedMarks,
        maxMarks,
        percentage: Number(((obtainedMarks / maxMarks) * 100).toFixed(2)),
        correctCount,
        incorrectCount,
        unansweredCount,
      },
      questions: sampleQuestions,
    });

    return {
      buffer,
      filename: `Sample_Result_Card_${tenant.schoolCode}.pdf`,
    };
  }
}
