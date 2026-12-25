"use client";

import React, { createContext, useContext, useState, useCallback, useMemo } from "react";
import { CheckCircle2, AlertTriangle, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { announceAction } from "@/lib/voiceFeedback";
import { launchFireworks } from "@/lib/celebrationFireworks";

export type ToastVariant = "default" | "success" | "warning" | "danger" | "info";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: ToastVariant;
  duration?: number;
  speak?: boolean;
}

interface ToastContextValue {
  toasts: ToastItem[];
  toast: (props: Omit<ToastItem, "id">) => void;
  removeToast: (id: string) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

const EMPTY_TOASTS: ToastItem[] = [];

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    ({ title, description, variant = "default", duration = 4000, speak }: Omit<ToastItem, "id">) => {
      const id = Math.random().toString(36).substring(2, 9);
      const newToast: ToastItem = { id, title, description, variant, duration, speak };

      announceAction(variant, title, speak);
      if (variant === "success") {
        launchFireworks(2200);
      }
      setToasts((prev) => [...prev, newToast]);

      if (duration > 0) {
        setTimeout(() => {
          removeToast(id);
        }, duration);
      }
    },
    [removeToast]
  );

  const success = useCallback(
    (title: string, description?: string) => addToast({ title, description, variant: "success" }),
    [addToast]
  );

  const error = useCallback(
    (title: string, description?: string) => addToast({ title, description, variant: "danger" }),
    [addToast]
  );

  const warning = useCallback(
    (title: string, description?: string) => addToast({ title, description, variant: "warning" }),
    [addToast]
  );

  const info = useCallback(
    (title: string, description?: string) => addToast({ title, description, variant: "info" }),
    [addToast]
  );

  const contextValue = useMemo<ToastContextValue>(
    () => ({
      toasts: EMPTY_TOASTS,
      toast: addToast,
      removeToast,
      success,
      error,
      warning,
      info,
    }),
    [addToast, removeToast, success, error, warning, info]
  );

  return (
    <ToastContext.Provider value={contextValue}>
      {children}
      {/* Toast container */}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
      >
        {toasts.map((t) => (
          <ToastCard key={t.id} toast={t} onClose={() => removeToast(t.id)} />
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
};

const ToastCard: React.FC<{ toast: ToastItem; onClose: () => void }> = ({
  toast,
  onClose,
}) => {
  const variantIcons = {
    default: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
    info: Info,
  };

  const variantStyles = {
    default: "border-slate-200 bg-white text-slate-900",
    success: "border-emerald-200 bg-emerald-50/95 text-emerald-900",
    warning: "border-amber-200 bg-amber-50/95 text-amber-900",
    danger: "border-rose-200 bg-rose-50/95 text-rose-900",
    info: "border-blue-200 bg-blue-50/95 text-blue-900",
  };

  const iconStyles = {
    default: "text-slate-600",
    success: "text-emerald-600",
    warning: "text-amber-600",
    danger: "text-rose-600",
    info: "text-blue-600",
  };

  const Icon = variantIcons[toast.variant || "default"];

  return (
    <div
      role="alert"
      className={cn(
        "pointer-events-auto flex items-start gap-3 rounded-2xl border p-4 shadow-xl backdrop-blur-xs transition-all duration-200 animate-in slide-in-from-bottom-5 fade-in",
        variantStyles[toast.variant || "default"]
      )}
    >
      <Icon className={cn("h-5 w-5 shrink-0 mt-0.5", iconStyles[toast.variant || "default"])} />
      <div className="flex-1 min-w-0">
        <h4 className="text-xs font-bold leading-tight">{toast.title}</h4>
        {toast.description && (
          <p className="mt-1 text-[11px] opacity-80 leading-normal">
            {toast.description}
          </p>
        )}
      </div>
      <button
        onClick={onClose}
        aria-label="Dismiss toast"
        className="text-slate-400 hover:text-slate-700 transition-colors cursor-pointer"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

