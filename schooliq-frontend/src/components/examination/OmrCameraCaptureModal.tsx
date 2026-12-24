"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  CheckCircle2,
  Loader2,
  X,
  AlertTriangle,
  ScanLine,
} from "lucide-react";
import {
  analyzeOmrFrameAlignment,
  type CornerId,
  type OmrAlignmentResult,
} from "@/lib/omrCornerDetector";

interface OmrCameraCaptureModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureFile: (file: File) => void;
}

const ANALYSIS_W = 280;
const ANALYSIS_H = 396;
const LOCK_STREAK_REQUIRED = 2;

const INITIAL_CORNERS: OmrAlignmentResult["corners"] = {
  TL: { id: "TL", detected: false, xNorm: 0, yNorm: 0, score: 0 },
  TR: { id: "TR", detected: false, xNorm: 0, yNorm: 0, score: 0 },
  BL: { id: "BL", detected: false, xNorm: 0, yNorm: 0, score: 0 },
  BR: { id: "BR", detected: false, xNorm: 0, yNorm: 0, score: 0 },
};

/**
 * Computes the video pixel crop box matching a guide overlay element inside an object-contain <video>.
 */
function computeGuideVideoCrop(
  video: HTMLVideoElement,
  guide: HTMLDivElement | null,
  marginFraction = 0
): { sx: number; sy: number; sw: number; sh: number } | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;

  if (!guide) {
    return { sx: 0, sy: 0, sw: vw, sh: vh };
  }

  const vRect = video.getBoundingClientRect();
  const gRect = guide.getBoundingClientRect();
  if (vRect.width <= 0 || vRect.height <= 0 || gRect.width <= 0 || gRect.height <= 0) {
    return { sx: 0, sy: 0, sw: vw, sh: vh };
  }

  // Compute rendered video content box inside object-contain <video>
  const videoAspect = vw / vh;
  const boxAspect = vRect.width / vRect.height;
  let renderedW = vRect.width;
  let renderedH = vRect.height;
  let offsetX = 0;
  let offsetY = 0;

  if (boxAspect > videoAspect) {
    renderedH = vRect.height;
    renderedW = renderedH * videoAspect;
    offsetX = (vRect.width - renderedW) / 2;
  } else {
    renderedW = vRect.width;
    renderedH = renderedW / videoAspect;
    offsetY = (vRect.height - renderedH) / 2;
  }

  const relX0 = (gRect.left - (vRect.left + offsetX)) / renderedW;
  const relY0 = (gRect.top - (vRect.top + offsetY)) / renderedH;
  const relX1 = (gRect.right - (vRect.left + offsetX)) / renderedW;
  const relY1 = (gRect.bottom - (vRect.top + offsetY)) / renderedH;

  const padX = (relX1 - relX0) * marginFraction;
  const padY = (relY1 - relY0) * marginFraction;

  const sx = Math.max(0, Math.floor((relX0 - padX) * vw));
  const sy = Math.max(0, Math.floor((relY0 - padY) * vh));
  const ex = Math.min(vw, Math.ceil((relX1 + padX) * vw));
  const ey = Math.min(vh, Math.ceil((relY1 + padY) * vh));

  if (ex - sx < 64 || ey - sy < 64) {
    return { sx: 0, sy: 0, sw: vw, sh: vh };
  }
  return { sx, sy, sw: ex - sx, sh: ey - sy };
}

