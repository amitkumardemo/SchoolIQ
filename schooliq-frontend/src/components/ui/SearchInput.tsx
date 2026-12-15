"use client";

import React, { forwardRef } from "react";
import { Search, X, Command } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SearchInputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  onClear?: () => void;
  showKbdShortcut?: boolean;
}

export const SearchInput = forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      className,
      value,
      onChange,
      onClear,
      placeholder = "Search...",
      showKbdShortcut = false,
      ...props
    },
    ref
  ) => {
    const hasValue = Boolean(value);

    return (
      <div className={cn("relative flex items-center w-full", className)}>
        <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400" />
        <input
          ref={ref}
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className={cn(
            "w-full rounded-xl border border-slate-200/90 dark:border-[#253456] bg-[#F0F4FA] dark:bg-[#111B30] py-2 pl-9 pr-9 text-xs text-slate-900 dark:text-slate-100 transition-all",
            "placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-[#182542] focus:border-blue-500 focus:outline-hidden focus:ring-2 focus:ring-blue-500/15"
          )}
          {...props}
        />
        {hasValue ? (
          <button
            type="button"
            onClick={onClear}
            className="absolute right-3 flex h-4 w-4 items-center justify-center rounded-full text-slate-400 hover:text-slate-600"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        ) : showKbdShortcut ? (
          <kbd className="pointer-events-none absolute right-3 inline-flex items-center gap-0.5 rounded border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#182542] px-1.5 py-0.5 text-[10px] font-mono text-slate-400 dark:text-slate-400 shadow-2xs">
            <Command className="h-2.5 w-2.5" /> K
          </kbd>
        ) : null}
      </div>
    );
  }
);

SearchInput.displayName = "SearchInput";

