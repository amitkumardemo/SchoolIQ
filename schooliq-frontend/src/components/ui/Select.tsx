"use client";

import React, {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  errorMessage?: string;
  error?: string;
  options?: SelectOption[];
  children?: React.ReactNode;
  containerClassName?: string;
}

const LAYOUT_CLASS_RE =
  /^(?:(?:sm|md|lg|xl|2xl):)?(?:w-|min-w-|max-w-|flex-|shrink|grow|basis-|self-|col-)/;

function splitLayoutClasses(className?: string): {
  layoutClasses: string;
  innerClasses: string;
} {
  if (!className) return { layoutClasses: "", innerClasses: "" };
  const layout: string[] = [];
  const inner: string[] = [];
  for (const token of className.split(/\s+/).filter(Boolean)) {
    if (LAYOUT_CLASS_RE.test(token)) {
      layout.push(token);
    } else {
      inner.push(token);
    }
  }
  return {
    layoutClasses: layout.join(" "),
    innerClasses: inner.join(" "),
  };
}

function extractText(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") {
    return "";
  }
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }
  if (Array.isArray(node)) {
    return node.map(extractText).join("");
  }
  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    return extractText(node.props.children);
  }
  return "";
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      className,
      label,
      helperText,
      errorMessage,
      error,
      options,
      children,
      id,
      name,
      value,
      defaultValue,
      onChange,
      containerClassName,
      disabled,
      required,
    },
    ref
  ) => {
    const selectId =
      id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);
    const effectiveError = errorMessage || error;
    const hasError = Boolean(effectiveError);

    const parsedOptions = useMemo<SelectOption[]>(() => {
      if (options && options.length > 0) return options;
      const result: SelectOption[] = [];
      React.Children.forEach(children, (child) => {
        if (!React.isValidElement(child)) return;
        const props = child.props as {
          value?: string | number;
          disabled?: boolean;
          children?: React.ReactNode;
        };
        const optLabel = extractText(props.children).trim();
        const optValue =
          props.value !== undefined ? String(props.value) : optLabel;
        result.push({
          value: optValue,
          label: optLabel || optValue,
          disabled: Boolean(props.disabled),
        });
      });
      return result;
    }, [options, children]);

    const isControlled = value !== undefined;
    const [uncontrolledValue, setUncontrolledValue] = useState<string>(
      defaultValue !== undefined ? String(defaultValue) : parsedOptions[0]?.value ?? ""
    );

    const currentValue = isControlled
      ? String(value ?? "")
      : uncontrolledValue;

    const selectedOption = useMemo(
      () =>
        parsedOptions.find((opt) => opt.value === currentValue) ||
        parsedOptions[0] ||
        null,
      [parsedOptions, currentValue]
    );

    const [isOpen, setIsOpen] = useState(false);
    const [query, setQuery] = useState("");
    const containerRef = useRef<HTMLDivElement>(null);
    const searchInputRef = useRef<HTMLInputElement>(null);

    const showSearch = parsedOptions.length >= 8;

    const filteredOptions = useMemo(() => {
      const q = query.trim().toLowerCase();
      if (!q) return parsedOptions;
      return parsedOptions.filter((opt) =>
        opt.label.toLowerCase().includes(q)
      );
    }, [parsedOptions, query]);

    useEffect(() => {
      if (!isOpen) return;

      const handleClickOutside = (e: MouseEvent) => {
        if (
          containerRef.current &&
          !containerRef.current.contains(e.target as Node)
        ) {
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

    const handleSelectOption = (opt: SelectOption) => {
      if (opt.disabled) return;
      if (!isControlled) {
        setUncontrolledValue(opt.value);
      }
      if (onChange) {
        const syntheticEvent = {
          target: { value: opt.value, name: name ?? "" },
          currentTarget: { value: opt.value, name: name ?? "" },
        } as unknown as React.ChangeEvent<HTMLSelectElement>;
        onChange(syntheticEvent);
      }
      setIsOpen(false);
      setQuery("");
    };

    const { layoutClasses, innerClasses } = splitLayoutClasses(className);

    return (
      <div
        ref={containerRef}
        className={cn(
          "relative w-full space-y-1.5",
          layoutClasses,
          containerClassName
        )}
      >
        {label && (
          <label
            htmlFor={selectId}
            className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
          >
            {label}
          </label>
        )}

        {/* Hidden native select for form compatibility / ref */}
        <select
          ref={ref}
          id={selectId}
          name={name}
          value={currentValue}
          disabled={disabled}
          required={required}
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            if (!isControlled) setUncontrolledValue(e.target.value);
            onChange?.(e);
          }}
          className="sr-only"
        >
          {parsedOptions.map((opt, idx) => (
            <option
              key={`${opt.value}-${idx}`}
              value={opt.value}
              disabled={opt.disabled}
            >
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          onClick={() => !disabled && setIsOpen((prev) => !prev)}
          className={cn(
            "group w-full h-9 flex items-center justify-between gap-2 rounded-xl border bg-white dark:bg-[#111B30] px-3 text-xs text-left transition-all duration-150 cursor-pointer",
            isOpen
              ? "border-blue-500 ring-2 ring-blue-500/15 shadow-xs"
              : hasError
              ? "border-rose-400 hover:border-rose-500"
              : "border-slate-200/90 dark:border-[#253456] hover:border-blue-300 dark:hover:border-blue-500/60 shadow-2xs",
            disabled &&
              "cursor-not-allowed bg-slate-100/70 dark:bg-slate-800/60 text-slate-400 hover:border-slate-200 dark:hover:border-[#253456]",
            innerClasses
          )}
        >
          <span
            className={cn(
              "truncate font-semibold",
              selectedOption
                ? "text-slate-800 dark:text-slate-100"
                : "text-slate-400 font-normal"
            )}
          >
            {selectedOption ? selectedOption.label : "Select..."}
          </span>

          <ChevronDown
            className={cn(
              "h-3.5 w-3.5 shrink-0 text-slate-400 transition-transform duration-200",
              isOpen && "rotate-180 text-blue-500"
            )}
          />
        </button>

        {isOpen && (
          <div
            role="listbox"
            className="absolute left-0 top-full mt-1.5 w-max min-w-full max-w-[300px] z-50 rounded-2xl border border-slate-200/90 dark:border-[#253456] bg-white dark:bg-[#111B30] shadow-xl dark:shadow-[0_20px_50px_rgba(0,0,0,0.6)] overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            {showSearch && (
              <div className="p-2 border-b border-slate-100 dark:border-[#253456] bg-slate-50/70 dark:bg-[#182542]/70">
                <div className="relative flex items-center">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search options..."
                    className="w-full h-8 pl-8 pr-2.5 text-xs bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 border border-slate-200 dark:border-[#253456] rounded-lg focus:outline-hidden focus:border-blue-500 focus:ring-1 focus:ring-blue-500/20"
                  />
                </div>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-4 text-center text-xs text-slate-400">
                  No options match
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === currentValue;
                  return (
                    <button
                      key={`${opt.value}-${opt.label}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onClick={() => handleSelectOption(opt)}
                      className={cn(
                        "w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs transition-colors cursor-pointer",
                        opt.disabled
                          ? "opacity-45 cursor-not-allowed text-slate-400"
                          : isSelected
                          ? "bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-sky-400 font-bold"
                          : "text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#182542] hover:text-slate-900 dark:hover:text-white"
                      )}
                    >
                      <span className="truncate">{opt.label}</span>
                      {isSelected && (
                        <Check className="w-3.5 h-3.5 text-[#2563EB] dark:text-sky-400 shrink-0" />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {hasError ? (
          <p
            id={`${selectId}-error`}
            role="alert"
            className="text-[11px] font-medium text-rose-500"
          >
            {effectiveError}
          </p>
        ) : helperText ? (
          <p id={`${selectId}-helper`} className="text-[11px] text-slate-400">
            {helperText}
          </p>
        ) : null}
      </div>
    );
  }
);

Select.displayName = "Select";
