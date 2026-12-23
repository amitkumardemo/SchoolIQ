from dataclasses import dataclass, asdict
from typing import Any, Dict, List, Optional
import cv2
import numpy as np
from .config import CalibrationConfig


@dataclass
class DetectedQuestionResponse:
    printed_question_number: int
    base_question_number: Optional[int]
    exam_question_id: Optional[str]
    detected_option: Optional[str]
    detection_status: str  # DETECTED, BLANK, MULTIPLE_MARKS, AMBIGUOUS, LOW_CONFIDENCE, INVALID_SHEET
    confidence_score: float
    fill_ratios: Dict[str, float]
    omr_page_number: int
    coordinate_ref: Dict[str, Any]
    needs_review: bool

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


def _estimate_omr_page_number(
    warped_gray: np.ndarray, layout_snapshot: Dict[str, Any], config: CalibrationConfig
) -> int:
    """Distinguishes Page 1 from Continuation Page (Page 2+) using deterministic layout zones."""
    page_count = int(layout_snapshot.get("pageCount", 1) or 1)
    if page_count <= 1:
        return 1

    px = config.canonical_px_per_mm
    spec = layout_snapshot.get("spec") or {}
    page1_cap = int((spec.get("page1Grid") or {}).get("capacity") or 60)

    if page1_cap >= 90:
        # Page 1 has a solid dark navy banner across y=160..168.5mm; Continuation Page 2 has only grid rows there
        banner_patch = warped_gray[int(161.5 * px) : int(167.0 * px), int(35.0 * px) : int(175.0 * px)]
        if banner_patch.size == 0:
            return 1
        banner_dark = float(np.mean(banner_patch < 140))
        return 1 if banner_dark > 0.45 else 2

    # Legacy 60-Q Page 1 has blank signature whitespace at y=71..79mm, x=25..68mm
    patch = warped_gray[int(71.5 * px) : int(77.0 * px), int(25.0 * px) : int(68.0 * px)]
    if patch.size == 0:
        return 1
    dark_fraction = float(np.mean(patch < 150))
    return 2 if dark_fraction > 0.035 else 1


def _compute_darkness_map(
    warped_bgr: np.ndarray,
    config: CalibrationConfig,
    layout_snapshot: Optional[Dict[str, Any]] = None,
) -> np.ndarray:
    """Produces illumination-normalized [0..1] darkness map preserving solid fills while suppressing thin printed letters."""
    gray = cv2.cvtColor(warped_bgr, cv2.COLOR_BGR2GRAY)

    # Local illumination flattening (resilient against phone shadows / uneven lamp lighting)
    h, w = gray.shape[:2]
    k = max(51, int(min(h, w) * 0.06) | 1)
    bg = cv2.GaussianBlur(gray, (k, k), 0).astype(np.float32)
    illum_norm = np.clip((gray.astype(np.float32) / np.maximum(bg, 15.0)) * 225.0, 0, 255).astype(np.uint8)

    # Gray dilation (= morphological closing of white background) suppresses ~2px thin printed letters A/B/C/D inside empty bubbles
    # while leaving filled pen/pencil blobs mostly intact
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    letter_suppressed = cv2.dilate(illum_norm, kernel, iterations=1)

    # Blend normalized intensity & letter-suppressed image so faint marks still register cleanly as AMBIGUOUS
    blended = (0.55 * illum_norm.astype(np.float32) + 0.45 * letter_suppressed.astype(np.float32))

    # Calibrate white vs ink black directly from canonical sheet regions
    px = config.canonical_px_per_mm
    white_samples = illum_norm[int(279 * px) : int(283 * px), int(25 * px) : int(90 * px)]

    tl_x0, tl_y0, tl_x1, tl_y1 = 10.5, 10.5, 17.5, 17.5
    markers = ((layout_snapshot or {}).get("spec") or {}).get("markers") or []
    for m in markers:
        if m.get("id") == "TL" and m.get("xMm") is not None and m.get("yMm") is not None:
            mx = float(m["xMm"])
            my = float(m["yMm"])
            ms = float(m.get("sizeMm") or 6.0)
            tl_x0, tl_y0, tl_x1, tl_y1 = mx + 0.4, my + 0.4, mx + ms - 0.4, my + ms - 0.4
            break

    tl_marker = illum_norm[int(tl_y0 * px) : int(tl_y1 * px), int(tl_x0 * px) : int(tl_x1 * px)]

    paper_white = float(np.percentile(white_samples, 85)) if white_samples.size > 0 else 225.0
    ink_black = float(np.percentile(tl_marker, 15)) if tl_marker.size > 0 else 45.0
    span = max(40.0, paper_white - ink_black)

    darkness = np.clip((paper_white - blended) / span, 0.0, 1.0)
    return darkness


