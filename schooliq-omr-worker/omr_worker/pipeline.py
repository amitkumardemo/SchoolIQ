import hashlib
import hmac
import json
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional
import urllib.request
import urllib.error
import cv2
import numpy as np

from . import WORKER_VERSION
from .config import CalibrationConfig
from .ingestion import load_scan_pages
from .qr_detector import detect_qr_code
from .aligner import align_page_to_canonical_a4
from .bubble_detector import detect_bubbles_on_aligned_page


def sign_worker_payload(payload_bytes: bytes, secret: str) -> str:
    return hmac.new(secret.encode("utf-8"), payload_bytes, hashlib.sha256).hexdigest()


def make_backend_qr_resolver(
    backend_url: str,
    worker_secret: str,
    job_id: str,
    tenant_id: str,
    exam_id: str,
) -> Callable[[str], Dict[str, Any]]:
    endpoint = f"{backend_url.rstrip('/')}/api/examinations/omr/internal/resolve-qr"

    def resolve(qr_payload: str) -> Dict[str, Any]:
        payload_obj = {
            "jobId": job_id,
            "tenantId": tenant_id,
            "examId": exam_id,
            "qrPayload": qr_payload,
        }
        body = json.dumps(payload_obj).encode("utf-8")
        canonical = f"{job_id}:{tenant_id}:{exam_id}:{qr_payload}".encode("utf-8")
        signature = sign_worker_payload(canonical, worker_secret)
        req = urllib.request.Request(
            endpoint,
            data=body,
            method="POST",
            headers={
                "Content-Type": "application/json",
                "X-OMR-Worker-Signature": signature,
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8", errors="ignore")
            try:
                return json.loads(raw)
            except Exception:
                return {"valid": False, "reason": f"HTTP_{err.code}"}
        except Exception as exc:
            return {"valid": False, "reason": f"BACKEND_UNREACHABLE: {exc}"}

    return resolve


def make_stdio_qr_resolver(
    worker_secret: str,
    job_id: str,
    tenant_id: str,
    exam_id: str,
) -> Callable[[str], Dict[str, Any]]:
    import sys

    def resolve(qr_payload: str) -> Dict[str, Any]:
        canonical = f"{job_id}:{tenant_id}:{exam_id}:{qr_payload}".encode("utf-8")
        signature = sign_worker_payload(canonical, worker_secret)
        req_msg = json.dumps(
            {
                "type": "RESOLVE_QR",
                "jobId": job_id,
                "tenantId": tenant_id,
                "examId": exam_id,
                "qrPayload": qr_payload,
                "signature": signature,
            }
        )
        sys.stdout.write(req_msg + "\n")
        sys.stdout.flush()
        line = sys.stdin.readline()
        if not line:
            return {"valid": False, "reason": "WORKER_STDIO_CLOSED"}
        try:
            return json.loads(line)
        except Exception:
            return {"valid": False, "reason": "INVALID_RESOLVER_RESPONSE"}

    return resolve


def _rotate_image(bgr: np.ndarray, deg: int) -> np.ndarray:
    if deg == 90:
        return cv2.rotate(bgr, cv2.ROTATE_90_CLOCKWISE)
    if deg == 180:
        return cv2.rotate(bgr, cv2.ROTATE_180)
    if deg == 270:
        return cv2.rotate(bgr, cv2.ROTATE_90_COUNTERCLOCKWISE)
    return bgr


def process_scan_file(
    *,
    scan_file_path: str,
    mime_type: str,
    output_dir: str,
    calibration: CalibrationConfig,
    qr_resolver: Callable[[str], Dict[str, Any]],
) -> Dict[str, Any]:
    """
    Runs Stage A -> Stage E deterministically across every page in a PDF/image upload.
    """
    out_path = Path(output_dir)
    out_path.mkdir(parents=True, exist_ok=True)

    pages = load_scan_pages(
        file_path=scan_file_path,
        mime_type=mime_type,
        render_dpi=calibration.render_dpi,
    )

    page_results: List[Dict[str, Any]] = []

    for ingested in pages:
        p_idx = ingested.page_index
        bgr = ingested.bgr_image

        raw_img_path = str(out_path / f"page_{p_idx}_raw.png")
        preview_bgr = cv2.resize(
            bgr,
            (1050, int(round(1050 * bgr.shape[0] / max(bgr.shape[1], 1)))),
            interpolation=cv2.INTER_AREA,
        )
        cv2.imwrite(raw_img_path, preview_bgr)

        # Stage B: QR Detection
        qr = detect_qr_code(bgr)
        if not qr.detected or not qr.raw_payload or qr.confidence < calibration.min_qr_confidence:
            page_results.append(
                {
                    "pageIndex": p_idx,
                    "status": "QR_INVALID",
                    "rawPageImagePath": raw_img_path,
                    "alignedPageImagePath": None,
                    "qrDetected": bool(qr.detected),
                    "qrConfidence": round(float(qr.confidence), 4),
                    "qrStatus": "MISSING" if not qr.detected else "LOW_CONFIDENCE",
                    "alignmentConfidence": 0.0,
                    "diagnostics": {
                        "qrMethod": qr.method,
                        "error": "Unable to decode verification QR token from scanned page.",
                    },
                    "responses": [],
                }
            )
            continue

        # Apply orientation rotation if QR detector noticed 90/180/270 flipped page
        oriented_bgr = _rotate_image(bgr, qr.rotation_hint_deg)

        # Server-side QR token verification via backend (never trust scan/frontend metadata alone)
        resolved = qr_resolver(qr.raw_payload)
        if not resolved.get("valid"):
            page_results.append(
                {
                    "pageIndex": p_idx,
                    "status": "QR_INVALID",
                    "rawPageImagePath": raw_img_path,
                    "alignedPageImagePath": None,
                    "qrDetected": True,
                    "qrConfidence": round(float(qr.confidence), 4),
                    "qrStatus": resolved.get("reason", "INVALID_SHEET"),
                    "alignmentConfidence": 0.0,
                    "diagnostics": {
                        "qrMethod": qr.method,
                        "error": f"QR rejected by backend: {resolved.get('reason', 'INVALID_SHEET')}",
                    },
                    "responses": [],
                }
            )
            continue

        omr_sheet_id = resolved["omrSheetId"]
        resolved_exam_id = resolved.get("examId")
        student_exam_id = resolved.get("studentExamId")
        student_id = resolved.get("studentId")
        paper_set_code = resolved.get("paperSetCode")
        layout_snapshot = resolved["layoutSnapshot"]
        marker_specs = (layout_snapshot.get("spec") or {}).get("markers")

        # Stage C: Registration Marker Detection & A4 Homography
        alignment = align_page_to_canonical_a4(
            oriented_bgr, calibration, marker_specs=marker_specs
        )
        if not alignment.aligned or alignment.warped_bgr is None:
            page_results.append(
                {
                    "pageIndex": p_idx,
                    "status": "MARKER_FAILED",
                    "omrSheetId": omr_sheet_id,
                    "examId": resolved_exam_id,
                    "studentExamId": student_exam_id,
                    "studentId": student_id,
                    "paperSetCode": paper_set_code,
                    "rawPageImagePath": raw_img_path,
                    "alignedPageImagePath": None,
                    "qrDetected": True,
                    "qrConfidence": round(float(qr.confidence), 4),
                    "qrStatus": "VERIFIED",
                    "alignmentConfidence": round(float(alignment.confidence), 4),
                    "diagnostics": {
                        "qrMethod": qr.method,
                        "error": alignment.error_reason
                        or "Registration markers could not be aligned reliably.",
                    },
                    "responses": [],
                }
            )
            continue

        # Stage D & E: Bubble Detection & Response Extraction
        detection = detect_bubbles_on_aligned_page(
            warped_bgr=alignment.warped_bgr,
            layout_snapshot=layout_snapshot,
            config=calibration,
            alignment_confidence=alignment.confidence,
        )

        aligned_img_path = str(out_path / f"page_{p_idx}_aligned.png")
        cv2.imwrite(aligned_img_path, detection["annotated_preview_bgr"])

        responses = detection["responses"]
        uncertain_count = int(detection["uncertain_count"])

        page_results.append(
            {
                "pageIndex": p_idx,
                "detectedOmrPage": detection["omr_page_number"],
                "status": "PROCESSED",
                "omrSheetId": omr_sheet_id,
                "examId": resolved_exam_id,
                "studentExamId": student_exam_id,
                "studentId": student_id,
                "paperSetCode": paper_set_code,
                "rawPageImagePath": raw_img_path,
                "alignedPageImagePath": aligned_img_path,
                "qrDetected": True,
                "qrConfidence": round(float(qr.confidence), 4),
                "qrStatus": "VERIFIED",
                "alignmentConfidence": alignment.confidence,
                "markerDetails": alignment.markers,
                "diagnostics": {
                    "qrMethod": qr.method,
                    "rotationAppliedDeg": qr.rotation_hint_deg,
                    "uncertainCount": uncertain_count,
                    "totalQuestions": len(responses),
                },
                "responses": responses,
            }
        )

    return {
        "workerVersion": WORKER_VERSION,
        "calibration": calibration.to_dict(),
        "totalPages": len(page_results),
        "pages": page_results,
    }
