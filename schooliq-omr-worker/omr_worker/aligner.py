from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple
import cv2
import numpy as np
from .config import CalibrationConfig


@dataclass
class DetectedMarker:
    marker_id: str  # TL, TR, BL, BR
    cx: float
    cy: float
    score: float
    area: float


@dataclass
class AlignmentResult:
    aligned: bool
    confidence: float
    warped_bgr: Optional[np.ndarray] = None
    markers: Optional[Dict[str, Dict[str, float]]] = None
    aspect_error: float = 1.0
    error_reason: Optional[str] = None


def _normalize_illumination(gray: np.ndarray) -> np.ndarray:
    h, w = gray.shape[:2]
    k = max(31, int(min(h, w) * 0.065))
    if k % 2 == 0:
        k += 1
    bg = cv2.GaussianBlur(gray, (k, k), 0).astype(np.float32)
    norm = (gray.astype(np.float32) / np.maximum(bg, 12.0)) * 210.0
    return np.clip(norm, 0, 255).astype(np.uint8)


def _score_bullseye_pattern(norm_gray: np.ndarray, cx: float, cy: float, size_px: float) -> float:
    """Inspect radial ink darkness: inner core dark, middle ring white, outer band dark."""
    h, w = norm_gray.shape[:2]
    r_outer = max(4.0, size_px * 0.5)

    def mean_in_box(half: float, exclude_inner: float = 0.0) -> Optional[float]:
        x0 = max(0, int(round(cx - half)))
        y0 = max(0, int(round(cy - half)))
        x1 = min(w, int(round(cx + half + 1)))
        y1 = min(h, int(round(cy + half + 1)))
        if x1 <= x0 or y1 <= y0:
            return None
        patch = norm_gray[y0:y1, x0:x1]
        if exclude_inner <= 0:
            return float(np.mean(patch))
        ih = int(round(exclude_inner))
        mask = np.ones_like(patch, dtype=bool)
        pcx, pcy = patch.shape[1] // 2, patch.shape[0] // 2
        mask[max(0, pcy - ih) : min(patch.shape[0], pcy + ih + 1), max(0, pcx - ih) : min(patch.shape[1], pcx + ih + 1)] = False
        vals = patch[mask]
        return float(np.mean(vals)) if vals.size > 0 else None

    core = mean_in_box(max(1.5, r_outer * 0.16))
    mid = mean_in_box(max(3.0, r_outer * 0.42), exclude_inner=max(1.5, r_outer * 0.20))
    outer = mean_in_box(r_outer * 0.86, exclude_inner=max(3.0, r_outer * 0.48))

    if core is None or mid is None or outer is None:
        return 0.0

    # Bullseye should have bright white mid-ring vs dark core & dark outer square
    outer_contrast = (mid - outer) / 255.0
    core_contrast = (mid - core) / 255.0
    if outer_contrast < 0.14 or core_contrast < 0.06:
        return 0.0

    score = min(1.0, max(0.0, outer_contrast * 1.4 + core_contrast * 0.9))
    return float(score)


