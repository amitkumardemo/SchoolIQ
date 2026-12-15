"use client";

import React, { forwardRef } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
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
  tooltip?: string;
  tooltipAlign?: "center" | "right" | "left";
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
      tooltip,
      tooltipAlign = "right",
      children,
      disabled,
      title,
      ...props
    },
    ref
  ) => {
    const effectiveLeftIcon = leftIcon || icon;
    const resolvedTooltip =
      tooltip ||
      (typeof props["aria-label"] === "string" ? props["aria-label"] : undefined) ||
      title ||
      (typeof children === "string" ? children.trim() : undefined);
    const variantStyles = {
      primary:
        "bg-[#2563EB] text-white hover:bg-[#1D4ED8] active:bg-[#1E40AF] shadow-xs focus-visible:ring-blue-500",
      secondary:
        "bg-[#081B4B] text-white hover:bg-[#061438] active:bg-[#040E26] shadow-xs focus-visible:ring-slate-900",
      teal: "bg-[#00BFA6] text-white hover:bg-[#00A892] active:bg-[#00917E] shadow-xs focus-visible:ring-teal-500",
      outline:
        "border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white focus-visible:ring-blue-500 shadow-2xs",
      ghost:
        "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white active:bg-slate-200 dark:active:bg-slate-700 focus-visible:ring-slate-400",
      danger:
        "bg-rose-600 text-white hover:bg-rose-700 active:bg-rose-800 shadow-xs focus-visible:ring-rose-500",
      link: "text-[#2563EB] hover:underline p-0 h-auto font-medium focus-visible:ring-blue-500",
    };

    const sizeStyles = iconOnly
      ? {
          xs: "h-7 w-7 p-0 text-[11px] rounded-lg",
          sm: "h-9 w-9 p-0 text-xs rounded-xl",
          md: "h-10 w-10 p-0 text-xs rounded-xl",
          lg: "h-11 w-11 p-0 text-sm rounded-xl",
        }
      : {
          xs: "h-7 px-2.5 text-[11px] rounded-lg gap-1.5",
          sm: "h-8.5 px-3 text-xs rounded-xl gap-2",
          md: "h-10 px-4 text-xs font-semibold rounded-xl gap-2",
          lg: "h-11.5 px-5 text-sm font-semibold rounded-xl gap-2.5",
        };

    const combinedClassName = cn(
      "group/btn relative inline-flex items-center justify-center font-medium transition-all duration-150 select-none cursor-pointer",
      "focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-offset-2",
      "disabled:opacity-50 disabled:pointer-events-none disabled:cursor-not-allowed",
      variantStyles[variant],
      variant !== "link" && sizeStyles[size],
      className
    );

    const tooltipNode = resolvedTooltip ? (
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

    const content = (
      <>
        {isLoading ? (
          <Loader2 className="h-4 w-4 animate-spin shrink-0" />
        ) : (
          effectiveLeftIcon && <span className="shrink-0">{effectiveLeftIcon}</span>
        )}
        {(!iconOnly || !effectiveLeftIcon) && children && (
          <span className="inline-flex items-center justify-center gap-1.5">
            {children}
          </span>
        )}
        {!iconOnly && !isLoading && rightIcon && (
          <span className="shrink-0">{rightIcon}</span>
        )}
        {iconOnly && tooltipNode}
      </>
    );

    // If an href is supplied, render as a Next.js Link instead of a nested button to prevent hydration mismatch
    if (href) {
      return (
        <Link
          href={href}
          className={combinedClassName}
          title={iconOnly ? undefined : title}
          aria-label={props["aria-label"] ?? (iconOnly ? resolvedTooltip : undefined)}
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
        title={iconOnly ? undefined : title}
        aria-label={props["aria-label"] ?? (iconOnly ? resolvedTooltip : undefined)}
        suppressHydrationWarning
        {...props}
      >
        {content}
      </button>
    );
  }
);

Button.displayName = "Button";
