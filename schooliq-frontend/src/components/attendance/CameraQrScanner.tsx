"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, RefreshCw, X } from "lucide-react";

interface CameraQrScannerProps {
  onScan: (decodedText: string) => void;
  cooldownMs?: number;
  label?: string;
  autoStart?: boolean;
  compactPhoneFrame?: boolean;
  onClose?: () => void;
}

export const CameraQrScanner: React.FC<CameraQrScannerProps> = ({
  onScan,
  cooldownMs = 15000,
  label = "Camera QR Scanner",
  autoStart = false,
  compactPhoneFrame = false,
  onClose,
}) => {
  const rawId = useId().replace(/:/g, "");
  const containerId = `qr-cam-${rawId}`;
  const scannerRef = useRef<any>(null);
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const recentScansRef = useRef<Map<string, number>>(new Map());
  const [isRunning, setIsRunning] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [errorMsg, setErrorMsg] = useState("");
  const [lastScanned, setLastScanned] = useState("");

  const stopScanner = async () => {
    try {
      if (scannerRef.current) {
        const state = scannerRef.current.getState?.();
        if (state === 2 || state === 3) {
          await scannerRef.current.stop();
        }
        await scannerRef.current.clear?.();
        scannerRef.current = null;
      }
    } catch {
      // ignore cleanup errors
    } finally {
      setIsRunning(false);
    }
  };

  const startScanner = async (mode: "environment" | "user" = facingMode) => {
    setErrorMsg("");
    await stopScanner();
    try {
      const { Html5Qrcode } = await import("html5-qrcode");
      const scanner = new Html5Qrcode(containerId);
      scannerRef.current = scanner;

      await scanner.start(
        { facingMode: mode },
        { fps: 10, qrbox: compactPhoneFrame ? { width: 170, height: 170 } : { width: 220, height: 220 } },
        (decodedText: string) => {
          const clean = decodedText.trim();
          if (!clean) return;
          const now = Date.now();
          const lastAt = recentScansRef.current.get(clean) || 0;
          if (now - lastAt < cooldownMs) {
            return;
          }
          recentScansRef.current.set(clean, now);
          setLastScanned(clean);
          onScanRef.current(clean);
        },
        () => {
          // ignore per-frame decode misses
        }
      );
      setIsRunning(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Camera access denied or no camera available on this device.";
      setErrorMsg(msg);
      setIsRunning(false);
    }
  };

  useEffect(() => {
    let active = true;
    if (autoStart) {
      const timer = setTimeout(() => {
        if (active) {
          void startScanner("environment");
        }
      }, 60);
      return () => {
        active = false;
        clearTimeout(timer);
        void stopScanner();
      };
    }
    return () => {
      active = false;
      void stopScanner();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  const handleToggleCamera = () => {
    if (isRunning) {
      void stopScanner();
    } else {
      void startScanner(facingMode);
    }
  };

  const handleSwitchFacing = () => {
    const next = facingMode === "environment" ? "user" : "environment";
    setFacingMode(next);
    if (isRunning) {
      void startScanner(next);
    }
  };

  if (compactPhoneFrame) {
    return (
      <div className="relative mx-auto w-full max-w-[248px] rounded-[26px] border-[3px] border-[#06345C] bg-[#04182D] p-2 shadow-xl">
        {/* Top Phone Speaker Notch & Live Badge */}
        <div className="mb-1.5 flex items-center justify-between px-1.5">
          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300">
            <span className={`h-2 w-2 rounded-full ${isRunning ? "bg-emerald-400 animate-pulse" : "bg-amber-400"}`} />
            {isRunning ? "LIVE CAM" : errorMsg ? "CAM ERROR" : "STARTING..."}
          </span>
          <span className="h-1.5 w-10 rounded-full bg-slate-700" />
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleSwitchFacing}
              title="Switch Front / Back Camera"
              aria-label="Switch Camera"
              className="uiverse-pill-btn uiverse-pill-sm bg-white/15 hover:bg-white/25 text-white"
            >
              <span className="uiverse-pill-icon"><RefreshCw className="h-3 w-3" /></span>
              <span className="uiverse-pill-label">{facingMode === "environment" ? "Back" : "Front"}</span>
            </button>
            {onClose && (
              <button
                type="button"
                onClick={() => {
                  void stopScanner();
                  onClose();
                }}
                title="Close Camera"
                aria-label="Close Camera"
                className="uiverse-pill-btn uiverse-pill-sm bg-rose-500/85 hover:bg-rose-600 text-white"
              >
                <span className="uiverse-pill-icon"><X className="h-3 w-3" /></span>
                <span className="uiverse-pill-label">Close</span>
              </button>
            )}
          </div>
        </div>

        {/* Phone Screen Viewport */}
        <div className="relative h-[212px] w-full overflow-hidden rounded-[16px] bg-slate-950">
          <div id={containerId} className="compact-qr-viewport h-full w-full" />

          {/* Aiming Brackets & Laser Sweep Overlay */}
          {isRunning && !errorMsg && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative h-36 w-36">
                <span className="absolute top-0 left-0 h-5 w-5 border-t-[3px] border-l-[3px] border-emerald-400 rounded-tl-md" />
                <span className="absolute top-0 right-0 h-5 w-5 border-t-[3px] border-r-[3px] border-emerald-400 rounded-tr-md" />
                <span className="absolute bottom-0 left-0 h-5 w-5 border-b-[3px] border-l-[3px] border-emerald-400 rounded-bl-md" />
                <span className="absolute bottom-0 right-0 h-5 w-5 border-b-[3px] border-r-[3px] border-emerald-400 rounded-br-md" />
                <div className="qr-laser-line absolute left-1 right-1 h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_8px_#34d399]" />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-950/95 p-3 text-center">
              <CameraOff className="h-7 w-7 text-rose-400" />
              <p className="text-[11px] font-semibold text-rose-200 leading-snug">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void startScanner(facingMode)}
                title="Retry Camera"
                aria-label="Retry Camera"
                className="uiverse-pill-btn uiverse-pill-sm bg-teal-600 text-white"
              >
                <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Retry Cam</span>
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4 text-teal-600" />
          <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
            {label}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleSwitchFacing}
            title="Switch Front / Back Camera"
            aria-label="Switch Front / Back Camera"
            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-100"
          >
            <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">{facingMode === "environment" ? "Back Cam" : "Front Cam"}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleCamera}
            title={isRunning ? "Stop Camera" : "Start Camera"}
            aria-label={isRunning ? "Stop Camera" : "Start Camera"}
            className={`uiverse-pill-btn uiverse-pill-sm text-white ${
              isRunning
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-teal-600 hover:bg-teal-700"
            }`}
          >
            <span className="uiverse-pill-icon">
              {isRunning ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
            </span>
            <span className="uiverse-pill-label">{isRunning ? "Stop Camera" : "Start Camera"}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-[11px] text-rose-700 font-medium">
          {errorMsg}
        </div>
      )}

      <div
        id={containerId}
        className={`w-full overflow-hidden rounded-xl bg-slate-950/90 ${
          isRunning ? "min-h-[240px]" : "h-0"
        }`}
      />

      {!isRunning && !errorMsg && (
        <p className="text-[11px] text-slate-500">
          Click <strong>Start Camera</strong> to scan Student or Staff ID Card QR codes directly using your device camera.
        </p>
      )}

      {lastScanned && (
        <p className="text-[10.5px] font-mono text-teal-700 dark:text-teal-300">
          Last Camera QR: {lastScanned}
        </p>
      )}
    </div>
  );
};
