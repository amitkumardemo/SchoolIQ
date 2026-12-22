"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { Camera, CameraOff, RefreshCw } from "lucide-react";

interface CameraQrScannerProps {
  onScan: (decodedText: string) => void;
  cooldownMs?: number;
  label?: string;
}

export const CameraQrScanner: React.FC<CameraQrScannerProps> = ({
  onScan,
  cooldownMs = 15000,
  label = "Camera QR Scanner",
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
        { fps: 10, qrbox: { width: 220, height: 220 } },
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
    return () => {
      void stopScanner();
    };
  }, []);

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
            className="cursor-pointer inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100"
          >
            <RefreshCw className="h-3 w-3" />
            <span>{facingMode === "environment" ? "Back Cam" : "Front Cam"}</span>
          </button>
          <button
            type="button"
            onClick={handleToggleCamera}
            className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-[11px] font-bold text-white ${
              isRunning
                ? "bg-rose-600 hover:bg-rose-700"
                : "bg-teal-600 hover:bg-teal-700"
            }`}
          >
            {isRunning ? (
              <>
                <CameraOff className="h-3.5 w-3.5" />
                <span>Stop Camera</span>
              </>
            ) : (
              <>
                <Camera className="h-3.5 w-3.5" />
                <span>Start Camera</span>
              </>
            )}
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