export const OmrCameraCaptureModal: React.FC<OmrCameraCaptureModalProps> = ({
  open,
  onClose,
  onCaptureFile,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const guideRef = useRef<HTMLDivElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lockStreakRef = useRef(0);
  const autoCapturedRef = useRef(false);

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [statusText, setStatusText] = useState("Place A4 OMR inside the 4 corner brackets");
  const [corners, setCorners] = useState<OmrAlignmentResult["corners"]>(INITIAL_CORNERS);
  const [isAlignedLocked, setIsAlignedLocked] = useState(false);
  const [autoCaptureOnLock, setAutoCaptureOnLock] = useState(true);
  const autoCaptureOnLockRef = useRef(true);

  useEffect(() => {
    autoCaptureOnLockRef.current = autoCaptureOnLock;
  }, [autoCaptureOnLock]);

  const performCapture = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    // Slight 5% padding around the A4 guide guarantees all 4 fiducial squares + quiet zones stay crisp
    const crop = computeGuideVideoCrop(video, guideRef.current, 0.05);
    if (!crop) return;

    const canvas = document.createElement("canvas");
    canvas.width = crop.sw;
    canvas.height = crop.sh;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(
      video,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      0,
      0,
      crop.sw,
      crop.sh
    );
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `omr_camera_${Date.now()}.jpg`, {
          type: "image/jpeg",
        });
        onCaptureFile(file);
        onClose();
      },
      "image/jpeg",
      0.95
    );
  }, [onCaptureFile, onClose]);

  useEffect(() => {
    if (!open) return;
    let active = true;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    lockStreakRef.current = 0;
    autoCapturedRef.current = false;

    const startCamera = async () => {
      setStarting(true);
      setCameraError(null);
      setIsAlignedLocked(false);
      setCorners(INITIAL_CORNERS);
      setStatusText("Initializing camera...");

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: false,
        });
        if (!active) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setStarting(false);

        const probeCanvas = document.createElement("canvas");
        probeCanvas.width = ANALYSIS_W;
        probeCanvas.height = ANALYSIS_H;
        const ctx = probeCanvas.getContext("2d", { willReadFrequently: true });

        intervalId = setInterval(() => {
          const video = videoRef.current;
          if (!video || !ctx || video.readyState < 2) return;

          const crop = computeGuideVideoCrop(video, guideRef.current, 0.02);
          if (!crop) return;

          ctx.drawImage(
            video,
            crop.sx,
            crop.sy,
            crop.sw,
            crop.sh,
            0,
            0,
            ANALYSIS_W,
            ANALYSIS_H
          );

          const res = analyzeOmrFrameAlignment(ctx, ANALYSIS_W, ANALYSIS_H);
          setCorners(res.corners);

          if (res.ready) {
            lockStreakRef.current += 1;
            if (lockStreakRef.current >= LOCK_STREAK_REQUIRED) {
              setIsAlignedLocked(true);
              setStatusText(
                autoCaptureOnLockRef.current
                  ? "4 Corners Locked — Auto-Capturing..."
                  : "4 Corners Locked — 100% Aligned & Ready"
              );
            } else {
              setIsAlignedLocked(false);
              setStatusText("Hold steady — locking 4 corner alignment...");
            }
          } else {
            lockStreakRef.current = 0;
            setIsAlignedLocked(false);
            setStatusText(res.reason);
          }
        }, 180);
      } catch (err: unknown) {
        if (!active) return;
        setStarting(false);
        setCameraError(
          err instanceof Error
            ? err.message
            : "Camera access denied. Please allow camera permission."
        );
      }
    };

    void startCamera();

    return () => {
      active = false;
      if (intervalId) clearInterval(intervalId);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open]);

  // Optional hands-free auto-capture when 4 corners strictly lock
  useEffect(() => {
    if (!open || !isAlignedLocked || !autoCaptureOnLock || autoCapturedRef.current) return;
    autoCapturedRef.current = true;
    const t = setTimeout(() => {
      performCapture();
    }, 180);
    return () => clearTimeout(t);
  }, [open, isAlignedLocked, autoCaptureOnLock, performCapture]);

  if (!open || typeof document === "undefined") return null;

  const handleManualCapture = () => {
    if (!isAlignedLocked || cameraError) return;
    performCapture();
  };

  const cornerList: CornerId[] = ["TL", "TR", "BL", "BR"];

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-3 sm:p-4">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#111B30] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#253456] px-4 py-3">
          <div className="flex items-center gap-2">
            <ScanLine className="h-5 w-5 text-blue-600 dark:text-sky-400" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              4-Corner Locked OMR Scanner
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scanner"
            className="rounded-lg p-1 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#182542] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Camera Viewport with Precision A4 Corner Brackets */}
        <div className="relative bg-black flex items-center justify-center overflow-hidden min-h-[340px]">
          {starting && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-black/75 text-white text-xs">
              <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
              <span>Starting high-resolution camera...</span>
            </div>
          )}

          {cameraError ? (
            <div className="flex h-72 flex-col items-center justify-center p-6 text-center text-sm text-rose-300">
              <AlertTriangle className="mb-2 h-7 w-7" />
              <p>{cameraError}</p>
            </div>
          ) : (
            <div className="relative w-full flex items-center justify-center">
              <video
                ref={videoRef}
                playsInline
                muted
                className="max-h-[62vh] w-full object-contain"
              />

              {/* Centered A4 Portrait Target Frame */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
                <div
                  ref={guideRef}
                  className={`relative h-full max-h-[56vh] aspect-[210/297] rounded-lg border-2 transition-colors duration-150 ${
                    isAlignedLocked
                      ? "border-emerald-400 shadow-[0_0_0_9999px_rgba(2,6,23,0.55),0_0_24px_rgba(16,185,129,0.55)]"
                      : "border-white/50 border-dashed shadow-[0_0_0_9999px_rgba(2,6,23,0.55)]"
                  }`}
                >
                  {/* 4 Fiducial Corner Target Brackets */}
                  <div
                    className={`absolute -top-1 -left-1 h-7 w-7 rounded-tl-md border-t-4 border-l-4 transition-colors ${
                      corners.TL.detected ? "border-emerald-400" : "border-amber-400"
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 rounded px-1 text-[8px] font-extrabold ${
                        corners.TL.detected
                          ? "bg-emerald-500 text-white"
                          : "bg-amber-500/80 text-slate-950"
                      }`}
                    >
                      TL
                    </span>
                  </div>

                  <div
                    className={`absolute -top-1 -right-1 h-7 w-7 rounded-tr-md border-t-4 border-r-4 transition-colors ${
                      corners.TR.detected ? "border-emerald-400" : "border-amber-400"
                    }`}
                  >
                    <span
                      className={`absolute top-1 right-1 rounded px-1 text-[8px] font-extrabold ${
                        corners.TR.detected
                          ? "bg-emerald-500 text-white"
                          : "bg-amber-500/80 text-slate-950"
                      }`}
                    >
                      TR
                    </span>
                  </div>

                  <div
                    className={`absolute -bottom-1 -left-1 h-7 w-7 rounded-bl-md border-b-4 border-l-4 transition-colors ${
                      corners.BL.detected ? "border-emerald-400" : "border-amber-400"
                    }`}
                  >
                    <span
                      className={`absolute bottom-1 left-1 rounded px-1 text-[8px] font-extrabold ${
                        corners.BL.detected
                          ? "bg-emerald-500 text-white"
                          : "bg-amber-500/80 text-slate-950"
                      }`}
                    >
                      BL
                    </span>
                  </div>

                  <div
                    className={`absolute -bottom-1 -right-1 h-7 w-7 rounded-br-md border-b-4 border-r-4 transition-colors ${
                      corners.BR.detected ? "border-emerald-400" : "border-amber-400"
                    }`}
                  >
                    <span
                      className={`absolute bottom-1 right-1 rounded px-1 text-[8px] font-extrabold ${
                        corners.BR.detected
                          ? "bg-emerald-500 text-white"
                          : "bg-amber-500/80 text-slate-950"
                      }`}
                    >
                      BR
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Live 4-Corner Telemetry + Hard Capture Lock */}
        <div className="space-y-2.5 bg-slate-50 dark:bg-[#0B1222] px-4 py-3 border-t border-slate-200 dark:border-[#253456]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isAlignedLocked
                  ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300"
                  : "bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300"
              }`}
            >
              {isAlignedLocked ? (
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{statusText}</span>
            </div>

            {/* Individual Corner Status Dots */}
            <div className="flex items-center gap-1">
              {cornerList.map((cid) => {
                const ok = corners[cid].detected;
                return (
                  <span
                    key={cid}
                    className={`rounded px-1.5 py-0.5 text-[10px] font-bold border ${
                      ok
                        ? "border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "border-slate-300 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-400"
                    }`}
                  >
                    {cid} {ok ? "✓" : "·"}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={autoCaptureOnLock}
                onChange={(e) => setAutoCaptureOnLock(e.target.checked)}
              />
              Auto-capture on 4-corner lock
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                title="Cancel"
                aria-label="Cancel"
                onClick={onClose}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 dark:border-[#253456] bg-white dark:bg-[#111B30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#182542]"
              >
                <span className="uiverse-pill-icon"><X className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Cancel</span>
              </button>
              <button
                type="button"
                disabled={!isAlignedLocked || Boolean(cameraError)}
                onClick={handleManualCapture}
                title={
                  isAlignedLocked
                    ? "Capture aligned OMR sheet"
                    : "Locked until all 4 corner marks align inside frame"
                }
                aria-label={isAlignedLocked ? "Capture & Grade" : "Align 4 Corners"}
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 text-white hover:bg-blue-700"
              >
                <span className="uiverse-pill-icon"><Camera className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">
                  {isAlignedLocked ? "Capture & Grade" : "Align 4 Corners"}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
