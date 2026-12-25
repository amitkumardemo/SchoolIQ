"use client";

import React, { forwardRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  Download,
  Filter,
  Loader2,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  href?: string;
  variant?:
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "danger"
    | "teal"
    | "link";
  size?: "xs" | "sm" | "md" | "lg";
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  icon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  iconOnly?: boolean;
  keepExpanded?: boolean;
  tooltip?: string;
  tooltipAlign?: "center" | "right" | "left";
}

function extractTextLabel(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node).trim();
  }
  if (Array.isArray(node)) {
    return node.map(extractTextLabel).filter(Boolean).join(" ").trim();
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    const typeName =
      typeof node.type === "string" ? node.type : "";
    // Avoid collapsing complex multi-element card layout buttons (divs/grids) into circles
    if (typeName === "div") return "";
    return extractTextLabel(node.props?.children);
  }
  return "";
}

function isSimpleButtonLabel(node: React.ReactNode): boolean {
  if (node === null || node === undefined || typeof node === "boolean") return true;
  if (typeof node === "string" || typeof node === "number") return true;
  if (Array.isArray(node)) return node.every(isSimpleButtonLabel);
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    const t = typeof node.type === "string" ? node.type : "";
    if (t === "span" || t === "strong" || t === "b") {
      return isSimpleButtonLabel(node.props?.children);
    }
    return false;
  }
  return false;
}

