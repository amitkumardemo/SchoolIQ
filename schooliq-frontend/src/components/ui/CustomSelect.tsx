"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface CustomSelectOption {
  value: string;
  label: string;
  description?: string;
  badge?: string | number;
  disabled?: boolean;
}

export interface CustomSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  emptyText?: string;
  icon?: React.ReactNode;
  searchable?: boolean;
  searchPlaceholder?: string;
  disabled?: boolean;
  className?: string;
  triggerClassName?: string;
  size?: "sm" | "md";
}

/**
 * Designed custom dropdown listbox replacing plain native browser <select>.
 * Supports keyboard Escape, click-outside dismissal, optional quick search,
 * option badges, and SchoolIQ's elevated card popover style.
 */
export const CustomSelect: React.FC<CustomSelectProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = "Select option...",
  emptyText = "No options available",
  icon,
  searchable,
  searchPlaceholder = "Search...",
  disabled = false,
  className,
  triggerClassName,
  size = "sm",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const showSearch = searchable ?? options.length >= 7;

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.description && opt.description.toLowerCase().includes(q))
    );
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setQuery("");
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setQuery("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && showSearch) {
      const t = setTimeout(() => searchInputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [isOpen, showSearch]);

  const handleSelect = (opt: CustomSelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
    setQuery("");
  };

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
      {label && (
        <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
          {label}
        </label>
      )}

      <button
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={cn(
          "group w-full flex items-center justify-between gap-2 rounded-xl border bg-white dark:bg-[#111A2E] text-left transition-all duration-150 cursor-pointer",
          size === "sm" ? "h-9 px-3 text-xs" : "h-10 px-3.5 text-sm",
          isOpen
            ? "border-blue-500 ring-2 ring-blue-500/15 shadow-xs"
            : "border-slate-200/90 dark:border-slate-700 hover:border-blue-300 dark:hover:border-blue-500/60 shadow-2xs",
          disabled && "cursor-not-allowed bg-slate-100/70 dark:bg-slate-800/60 text-slate-400 hover:border-slate-200 dark:hover:border-slate-700",
          triggerClassName
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {icon && (
            <span className="shrink-0 text-slate-400 group-hover:text-blue-500 transition-colors">
              {icon}
            </span>
          )}
          <span
            className={cn(
              "truncate font-semibold",
              selectedOption ? "text-slate-800 dark:text-slate-100" : "text-slate-400 font-normal"
            )}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedOption?.badge !== undefined && (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300 border border-blue-100 dark:border-blue-900 text-[10px] font-bold">
              {selectedOption.badge}
            </span>
          )}
          <ChevronDown
            className={cn(
              "w-3.5 h-3.5 text-slate-400 transition-transform duration-200",
              isOpen && "rotate-180 text-blue-600 dark:text-sky-400"
            )}
          />
        </div>
      </button>

      {isOpen && (
        <div
          role="listbox"
          className="absolute left-0 right-0 z-50 mt-1.5 rounded-2xl bg-white dark:bg-[#111A2E] p-1.5 shadow-xl border border-slate-200/80 dark:border-slate-700 ring-1 ring-slate-900/5 dark:ring-black/30 animate-in fade-in zoom-in-95 duration-150"
        >
          {showSearch && (
            <div className="relative px-1 pt-0.5 pb-1.5 mb-1 border-b border-slate-100 dark:border-slate-800">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full h-7 pl-7 pr-2.5 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-blue-400 focus:bg-white dark:focus:bg-slate-900"
              />
            </div>
          )}

          <div className="max-h-60 overflow-y-auto space-y-0.5 light-scrollbar">
            {filteredOptions.length === 0 ? (
              <div className="px-3 py-4 text-center text-xs text-slate-400">
                {emptyText}
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = opt.value === value;
                return (
                  <button
                    key={opt.value || "__empty__"}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    onClick={() => handleSelect(opt)}
                    className={cn(
                      "w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors cursor-pointer",
                      isSelected
                        ? "bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-sky-300 font-semibold"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium",
                      opt.disabled && "opacity-45 cursor-not-allowed hover:bg-transparent"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "w-4 h-4 rounded-md flex items-center justify-center shrink-0 transition-colors",
                          isSelected
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-transparent"
                        )}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.description && (
                          <div className="text-[10px] text-slate-400 truncate">
                            {opt.description}
                          </div>
                        )}
                      </div>
                    </div>

                    {opt.badge !== undefined && (
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0",
                          isSelected
                            ? "bg-blue-100 dark:bg-blue-900/70 text-blue-700 dark:text-sky-300"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                        )}
                      >
                        {opt.badge}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
