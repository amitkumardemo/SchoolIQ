export type CornerId = "TL" | "TR" | "BL" | "BR";

export interface CornerMatch {
  id: CornerId;
  detected: boolean;
  xNorm: number;
  yNorm: number;
  score: number;
}

export interface OmrAlignmentResult {
  corners: Record<CornerId, CornerMatch>;
  detectedCount: number;
  allFourDetected: boolean;
  geometryAligned: boolean;
  isBright: boolean;
  isSharp: boolean;
  hasPaperContrast: boolean;
  ready: boolean;
  reason: string;
}

interface CornerRoi {
  id: CornerId;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

function detectFiducialInRoi(
  gray: Float32Array,
  imgW: number,
  imgH: number,
  roi: CornerRoi
): CornerMatch {
  const w = roi.x1 - roi.x0;
  const h = roi.y1 - roi.y0;
  if (w <= 6 || h <= 6) {
    return { id: roi.id, detected: false, xNorm: 0, yNorm: 0, score: 0 };
  }

  // Estimate bright paper reference (85th percentile approximation via histogram)
  const hist = new Uint32Array(256);
  let totalPixels = 0;
  for (let y = roi.y0; y < roi.y1; y += 1) {
    const rowOff = y * imgW;
    for (let x = roi.x0; x < roi.x1; x += 1) {
      const v = Math.max(0, Math.min(255, Math.round(gray[rowOff + x])));
      hist[v] += 1;
      totalPixels += 1;
    }
  }

  const target85 = Math.floor(totalPixels * 0.85);
  let acc = 0;
  let whiteRef = 180;
  for (let v = 0; v < 256; v += 1) {
    acc += hist[v];
    if (acc >= target85) {
      whiteRef = v;
      break;
    }
  }

  // Must have bright paper surface in the corner region
  if (whiteRef < 95) {
    return { id: roi.id, detected: false, xNorm: 0, yNorm: 0, score: 0 };
  }

  const darkThreshold = Math.min(125, whiteRef * 0.62);
  const roiPixels = w * h;
  const visited = new Uint8Array(roiPixels);
  const queue = new Int32Array(roiPixels);

  let best: CornerMatch = { id: roi.id, detected: false, xNorm: 0, yNorm: 0, score: 0 };

  for (let ly = 1; ly < h - 1; ly += 1) {
    for (let lx = 1; lx < w - 1; lx += 1) {
      const lIdx = ly * w + lx;
      if (visited[lIdx]) continue;
      const gx = roi.x0 + lx;
      const gy = roi.y0 + ly;
      if (gray[gy * imgW + gx] >= darkThreshold) continue;

      // Connected-component BFS
      let head = 0;
      let tail = 0;
      queue[tail++] = lIdx;
      visited[lIdx] = 1;

      let area = 0;
      let minX = lx;
      let maxX = lx;
      let minY = ly;
      let maxY = ly;
      let sumX = 0;
      let sumY = 0;
      let darkSum = 0;

      while (head < tail) {
        const curr = queue[head++];
        const cx = curr % w;
        const cy = (curr - cx) / w;
        const fgx = roi.x0 + cx;
        const fgy = roi.y0 + cy;
        area += 1;
        sumX += fgx;
        sumY += fgy;
        darkSum += gray[fgy * imgW + fgx];

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        const neighbors = [
          cx > 0 ? curr - 1 : -1,
          cx + 1 < w ? curr + 1 : -1,
          cy > 0 ? curr - w : -1,
          cy + 1 < h ? curr + w : -1,
        ];
        for (const nb of neighbors) {
          if (nb < 0 || visited[nb]) continue;
          const nbx = roi.x0 + (nb % w);
          const nby = roi.y0 + Math.floor(nb / w);
          if (gray[nby * imgW + nbx] < darkThreshold) {
            visited[nb] = 1;
            queue[tail++] = nb;
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const aspect = bw / Math.max(1, bh);
      const fillRatio = area / Math.max(1, bw * bh);

      if (
        area < 14 ||
        area > roiPixels * 0.25 ||
        bw < 4 ||
        bh < 4 ||
        bw > 34 ||
        bh > 34 ||
        aspect < 0.45 ||
        aspect > 2.2 ||
        fillRatio < 0.48
      ) {
        continue;
      }

      // Check bright paper quiet-zone ring around candidate square
      const pad = 3;
      const rx0 = Math.max(0, roi.x0 + minX - pad);
      const rx1 = Math.min(imgW - 1, roi.x0 + maxX + pad);
      const ry0 = Math.max(0, roi.y0 + minY - pad);
      const ry1 = Math.min(imgH - 1, roi.y0 + maxY + pad);

      let ringSum = 0;
      let ringCount = 0;
      for (let ry = ry0; ry <= ry1; ry += 1) {
        for (let rx = rx0; rx <= rx1; rx += 1) {
          const insideBox =
            rx >= roi.x0 + minX - 1 &&
            rx <= roi.x0 + maxX + 1 &&
            ry >= roi.y0 + minY - 1 &&
            ry <= roi.y0 + maxY + 1;
          if (!insideBox) {
            ringSum += gray[ry * imgW + rx];
            ringCount += 1;
          }
        }
      }

      if (ringCount < 6) continue;
      const ringMean = ringSum / ringCount;
      const darkMean = darkSum / area;
      const contrast = ringMean - darkMean;
      if (contrast < 28) continue;

      const score = contrast * fillRatio;
      if (score > best.score) {
        best = {
          id: roi.id,
          detected: true,
          xNorm: sumX / area / imgW,
          yNorm: sumY / area / imgH,
          score,
        };
      }
    }
  }

  return best;
}

export function analyzeOmrFrameAlignment(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): OmrAlignmentResult {
  const { data } = ctx.getImageData(0, 0, width, height);
  const gray = new Float32Array(width * height);

  let brightSum = 0;
  let centerWhitePixels = 0;
  let centerTotal = 0;
  const cx0 = Math.floor(width * 0.2);
  const cx1 = Math.floor(width * 0.8);
  const cy0 = Math.floor(height * 0.2);
  const cy1 = Math.floor(height * 0.8);

  for (let y = 0; y < height; y += 1) {
    const rowOff = y * width;
    const inCy = y >= cy0 && y <= cy1;
    for (let x = 0; x < width; x += 1) {
      const idx = rowOff + x;
      const d = idx * 4;
      const g = 0.299 * data[d] + 0.587 * data[d + 1] + 0.114 * data[d + 2];
      gray[idx] = g;
      brightSum += g;
      if (inCy && x >= cx0 && x <= cx1) {
        centerTotal += 1;
        if (g >= 120) centerWhitePixels += 1;
      }
    }
  }

  const avgBrightness = brightSum / gray.length;
  const isBright = avgBrightness >= 65 && avgBrightness <= 246;
  const hasPaperContrast = centerTotal > 0 && centerWhitePixels / centerTotal >= 0.25;

  // Center-region Laplacian sharpness variance
  let lapSum = 0;
  let lapSqSum = 0;
  let lapCount = 0;
  for (let y = Math.max(1, cy0); y < Math.min(height - 1, cy1); y += 1) {
    for (let x = Math.max(1, cx0); x < Math.min(width - 1, cx1); x += 1) {
      const idx = y * width + x;
      const lap =
        gray[idx - width] +
        gray[idx + width] +
        gray[idx - 1] +
        gray[idx + 1] -
        4 * gray[idx];
      lapSum += lap;
      lapSqSum += lap * lap;
      lapCount += 1;
    }
  }
  const lapMean = lapCount > 0 ? lapSum / lapCount : 0;
  const lapVar = lapCount > 0 ? lapSqSum / lapCount - lapMean * lapMean : 0;
  const isSharp = lapVar >= 16;

  // Detect the 4 printed corner black registration markers (TL, TR, BL, BR)
  const roiW = Math.round(width * 0.24);
  const roiH = Math.round(height * 0.17);
  const rois: CornerRoi[] = [
    { id: "TL", x0: 0, y0: 0, x1: roiW, y1: roiH },
    { id: "TR", x0: width - roiW, y0: 0, x1: width, y1: roiH },
    { id: "BL", x0: 0, y0: height - roiH, x1: roiW, y1: height },
    { id: "BR", x0: width - roiW, y0: height - roiH, x1: width, y1: height },
  ];

  const corners: Record<CornerId, CornerMatch> = {
    TL: detectFiducialInRoi(gray, width, height, rois[0]),
    TR: detectFiducialInRoi(gray, width, height, rois[1]),
    BL: detectFiducialInRoi(gray, width, height, rois[2]),
    BR: detectFiducialInRoi(gray, width, height, rois[3]),
  };

  const missingCorners = (Object.keys(corners) as CornerId[]).filter(
    (k) => !corners[k].detected
  );
  const detectedCount = 4 - missingCorners.length;
  const allFourDetected = detectedCount === 4;

  let geometryAligned = false;
  let tiltReason = "";
  if (allFourDetected) {
    const tl = corners.TL;
    const tr = corners.TR;
    const bl = corners.BL;
    const br = corners.BR;
    const topW = tr.xNorm - tl.xNorm;
    const botW = br.xNorm - bl.xNorm;
    const leftH = bl.yNorm - tl.yNorm;
    const rightH = br.yNorm - tr.yNorm;

    const spanOk = topW >= 0.54 && botW >= 0.54 && leftH >= 0.58 && rightH >= 0.58;
    const widthSym = Math.abs(topW - botW) / Math.max(0.01, topW, botW) <= 0.16;
    const heightSym = Math.abs(leftH - rightH) / Math.max(0.01, leftH, rightH) <= 0.16;
    const levelOk =
      Math.abs(tl.yNorm - tr.yNorm) <= 0.085 &&
      Math.abs(bl.yNorm - br.yNorm) <= 0.085 &&
      Math.abs(tl.xNorm - bl.xNorm) <= 0.085 &&
      Math.abs(tr.xNorm - br.xNorm) <= 0.085;

    geometryAligned = spanOk && widthSym && heightSym && levelOk;
    if (!spanOk) {
      tiltReason = "Move closer so A4 OMR corners sit near the 4 brackets";
    } else if (!widthSym || !heightSym || !levelOk) {
      tiltReason = "Sheet is tilted — hold camera parallel over all 4 corners";
    }
  }

  let reason = "4 Corners Locked — 100% Aligned & Ready";
  if (!isBright) {
    reason =
      avgBrightness < 65
        ? "Too dark — move to brighter lighting"
        : "Too bright / glare — reduce direct light";
  } else if (!hasPaperContrast) {
    reason = "Place printed white A4 OMR sheet inside the frame";
  } else if (!allFourDetected) {
    reason = `Align ${missingCorners.join(", ")} black corner mark(s) inside brackets`;
  } else if (!geometryAligned) {
    reason = tiltReason;
  } else if (!isSharp) {
    reason = "Hold camera steady — image is blurry";
  }

  const ready =
    isBright && hasPaperContrast && allFourDetected && geometryAligned && isSharp;

  return {
    corners,
    detectedCount,
    allFourDetected,
    geometryAligned,
    isBright,
    isSharp,
    hasPaperContrast,
    ready,
    reason,
  };
}