def _sample_single_circle(
    darkness_map: np.ndarray,
    cx_px: float,
    cy_px: float,
    inner_r: float,
) -> float:
    h, w = darkness_map.shape[:2]
    x0 = max(0, int(np.floor(cx_px - inner_r)))
    y0 = max(0, int(np.floor(cy_px - inner_r)))
    x1 = min(w, int(np.ceil(cx_px + inner_r)) + 1)
    y1 = min(h, int(np.ceil(cy_px + inner_r)) + 1)
    if x1 <= x0 or y1 <= y0:
        return 0.0

    yy, xx = np.ogrid[y0:y1, x0:x1]
    mask = ((xx - cx_px) ** 2 + (yy - cy_px) ** 2) <= (inner_r ** 2)
    pixels = darkness_map[y0:y1, x0:x1][mask]
    if pixels.size == 0:
        return 0.0

    # Weight high-contrast ink pixels (>=0.36) + mean normalized intensity so erasures stay AMBIGUOUS
    fraction_dark = float(np.mean(pixels >= 0.36))
    mean_darkness = float(np.mean(pixels))
    ratio = 0.25 * fraction_dark + 0.75 * mean_darkness
    return round(float(min(1.0, max(0.0, ratio))), 4)


def _measure_bubble_fill(
    darkness_map: np.ndarray,
    cx_px: float,
    cy_px: float,
    r_px: float,
) -> float:
    inner_r = max(4.0, r_px * 0.78)
    center_val = _sample_single_circle(darkness_map, cx_px, cy_px, inner_r)
    if center_val >= 0.42:
        return center_val

    # Micro-centering: check 4 cardinal offsets for a clearly filled shifted bubble (fast)
    step = max(2.0, r_px * 0.40)
    best = center_val
    for dx, dy in ((-step, 0.0), (step, 0.0), (0.0, -step), (0.0, step)):
        val = _sample_single_circle(darkness_map, cx_px + dx, cy_px + dy, inner_r)
        if val >= 0.55 and val > best:
            best = val
    return best