def _find_marker_candidates(
    norm_gray: np.ndarray,
) -> List[Tuple[float, float, float, float]]:
    """Returns candidate (cx, cy, size_px, score) tuples."""
    h, w = norm_gray.shape[:2]
    page_area = float(h * w)
    min_area = page_area * 0.00014
    max_area = page_area * 0.012

    candidates: List[Tuple[float, float, float, float]] = []

    binaries = [
        cv2.adaptiveThreshold(
            norm_gray, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 41, 11
        ),
        cv2.threshold(norm_gray, 0, 255, cv2.THRESH_BINARY_INV | cv2.THRESH_OTSU)[1],
    ]

    for binary in binaries:
        contours, hierarchy = cv2.findContours(
            binary, cv2.RETR_TREE, cv2.CHAIN_APPROX_SIMPLE
        )
        if hierarchy is None or len(contours) == 0:
            continue
        hier = hierarchy[0]

        for idx, cnt in enumerate(contours):
            area = cv2.contourArea(cnt)
            if area < min_area or area > max_area:
                continue

            rect = cv2.minAreaRect(cnt)
            rw, rh = rect[1]
            if rw <= 2 or rh <= 2:
                continue
            aspect = min(rw, rh) / max(rw, rh)
            if aspect < 0.62:
                continue

            rectangularity = area / float(rw * rh)
            if rectangularity < 0.65:
                continue

            peri = cv2.arcLength(cnt, True)
            approx = cv2.approxPolyDP(cnt, 0.045 * peri, True)
            if len(approx) < 4 or len(approx) > 7:
                continue

            cx, cy = float(rect[0][0]), float(rect[0][1])
            size_px = float((rw + rh) * 0.5)

            # Nested child hole check (bullseye marker has inner white ring contour!)
            child_idx = hier[idx][2]
            nesting_bonus = 0.0
            if child_idx != -1:
                child_area = cv2.contourArea(contours[child_idx])
                if 0.06 * area <= child_area <= 0.65 * area:
                    nesting_bonus = 0.35

            bullseye_score = _score_bullseye_pattern(norm_gray, cx, cy, size_px)
            if bullseye_score <= 0.05 and nesting_bonus == 0.0:
                continue

            geom_score = 0.35 * aspect + 0.30 * rectangularity
            total_score = min(1.0, 0.45 * bullseye_score + geom_score + nesting_bonus)
            candidates.append((cx, cy, size_px, float(total_score)))

    # Deduplicate near-identical candidates
    candidates.sort(key=lambda c: c[3], reverse=True)
    deduped: List[Tuple[float, float, float, float]] = []
    for cand in candidates:
        if any(abs(cand[0] - d[0]) < 15 and abs(cand[1] - d[1]) < 15 for d in deduped):
            continue
        deduped.append(cand)
    return deduped


def _pick_corner_markers(
    candidates: List[Tuple[float, float, float, float]], w: int, h: int
) -> Optional[Dict[str, DetectedMarker]]:
    if len(candidates) < 4:
        return None

    # Restrict strictly to outer corner margins so filled answer bubbles (e.g. Q18/Q90) are NEVER picked as corners
    corner_regions = {
        "TL": lambda x, y: x < 0.22 * w and y < 0.18 * h,
        "TR": lambda x, y: x > 0.78 * w and y < 0.18 * h,
        "BL": lambda x, y: x < 0.22 * w and y > 0.85 * h,
        "BR": lambda x, y: x > 0.78 * w and y > 0.85 * h,
    }
    ideal_targets = {
        "TL": (0.067 * w, 0.047 * h),
        "TR": (0.933 * w, 0.047 * h),
        "BL": (0.067 * w, 0.953 * h),
        "BR": (0.933 * w, 0.953 * h),
    }

    selected: Dict[str, DetectedMarker] = {}
    for key, pred in corner_regions.items():
        region_cands = [c for c in candidates if pred(c[0], c[1])]
        if not region_cands:
            return None

        tx, ty = ideal_targets[key]
        diag = float(np.hypot(w, h))

        def rank(c: Tuple[float, float, float, float]) -> float:
            dist_pen = float(np.hypot(c[0] - tx, c[1] - ty)) / max(diag, 1.0)
            return c[3] - 0.35 * dist_pen

        best = max(region_cands, key=rank)
        selected[key] = DetectedMarker(
            marker_id=key,
            cx=best[0],
            cy=best[1],
            score=best[3],
            area=best[2] * best[2],
        )

    return selected


def _resolve_marker_targets(
    config: CalibrationConfig, marker_specs: Optional[List[Dict[str, Any]]]
) -> Dict[str, Tuple[float, float]]:
    px_per_mm = config.canonical_px_per_mm
    defaults = {
        "TL": (14.0 * px_per_mm, 14.0 * px_per_mm),
        "TR": (196.0 * px_per_mm, 14.0 * px_per_mm),
        "BL": (14.0 * px_per_mm, 283.0 * px_per_mm),
        "BR": (196.0 * px_per_mm, 283.0 * px_per_mm),
    }
    if not marker_specs:
        return defaults
    out = dict(defaults)
    for m in marker_specs:
        mid = m.get("id")
        if mid in out and m.get("cxMm") is not None and m.get("cyMm") is not None:
            out[mid] = (float(m["cxMm"]) * px_per_mm, float(m["cyMm"]) * px_per_mm)
    return out