function inferIconFromLabel(label: string): React.ReactNode {
  const lower = label.toLowerCase();
  if (/\b(delete|remove|trash|clear)\b/.test(lower)) return <Trash2 className="h-4 w-4" />;
  if (/\b(save|store)\b/.test(lower)) return <Save className="h-4 w-4" />;
  if (/\b(add|create|new|enroll|register)\b/.test(lower)) return <Plus className="h-4 w-4" />;
  if (/\b(edit|update|rename|modify|change)\b/.test(lower)) return <Pencil className="h-4 w-4" />;
  if (/\b(print)\b/.test(lower)) return <Printer className="h-4 w-4" />;
  if (/\b(download|export|csv|excel|pdf)\b/.test(lower)) return <Download className="h-4 w-4" />;
  if (/\b(upload|import|bulk)\b/.test(lower)) return <Upload className="h-4 w-4" />;
  if (/\b(reset|restore|retry|refresh|reload|sync)\b/.test(lower)) return <RotateCcw className="h-4 w-4" />;
  if (/\b(search|find|inspect|view|open)\b/.test(lower)) return <Search className="h-4 w-4" />;
  if (/\b(filter)\b/.test(lower)) return <Filter className="h-4 w-4" />;
  if (/\b(copy|duplicate)\b/.test(lower)) return <Copy className="h-4 w-4" />;
  if (/\b(send|dispatch|broadcast|notify|share)\b/.test(lower)) return <Send className="h-4 w-4" />;
  if (/\b(cancel|close|dismiss|reject|disable)\b/.test(lower)) return <X className="h-4 w-4" />;
  if (/\b(back|previous)\b/.test(lower)) return <ArrowLeft className="h-4 w-4" />;
  if (/\b(next|continue|proceed|promote|transfer|go)\b/.test(lower)) return <ArrowRight className="h-4 w-4" />;
  if (/\b(confirm|approve|verify|apply|submit|done|yes|enable|ok|mark)\b/.test(lower)) {
    return <Check className="h-4 w-4" />;
  }
  return <Sparkles className="h-4 w-4" />;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      href,
      variant = "primary",
      size = "md",
      isLoading = false,
      leftIcon,
      icon,
      rightIcon,
      iconOnly = false,
      keepExpanded = false,
      tooltip,
      tooltipAlign = "right",
      children,
      disabled,
      title,
      ...props
    },
    ref
  ) => {
    const labelText = extractTextLabel(children);
    const simpleLabel = isSimpleButtonLabel(children);
    const providedIcon = leftIcon || icon;

    const usePillMode =
      variant !== "link" &&
      !keepExpanded &&
      (iconOnly || (simpleLabel && Boolean(labelText || providedIcon || rightIcon)));

    const effectiveIcon =
      providedIcon ||
      rightIcon ||
      (usePillMode && labelText ? inferIconFromLabel(labelText) : null);

    const resolvedTooltip =
      tooltip ||
      (typeof props["aria-label"] === "string" ? props["aria-label"] : undefined) ||
      title ||
      labelText ||
      undefined;

    const variantStyles = {
      primary:
        "bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF] shadow-xs focus-visible:ring-blue-500",
      secondary:
        "bg-[#081B4B] text-white hover:bg-[#061438] active:bg-[#040E26] shadow-xs focus-visible:ring-slate-900",
      teal: "bg-[#00BFA6] text-white hover:bg-[#00A892] active:bg-[#00917E] shadow-xs focus-visible:ring-teal-500",
      outline:
        "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:ring-blue-500 shadow-2xs",
      ghost: usePillMode
        ? "bg-slate-100/90 dark:bg-slate-800/90 border border-slate-200/80 dark:border-slate-700/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200/80 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white focus-visible:ring-slate-400"
        : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white active:bg-slate-200 dark:active:bg-slate-700 focus-visible:ring-slate-400",
      danger:
        "bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 shadow-xs focus-visible:ring-rose-500",
      link: "text-[#2563EB] hover:underline p-0 h-auto font-medium focus-visible:ring-blue-500",
    };

    const pillSizeMap = {
      xs: "uiverse-pill-btn uiverse-pill-sm text-xs",
      sm: "uiverse-pill-btn uiverse-pill-sm text-xs",
      md: "uiverse-pill-btn text-xs",
      lg: "uiverse-pill-btn uiverse-pill-lg text-sm",
    };

    const standardSizeMap = {
      xs: "h-7 px-2.5 text-[11px] rounded-full gap-1.5",
      sm: "h-8.5 px-3.5 text-xs rounded-full gap-2",
      md: "h-10 px-4 text-xs font-semibold rounded-full gap-2",
      lg: "h-11.5 px-5 text-sm font-semibold rounded-full gap-2.5",
    };

    const combinedClassName = cn(
      "group/btn relative inline-flex items-center justify-center font-medium transition-all duration-300 ease-out select-none cursor-pointer",
      !usePillMode &&
        "shadow-[2px_2px_10px_rgba(0,0,0,0.12)] hover:shadow-[3px_4px_14px_rgba(15,23,42,0.2)] active:translate-x-[2px] active:translate-y-[2px]",
      "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2",
      "disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed",
      variantStyles[variant],
      variant !== "link" && (usePillMode ? pillSizeMap[size] : standardSizeMap[size]),
      className
    );

    const tooltipNode =
      resolvedTooltip && !usePillMode ? (
        <span
          role="tooltip"
          className={cn(
            "pointer-events-none absolute bottom-full mb-2 z-50 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[11px] font-semibold whitespace-nowrap shadow-lg border border-transparent dark:border-slate-700 opacity-0 translate-y-1 group-hover/btn:opacity-100 group-hover/btn:translate-y-0 group-focus-visible/btn:opacity-100 group-focus-visible/btn:translate-y-0 transition-all duration-150",
            tooltipAlign === "left"
              ? "left-0"
              : tooltipAlign === "center"
              ? "left-1/2 -translate-x-1/2"
              : "right-0"
          )}
        >
          {resolvedTooltip}
          <span
            className={cn(
              "absolute top-full -mt-1 w-2 h-2 bg-slate-900 dark:bg-slate-800 rotate-45",
              tooltipAlign === "left"
                ? "left-3"
                : tooltipAlign === "center"
                ? "left-1/2 -translate-x-1/2"
                : "right-3"
            )}
          />
        </span>
      ) : null;

    const pillLabelText = resolvedTooltip || labelText;

    const content = usePillMode ? (
      <>
        <span className="uiverse-pill-icon">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            effectiveIcon
          )}
        </span>
        {pillLabelText ? (
          <span className="uiverse-pill-label">{pillLabelText}</span>
        ) : null}
      </>
    ) : (
      <>
        {tooltipNode}
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
        ) : (
          providedIcon && (
            <span className="shrink-0 flex items-center transition-transform duration-300 group-hover/btn:scale-105">
              {providedIcon}
            </span>
          )
        )}
        {children && (
          <span className="inline-flex items-center justify-center gap-1.5">
            {children}
          </span>
        )}
        {!isLoading && rightIcon && (
          <span className="shrink-0 flex items-center transition-transform duration-300 group-hover/btn:translate-x-0.5">
            {rightIcon}
          </span>
        )}
      </>
    );

    if (href) {
      return (
        <Link
          href={href}
          className={combinedClassName}
          title={usePillMode ? resolvedTooltip : title}
          aria-label={props["aria-label"] ?? (usePillMode ? resolvedTooltip : undefined)}
          suppressHydrationWarning
        >
          {content}
        </Link>
      );
    }

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={combinedClassName}
        title={usePillMode ? resolvedTooltip : title}
        aria-label={props["aria-label"] ?? (usePillMode ? resolvedTooltip : undefined)}
        suppressHydrationWarning
        {...props}
      >
        {content}
      </button>
    );
  }
);

Button.displayName = "Button";
