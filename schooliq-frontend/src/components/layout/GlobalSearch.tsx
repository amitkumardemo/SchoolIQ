"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, Sparkles, ChevronRight, X } from "lucide-react";
import { resolveLucideIcon } from "@/lib/iconMap";
import { NAVIGATION_GROUPS } from "@/data/navigation";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { isGroupAllowedForTenant } from "@/lib/rbac";
import { cn } from "@/lib/utils";

export interface GlobalSearchProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GlobalSearch: React.FC<GlobalSearchProps> = ({ isOpen, onClose }) => {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  // Flatten authorized navigation items with group context
  const allNavItems = useMemo(() => {
    const session = getActiveAuthSession();
    const role = session?.user?.role;
    const enabledModules = session?.tenant?.enabledModules || [];
    const customAllowedModules = session?.user?.assignedScope?.allowedModules || null;
    return NAVIGATION_GROUPS.filter(
      (group) =>
        group.id !== "master-admin" &&
        isGroupAllowedForTenant(role, enabledModules, group.id, customAllowedModules)
    ).flatMap((group) =>
      group.items.map((item) => ({
        ...item,
        groupTitle: group.title,
      }))
    );
  }, []);

  // Filter items matching query
  const filteredItems = useMemo(() => {
    if (!query.trim()) {
      return allNavItems.slice(0, 8); // Top quick links
    }
    const q = query.toLowerCase();
    return allNavItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.groupTitle.toLowerCase().includes(q) ||
        item.href.toLowerCase().includes(q)
    );
  }, [allNavItems, query]);

  useEffect(() => {
    if (isOpen) {
      const timer = setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  const handleClose = () => {
    setQuery("");
    setSelectedIndex(0);
    onClose();
  };

  // Keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredItems.length - 1));
    } else if (e.key === "Enter" && filteredItems[selectedIndex]) {
      e.preventDefault();
      handleSelect(filteredItems[selectedIndex].href);
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleClose();
    }
  };

  const handleSelect = (href: string) => {
    handleClose();
    router.push(href);
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 p-4"
    >
      {/* Backdrop */}
      <div
        onClick={handleClose}
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-150"
      />

      {/* Dialog box */}
      <div
        onKeyDown={handleKeyDown}
        className="relative z-10 w-full max-w-2xl overflow-hidden rounded-3xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-100 dark:border-slate-800 flex flex-col animate-in fade-in zoom-in-95 duration-150"
      >
        {/* Search Input Box */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/60">
          <Search className="h-5 w-5 text-[#2563EB] dark:text-sky-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search all modules, students, fees, or settings..."
            className="w-full bg-transparent text-sm font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden"
          />
          {query ? (
            <button
              onClick={() => setQuery("")}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-1 rounded-md bg-white dark:bg-slate-800 px-2 py-0.5 text-[11px] font-mono text-slate-400 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div className="max-h-96 overflow-y-auto p-2 divide-y divide-slate-50 dark:divide-slate-800/60">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400">
              No matching modules or pages found for &quot;{query}&quot;
            </div>
          ) : (
            <div>
              <div className="px-3 py-2 text-[10.5px] font-bold text-slate-400 uppercase tracking-wider">
                {query ? "Search Results" : "Quick Navigation"}
              </div>
              {filteredItems.map((item, idx) => {
                const IconComponent = resolveLucideIcon(item.iconName, ChevronRight);
                const isSelected = idx === selectedIndex;

                return (
                  <div
                    key={`${item.href}-${idx}`}
                    onClick={() => handleSelect(item.href)}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={cn(
                      "flex items-center justify-between px-3.5 py-2.5 rounded-xl cursor-pointer transition-colors duration-100",
                      isSelected
                        ? "bg-[#081B4B] dark:bg-blue-600 text-white"
                        : "text-slate-700 dark:text-slate-200 hover:bg-slate-100/80 dark:hover:bg-slate-800"
                    )}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-lg",
                          isSelected
                            ? "bg-white/10 text-[#00BFA6] dark:text-white"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                        )}
                      >
                        <IconComponent className="h-4 w-4" />
                      </div>
                      <div className="truncate">
                        <span className="text-xs font-semibold">{item.label}</span>
                        <span
                          className={cn(
                            "ml-2 text-[10.5px]",
                            isSelected ? "text-slate-300 dark:text-blue-100" : "text-slate-400"
                          )}
                        >
                          in {item.groupTitle}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {item.badge && (
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[9.5px] font-bold",
                            item.badge.includes("AI")
                              ? "bg-gradient-to-r from-teal-400 to-blue-500 text-slate-950"
                              : isSelected
                              ? "bg-white/20 text-white"
                              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                          )}
                        >
                          {item.badge}
                        </span>
                      )}
                      <ChevronRight
                        className={cn(
                          "h-4 w-4",
                          isSelected ? "text-slate-300" : "text-slate-400"
                        )}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer info */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/70 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">↑</kbd>{" "}
              <kbd className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">↓</kbd> to navigate
            </span>
            <span>
              <kbd className="font-mono bg-white dark:bg-slate-900 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">↵</kbd> to select
            </span>
          </div>
          <span className="flex items-center gap-1 font-semibold text-[#00BFA6]">
            <Sparkles className="h-3 w-3" /> SchoolIQ
          </span>
        </div>
      </div>
    </div>
  );
};
