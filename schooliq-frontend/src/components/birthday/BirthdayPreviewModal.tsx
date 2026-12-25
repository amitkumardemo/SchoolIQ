/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import { Download, Loader2, RefreshCw, Send, X } from "lucide-react";
import { useToast } from "@/components/ui/Toast";

interface BirthdayPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipientType: "STUDENT" | "STAFF";
  recipientId: string;
  recipientName: string;
  templateId?: string | null;
  customMessage?: string;
  onWishSent?: () => void;
}

export const BirthdayPreviewModal: React.FC<BirthdayPreviewModalProps> = ({
  isOpen,
  onClose,
  recipientType,
  recipientId,
  recipientName,
  templateId,
  customMessage,
  onWishSent,
}) => {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [pngBase64, setPngBase64] = useState<string | null>(null);
  const [templateName, setTemplateName] = useState<string>("");

  const fetchPreview = async () => {
    if (!recipientId) return;
    setLoading(true);
    try {
      const res = await fetch("/api/school/birthday/cards/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType,
          recipientId,
          templateId: templateId || undefined,
          customMessage: customMessage || undefined,
          format: "PNG",
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.pngBase64) {
        setPngBase64(json.pngBase64);
        setTemplateName(json.templateName || "");
      } else {
        toast.error(json?.message || json?.error || "Card preview generate nahi ho paya.");
      }
    } catch {
      toast.error("Preview load karne me network error aaya.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const raf = requestAnimationFrame(() => {
      void fetchPreview();
    });
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, recipientType, recipientId, templateId]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const res = await fetch("/api/school/birthday/cards/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType,
          recipientId,
          templateId: templateId || undefined,
          customMessage: customMessage || undefined,
        }),
      });
      if (!res.ok) {
        toast.error("Card download failed.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${recipientName.replace(/[^a-zA-Z0-9_-]+/g, "_")}_BirthdayCard.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Birthday card PNG downloaded!");
    } finally {
      setDownloading(false);
    }
  };

  const handleSendManual = async () => {
    setSending(true);
    try {
      const res = await fetch("/api/school/birthday/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType,
          recipientId,
          templateId: templateId || undefined,
          customMessage: customMessage || undefined,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(json.message || "Birthday wish sent!");
        onWishSent?.();
        onClose();
      } else {
        toast.error(json?.message || json?.error || "Birthday wish delivery failed.");
        onWishSent?.();
      }
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl rounded-2xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-[#253456] bg-linear-to-r from-[#0A2558] to-[#1D4ED8] text-white">
          <div>
            <h3 className="text-sm font-extrabold">
              Live Birthday Card Preview — {recipientName}
            </h3>
            {templateName && (
              <p className="text-[11px] text-blue-100 font-medium">
                Theme: {templateName}
              </p>
            )}
          </div>
          <button
            type="button"
            title="Close Preview"
            aria-label="Close Preview"
            onClick={onClose}
            className="uiverse-pill-btn uiverse-pill-sm bg-white/15 hover:bg-white/25 text-white text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <X className="h-4 w-4" />
            </span>
            <span className="uiverse-pill-label">Close</span>
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 sm:p-5 bg-slate-50 dark:bg-[#0B1222] flex items-center justify-center min-h-[320px]">
          {loading ? (
            <div className="flex flex-col items-center gap-2 text-xs font-bold text-slate-500">
              <Loader2 className="h-7 w-7 animate-spin text-blue-600" />
              Generating live PNG birthday card...
            </div>
          ) : pngBase64 ? (
            <img
              src={pngBase64}
              alt={`${recipientName} Birthday Card`}
              className="max-h-[58vh] w-auto rounded-2xl shadow-lg border border-slate-200 dark:border-[#253456]"
            />
          ) : (
            <p className="text-xs font-semibold text-slate-400">Preview unavailable</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0F172A]">
          <button
            type="button"
            title="Regenerate Preview"
            aria-label="Regenerate Preview"
            onClick={() => void fetchPreview()}
            disabled={loading}
            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#131F38] text-slate-700 dark:text-slate-200 text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </span>
            <span className="uiverse-pill-label">Regenerate</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              title="Download Card PNG"
              aria-label="Download Card PNG"
              onClick={() => void handleDownload()}
              disabled={downloading}
              className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="uiverse-pill-label">Download PNG</span>
            </button>

            <button
              type="button"
              title="Send Birthday Wish Now"
              aria-label="Send Birthday Wish Now"
              onClick={() => void handleSendManual()}
              disabled={sending}
              className="uiverse-pill-btn uiverse-pill-sm bg-linear-to-r from-[#2563EB] to-[#1D4ED8] text-white text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                {sending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="uiverse-pill-label">Send Wish Now</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
