"use client";

import React, { forwardRef } from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  prefixIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = "text",
      label,
      helperText,
      errorMessage,
      error,
      leftIcon,
      prefixIcon,
      rightIcon,
      id,
      containerClassName,
      disabled,
      ...props
    },
    ref
  ) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
    const effectiveError = errorMessage || error;
    const hasError = Boolean(effectiveError);
    const effectiveLeftIcon = leftIcon || prefixIcon;

    return (
      <div className={cn("w-full space-y-1.5", containerClassName)}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
        )}

        <div className="relative flex items-center">
          {effectiveLeftIcon && (
            <div className="pointer-events-none absolute left-3 flex items-center text-slate-400">
              {effectiveLeftIcon}
            </div>
          )}

          <input
            ref={ref}
            id={inputId}
            type={type}
            disabled={disabled}
            aria-invalid={hasError ? "true" : undefined}
            aria-describedby={
              hasError
                ? `${inputId}-error`
                : helperText
                ? `${inputId}-helper`
                : undefined
            }
            className={cn(
              "w-full rounded-xl border bg-white dark:bg-slate-900 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 transition-all duration-150",
              "placeholder:text-slate-400 dark:placeholder:text-slate-500",
              "focus:outline-hidden focus:ring-2 focus:ring-offset-1",
              "disabled:cursor-not-allowed disabled:bg-slate-100/70 dark:disabled:bg-slate-800/60 disabled:text-slate-400",
              effectiveLeftIcon && "pl-9",
              rightIcon && "pr-9",
              hasError
                ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/20"
                : "border-slate-200/90 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 focus:border-[#2563EB] focus:ring-blue-500/20",
              className
            )}
            {...props}
          />

          {rightIcon && (
            <div className="pointer-events-none absolute right-3 flex items-center text-slate-400">
              {rightIcon}
            </div>
          )}
        </div>

        {hasError ? (
          <p
            id={`${inputId}-error`}
            role="alert"
            className="text-[11px] font-medium text-rose-500"
          >
            {effectiveError}
          </p>
        ) : helperText ? (
          <p id={`${inputId}-helper`} className="text-[11px] text-slate-400">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";