def detect_bubbles_on_aligned_page(
    warped_bgr: np.ndarray,
    layout_snapshot: Dict[str, Any],
    config: CalibrationConfig,
    alignment_confidence: float,
    expected_omr_page: Optional[int] = None,
) -> Dict[str, Any]:
    """Extracts deterministic bubble fill ratios & classifications for a warped A4 OMR page."""
    warped_gray = cv2.cvtColor(warped_bgr, cv2.COLOR_BGR2GRAY)
    omr_page = expected_omr_page or _estimate_omr_page_number(
        warped_gray, layout_snapshot, config
    )

    darkness_map = _compute_darkness_map(warped_bgr, config, layout_snapshot)
    all_questions: List[Dict[str, Any]] = layout_snapshot.get("questions", [])
    page_questions = [q for q in all_questions if int(q.get("page", 1)) == int(omr_page)]
    if not page_questions and omr_page != 1:
        page_questions = [q for q in all_questions if int(q.get("page", 1)) == 1]
        omr_page = 1

    px = config.canonical_px_per_mm
    overlay = warped_bgr.copy()

    # Draw cyan fiducial verification markers on annotated review image
    for marker in (layout_snapshot.get("spec", {}) or {}).get("markers", []):
        mx = int(round(float(marker["cxMm"]) * px))
        my = int(round(float(marker["cyMm"]) * px))
        cv2.drawMarker(overlay, (mx, my), (255, 220, 0), cv2.MARKER_CROSS, 55, 4)

    responses: List[DetectedQuestionResponse] = []
    uncertain_count = 0

    for q in page_questions:
        printed_no = int(q["printedQuestionNumber"])
        base_no = q.get("baseQuestionNumber")
        eq_id = q.get("examQuestionId")
        bubbles = q.get("bubbles", [])

        fill_ratios: Dict[str, float] = {}
        filled_labels: List[str] = []
        ambiguous_labels: List[str] = []

        for b in bubbles:
            label = str(b["label"])
            cx_px = float(b["cxMm"]) * px
            cy_px = float(b["cyMm"]) * px
            r_px = float(b["radiusMm"]) * px

            ratio = _measure_bubble_fill(darkness_map, cx_px, cy_px, r_px)
            fill_ratios[label] = ratio

            if ratio >= config.filled_threshold:
                filled_labels.append(label)
            elif ratio >= config.ambiguous_min_threshold:
                ambiguous_labels.append(label)

        sorted_items = sorted(fill_ratios.items(), key=lambda kv: kv[1], reverse=True)
        top_label, top_ratio = sorted_items[0] if sorted_items else ("", 0.0)
        second_ratio = sorted_items[1][1] if len(sorted_items) > 1 else 0.0
        margin = max(0.0, top_ratio - second_ratio)

        # Dominant-bubble lock: if one bubble is clearly much darker than all others in the row, treat it as cleanly DETECTED
        if top_ratio >= 0.30 and margin >= 0.16:
            filled_labels = [top_label]
            ambiguous_labels = []
        elif len(filled_labels) == 0 and len(ambiguous_labels) == 1 and top_ratio >= 0.26 and margin >= 0.14:
            filled_labels = [ambiguous_labels[0]]
            ambiguous_labels = []

        needs_review = False
        detected_option: Optional[str] = None

        if len(filled_labels) > 1:
            status = "MULTIPLE_MARKS"
            detected_option = ",".join(filled_labels)
            confidence = round(max(0.15, 0.55 - 0.1 * len(filled_labels)), 3)
            needs_review = True
        elif len(ambiguous_labels) > 0:
            status = "AMBIGUOUS"
            detected_option = filled_labels[0] if len(filled_labels) == 1 else ambiguous_labels[0]
            confidence = round(min(0.68, 0.35 + margin * 0.6), 3)
            needs_review = True
        elif len(filled_labels) == 1:
            detected_option = filled_labels[0]
            confidence = round(
                min(0.99, max(0.4, 0.50 + 0.30 * margin + 0.20 * alignment_confidence)),
                3,
            )
            if alignment_confidence < 0.68 or margin < 0.14 or confidence < 0.65:
                status = "LOW_CONFIDENCE"
                needs_review = True
            else:
                status = "DETECTED"
        else:
            # All bubbles below empty/ambiguous threshold -> BLANK
            detected_option = None
            status = "BLANK"
            max_noise = top_ratio
            confidence = round(
                min(0.98, max(0.5, (1.0 - max_noise / max(config.ambiguous_min_threshold, 0.05)) * 0.5 + 0.5 * alignment_confidence)),
                3,
            )
            if alignment_confidence < 0.68:
                status = "LOW_CONFIDENCE"
                needs_review = True

        if needs_review:
            uncertain_count += 1

        # Annotate bubbles cleanly on overlay image
        for b in bubbles:
            label = str(b["label"])
            bx, by, br = (
                int(round(float(b["cxMm"]) * px)),
                int(round(float(b["cyMm"]) * px)),
                int(round(float(b["radiusMm"]) * px)) + 3,
            )
            if label in filled_labels:
                color = (34, 197, 94) if status == "DETECTED" else (0, 140, 255)
                cv2.circle(overlay, (bx, by), br, color, 4)
            elif label in ambiguous_labels:
                cv2.circle(overlay, (bx, by), br, (0, 165, 255), 3)

        responses.append(
            DetectedQuestionResponse(
                printed_question_number=printed_no,
                base_question_number=int(base_no) if base_no is not None else None,
                exam_question_id=str(eq_id) if eq_id else None,
                detected_option=detected_option,
                detection_status=status,
                confidence_score=confidence,
                fill_ratios=fill_ratios,
                omr_page_number=omr_page,
                coordinate_ref={
                    "colOriginXmm": q.get("colOriginXmm"),
                    "rowCenterYmm": q.get("rowCenterYmm"),
                    "bubbles": bubbles,
                },
                needs_review=needs_review,
            )
        )

    # Resize annotated preview to sharp 1050x1485 for lightweight UI inspection
    annotated_preview = cv2.resize(overlay, (1050, 1485), interpolation=cv2.INTER_AREA)

    return {
        "omr_page_number": omr_page,
        "responses": [r.to_dict() for r in responses],
        "uncertain_count": uncertain_count,
        "annotated_preview_bgr": annotated_preview,
    }