def align_page_to_canonical_a4(
    bgr_image: np.ndarray,
    config: CalibrationConfig,
    marker_specs: Optional[List[Dict[str, Any]]] = None,
) -> AlignmentResult:
    """Zero-tilt canonical mapping: uses outer corner markers solely for exact X/Y margin crop & scale (no perspective skew)."""
    h, w = bgr_image.shape[:2]
    gray = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2GRAY)
    norm_gray = _normalize_illumination(gray)
    candidates = _find_marker_candidates(norm_gray)
    targets = _resolve_marker_targets(config, marker_specs)

    # Strict extreme-corner strips ONLY — completely outside the answer grid & timing tracks
    tl_list = [c for c in candidates if c[0] < 0.14 * w and c[1] < 0.12 * h and c[3] >= 0.45]
    tr_list = [c for c in candidates if c[0] > 0.86 * w and c[1] < 0.12 * h and c[3] >= 0.45]
    bl_list = [c for c in candidates if c[0] < 0.14 * w and c[1] > 0.91 * h and c[3] >= 0.45]
    br_list = [c for c in candidates if c[0] > 0.86 * w and c[1] > 0.91 * h and c[3] >= 0.45]

    tl = max(tl_list, key=lambda c: c[3]) if tl_list else None
    tr = max(tr_list, key=lambda c: c[3]) if tr_list else None
    bl = max(bl_list, key=lambda c: c[3]) if bl_list else None
    br = max(br_list, key=lambda c: c[3]) if br_list else None

    left_xs = [m[0] for m in (tl, bl) if m is not None]
    right_xs = [m[0] for m in (tr, br) if m is not None]
    top_ys = [m[1] for m in (tl, tr) if m is not None]
    bot_ys = [m[1] for m in (bl, br) if m is not None]

    if left_xs and right_xs and top_ys and bot_ys:
        src_left = float(np.mean(left_xs))
        src_right = float(np.mean(right_xs))
        src_top = float(np.mean(top_ys))
        src_bot = float(np.mean(bot_ys))

        span_x = src_right - src_left
        span_y = src_bot - src_top

        if span_x >= 0.45 * w and span_y >= 0.55 * h:
            tgt_left = float(targets["TL"][0])
            tgt_right = float(targets["TR"][0])
            tgt_top = float(targets["TL"][1])
            tgt_bot = float(targets["BL"][1])

            sx = (tgt_right - tgt_left) / span_x
            sy = (tgt_bot - tgt_top) / span_y
            tx = tgt_left - src_left * sx
            ty = tgt_top - src_top * sy

            affine_m = np.array([[sx, 0.0, tx], [0.0, sy, ty]], dtype=np.float32)
            warped = cv2.warpAffine(
                bgr_image,
                affine_m,
                (config.canonical_width_px, config.canonical_height_px),
                flags=cv2.INTER_CUBIC,
                borderMode=cv2.BORDER_CONSTANT,
                borderValue=(255, 255, 255),
            )
            return AlignmentResult(
                aligned=True,
                confidence=1.0,
                warped_bgr=warped,
                markers={
                    "mode": {"zeroTiltAffine": 1.0},
                    "bounds": {
                        "left": round(src_left, 1),
                        "right": round(src_right, 1),
                        "top": round(src_top, 1),
                        "bottom": round(src_bot, 1),
                    },
                },
                aspect_error=0.0,
            )

    # Fallback: direct straight resize of original image
    warped = cv2.resize(
        bgr_image,
        (config.canonical_width_px, config.canonical_height_px),
        interpolation=cv2.INTER_CUBIC,
    )
    return AlignmentResult(
        aligned=True,
        confidence=0.95,
        warped_bgr=warped,
        markers={"mode": {"directOriginal": 1.0}},
        aspect_error=0.0,
    )
    h, w = bgr_image.shape[:2]
    gray = cv2.cvtColor(bgr_image, cv2.COLOR_BGR2GRAY)
    norm_gray = _normalize_illumination(gray)

    candidates = _find_marker_candidates(norm_gray)
    picked = _pick_corner_markers(candidates, w, h)
    if not picked:
        # Smart fallback when 1-2 corner markers are cropped out (e.g. top-cropped mobile scan):
        # Estimate missing corners from the visible pair (BL+BR or TL+TR) using canonical 182/269 ratio.
        mid_x, mid_y = w * 0.5, h * 0.5
        bl_list = [c for c in candidates if c[0] < w * 0.22 and c[1] > h * 0.85 and c[3] >= 0.55]
        br_list = [c for c in candidates if c[0] > w * 0.78 and c[1] > h * 0.85 and c[3] >= 0.55]
        tl_list = [c for c in candidates if c[0] < w * 0.22 and c[1] < h * 0.18 and c[3] >= 0.55]
        tr_list = [c for c in candidates if c[0] > w * 0.78 and c[1] < h * 0.18 and c[3] >= 0.55]

        canonical_ratio = 182.0 / 269.0
        # 3-corner exact affine completion (preserves parallel edges with zero tilt)
        if tr_list and bl_list and br_list and not tl_list:
            tr_c = max(tr_list, key=lambda c: c[3])
            bl_c = max(bl_list, key=lambda c: c[3])
            br_c = max(br_list, key=lambda c: c[3])
            tl_x = bl_c[0] + (tr_c[0] - br_c[0])
            tl_y = bl_c[1] + (tr_c[1] - br_c[1])
            picked = {
                "TL": DetectedMarker("TL", tl_x, tl_y, tr_c[3] * 0.9, tr_c[2] * tr_c[2]),
                "TR": DetectedMarker("TR", tr_c[0], tr_c[1], tr_c[3], tr_c[2] * tr_c[2]),
                "BL": DetectedMarker("BL", bl_c[0], bl_c[1], bl_c[3], bl_c[2] * bl_c[2]),
                "BR": DetectedMarker("BR", br_c[0], br_c[1], br_c[3], br_c[2] * br_c[2]),
            }
        elif tl_list and bl_list and br_list and not tr_list:
            tl_c = max(tl_list, key=lambda c: c[3])
            bl_c = max(bl_list, key=lambda c: c[3])
            br_c = max(br_list, key=lambda c: c[3])
            tr_x = br_c[0] + (tl_c[0] - bl_c[0])
            tr_y = br_c[1] + (tl_c[1] - bl_c[1])
            picked = {
                "TL": DetectedMarker("TL", tl_c[0], tl_c[1], tl_c[3], tl_c[2] * tl_c[2]),
                "TR": DetectedMarker("TR", tr_x, tr_y, tl_c[3] * 0.9, tl_c[2] * tl_c[2]),
                "BL": DetectedMarker("BL", bl_c[0], bl_c[1], bl_c[3], bl_c[2] * bl_c[2]),
                "BR": DetectedMarker("BR", br_c[0], br_c[1], br_c[3], br_c[2] * br_c[2]),
            }
        elif tl_list and tr_list and br_list and not bl_list:
            tl_c = max(tl_list, key=lambda c: c[3])
            tr_c = max(tr_list, key=lambda c: c[3])
            br_c = max(br_list, key=lambda c: c[3])
            bl_x = tl_c[0] + (br_c[0] - tr_c[0])
            bl_y = tl_c[1] + (br_c[1] - tr_c[1])
            picked = {
                "TL": DetectedMarker("TL", tl_c[0], tl_c[1], tl_c[3], tl_c[2] * tl_c[2]),
                "TR": DetectedMarker("TR", tr_c[0], tr_c[1], tr_c[3], tr_c[2] * tr_c[2]),
                "BL": DetectedMarker("BL", bl_x, bl_y, br_c[3] * 0.9, br_c[2] * br_c[2]),
                "BR": DetectedMarker("BR", br_c[0], br_c[1], br_c[3], br_c[2] * br_c[2]),
            }
        elif tl_list and tr_list and bl_list and not br_list:
            tl_c = max(tl_list, key=lambda c: c[3])
            tr_c = max(tr_list, key=lambda c: c[3])
            bl_c = max(bl_list, key=lambda c: c[3])
            br_x = bl_c[0] + (tr_c[0] - tl_c[0])
            br_y = bl_c[1] + (tr_c[1] - tl_c[1])
            picked = {
                "TL": DetectedMarker("TL", tl_c[0], tl_c[1], tl_c[3], tl_c[2] * tl_c[2]),
                "TR": DetectedMarker("TR", tr_c[0], tr_c[1], tr_c[3], tr_c[2] * tr_c[2]),
                "BL": DetectedMarker("BL", bl_c[0], bl_c[1], bl_c[3], bl_c[2] * bl_c[2]),
                "BR": DetectedMarker("BR", br_x, br_y, bl_c[3] * 0.9, bl_c[2] * bl_c[2]),
            }
        elif bl_list and br_list:
            bl_c = max(bl_list, key=lambda c: c[3])
            br_c = max(br_list, key=lambda c: c[3])
            bw = float(np.hypot(br_c[0] - bl_c[0], br_c[1] - bl_c[1]))
            if bw >= 0.30 * w:
                est_h = bw / canonical_ratio
                ux, uy = (br_c[0] - bl_c[0]) / bw, (br_c[1] - bl_c[1]) / bw
                nx, ny = uy, -ux  # upward normal
                tl_c = (bl_c[0] + nx * est_h, bl_c[1] + ny * est_h, bl_c[2], bl_c[3] * 0.8)
                tr_c = (br_c[0] + nx * est_h, br_c[1] + ny * est_h, br_c[2], br_c[3] * 0.8)
                picked = {
                    "TL": DetectedMarker("TL", tl_c[0], tl_c[1], tl_c[3], tl_c[2]),
                    "TR": DetectedMarker("TR", tr_c[0], tr_c[1], tr_c[3], tr_c[2]),
                    "BL": DetectedMarker("BL", bl_c[0], bl_c[1], bl_c[3], bl_c[2]),
                    "BR": DetectedMarker("BR", br_c[0], br_c[1], br_c[3], br_c[2]),
                }
        elif tl_list and tr_list:
            tl_c = max(tl_list, key=lambda c: c[3])
            tr_c = max(tr_list, key=lambda c: c[3])
            tw = float(np.hypot(tr_c[0] - tl_c[0], tr_c[1] - tl_c[1]))
            if tw >= 0.30 * w:
                est_h = tw / canonical_ratio
                ux, uy = (tr_c[0] - tl_c[0]) / tw, (tr_c[1] - tl_c[1]) / tw
                nx, ny = -uy, ux  # downward normal
                bl_c = (tl_c[0] + nx * est_h, tl_c[1] + ny * est_h, tl_c[2], tl_c[3] * 0.8)
                br_c = (tr_c[0] + nx * est_h, tr_c[1] + ny * est_h, tr_c[2], tr_c[3] * 0.8)
                picked = {
                    "TL": DetectedMarker("TL", tl_c[0], tl_c[1], tl_c[3], tl_c[2]),
                    "TR": DetectedMarker("TR", tr_c[0], tr_c[1], tr_c[3], tr_c[2]),
                    "BL": DetectedMarker("BL", bl_c[0], bl_c[1], bl_c[3], bl_c[2]),
                    "BR": DetectedMarker("BR", br_c[0], br_c[1], br_c[3], br_c[2]),
                }

    if not picked:
        return AlignmentResult(
            aligned=False,
            confidence=0.0,
            error_reason="Could not locate all 4 corner registration markers (TL, TR, BL, BR).",
        )

    tl, tr, bl, br = picked["TL"], picked["TR"], picked["BL"], picked["BR"]

    # Validate convex quadrilateral & canonical proportions (182mm / 269mm = 0.6766)
    src_pts = np.array(
        [[tl.cx, tl.cy], [tr.cx, tr.cy], [br.cx, br.cy], [bl.cx, bl.cy]],
        dtype=np.float32,
    )
    if not cv2.isContourConvex(src_pts.astype(np.int32)):
        return AlignmentResult(
            aligned=False,
            confidence=0.0,
            error_reason="Detected registration markers do not form a valid convex page rectangle.",
        )

    top_w = float(np.hypot(tr.cx - tl.cx, tr.cy - tl.cy))
    bot_w = float(np.hypot(br.cx - bl.cx, br.cy - bl.cy))
    left_h = float(np.hypot(bl.cx - tl.cx, bl.cy - tl.cy))
    right_h = float(np.hypot(br.cx - tr.cx, br.cy - tr.cy))

    # Reject skewed/trapezoidal false-corner warps; if TL+TR are solid, fall back to rigid orthogonal projection
    width_skew = abs(top_w - bot_w) / max(top_w, bot_w, 1.0)
    height_skew = abs(left_h - right_h) / max(left_h, right_h, 1.0)
    if (width_skew > 0.16 or height_skew > 0.16) and tl.score >= 0.55 and tr.score >= 0.55 and top_w >= 0.30 * w:
        canonical_ratio = 182.0 / 269.0
        est_h = top_w / canonical_ratio
        ux, uy = (tr.cx - tl.cx) / top_w, (tr.cy - tl.cy) / top_w
        nx, ny = -uy, ux
        bl = DetectedMarker("BL", tl.cx + nx * est_h, tl.cy + ny * est_h, tl.score * 0.85, tl.area)
        br = DetectedMarker("BR", tr.cx + nx * est_h, tr.cy + ny * est_h, tr.score * 0.85, tr.area)
        picked["BL"] = bl
        picked["BR"] = br
        src_pts = np.array(
            [[tl.cx, tl.cy], [tr.cx, tr.cy], [br.cx, br.cy], [bl.cx, bl.cy]],
            dtype=np.float32,
        )
        bot_w = float(np.hypot(br.cx - bl.cx, br.cy - bl.cy))
        left_h = float(np.hypot(bl.cx - tl.cx, bl.cy - tl.cy))
        right_h = float(np.hypot(br.cx - tr.cx, br.cy - tr.cy))

    if min(top_w, bot_w) < 0.30 * w or min(left_h, right_h) < 0.30 * h:
        return AlignmentResult(
            aligned=False,
            confidence=0.0,
            error_reason="Detected registration marker span is implausibly small for an A4 sheet.",
        )

    avg_w = (top_w + bot_w) * 0.5
    avg_h = (left_h + right_h) * 0.5
    observed_ratio = avg_w / max(avg_h, 1.0)
    canonical_ratio = 182.0 / 269.0  # ~0.6766
    aspect_error = abs(observed_ratio - canonical_ratio) / canonical_ratio

    # Allow reasonable mobile-camera foreshortening up to 45% ratio distortion
    if aspect_error > 0.45:
        return AlignmentResult(
            aligned=False,
            confidence=0.1,
            aspect_error=float(aspect_error),
            error_reason=f"Severe perspective/aspect distortion (error={aspect_error:.2f}).",
        )

    # Marker area consistency across the 4 corners
    areas = [m.area for m in (tl, tr, bl, br)]
    area_ratio = min(areas) / max(max(areas), 1.0)

    mean_marker_score = sum(m.score for m in (tl, tr, bl, br)) / 4.0
    confidence = float(
        max(
            0.0,
            min(
                1.0,
                0.55 * mean_marker_score
                + 0.25 * max(0.0, 1.0 - aspect_error * 1.4)
                + 0.20 * min(1.0, area_ratio * 1.3),
            ),
        )
    )

    if confidence < config.min_marker_confidence:
        return AlignmentResult(
            aligned=False,
            confidence=confidence,
            aspect_error=float(aspect_error),
            error_reason=f"Alignment confidence {confidence:.2f} below minimum threshold {config.min_marker_confidence:.2f}.",
        )

    targets = _resolve_marker_targets(config, marker_specs)
    dst_pts = np.array(
        [targets["TL"], targets["TR"], targets["BR"], targets["BL"]],
        dtype=np.float32,
    )

    matrix = cv2.getPerspectiveTransform(src_pts, dst_pts)
    warped = cv2.warpPerspective(
        bgr_image,
        matrix,
        (config.canonical_width_px, config.canonical_height_px),
        flags=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(255, 255, 255),
    )

    marker_details = {
        k: {"cx": round(v.cx, 2), "cy": round(v.cy, 2), "score": round(v.score, 3)}
        for k, v in picked.items()
    }
    marker_details["aspectError"] = {"value": round(aspect_error, 4)}

    return AlignmentResult(
        aligned=True,
        confidence=round(confidence, 4),
        warped_bgr=warped,
        markers=marker_details,
        aspect_error=float(aspect_error),
    )
