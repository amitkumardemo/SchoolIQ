"use client";

import React, { createContext, useContext } from "react";
import { cn } from "@/lib/utils";

type TabsVariant = "pills" | "underline" | "enclosed";

interface TabsContextValue {
  activeTab: string;
  setActiveTab: (tabId: string) => void;
  variant: TabsVariant;
}

const TabsContext = createContext<TabsContextValue | undefined>(undefined);

export interface TabsProps {
  value: string;
  onValueChange: (value: string) => void;
  variant?: TabsVariant;
  children: React.ReactNode;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({
  value,
  onValueChange,
  variant = "pills",
  children,
  className,
}) => {
  return (
    <TabsContext.Provider
      value={{
        activeTab: value,
        setActiveTab: onValueChange,
        variant,
      }}
    >
      <div className={cn("w-full space-y-4", className)}>{children}</div>
    </TabsContext.Provider>
  );
};

export interface TabsListProps {
  children: React.ReactNode;
  className?: string;
}

export const TabsList: React.FC<TabsListProps> = ({ children, className }) => {
  const context = useContext(TabsContext);
  const variant = context?.variant || "pills";

  return (
    <div
      role="tablist"
      className={cn(
        "flex items-center gap-1.5",
        variant === "pills" && "p-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200/50 dark:border-slate-700/60 w-fit",
        variant === "underline" && "border-b border-slate-200 dark:border-slate-800 gap-6 w-full",
        variant === "enclosed" && "p-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xs w-fit",
        className
      )}
    >
      {children}
    </div>
  );
};

export interface TabsTriggerProps {
  value: string;
  disabled?: boolean;
  children: React.ReactNode;
  icon?: React.ReactNode;
  badge?: string | number;
  className?: string;
}

export const TabsTrigger: React.FC<TabsTriggerProps> = ({
  value,
  disabled = false,
  children,
  icon,
  badge,
  className,
}) => {
  const context = useContext(TabsContext);
  if (!context) throw new Error("TabsTrigger must be used within Tabs");

  const isActive = context.activeTab === value;
  const variant = context.variant;

  return (
    <button
      role="tab"
      type="button"
      aria-selected={isActive}
      disabled={disabled}
      onClick={() => context.setActiveTab(value)}
      className={cn(
        "inline-flex items-center gap-2 text-xs font-semibold transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:pointer-events-none select-none",
        variant === "pills" && [
          "px-3.5 py-1.5 rounded-lg",
          isActive
            ? "bg-[#081B4B] dark:bg-blue-600 text-white shadow-xs"
            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-white/60 dark:hover:bg-slate-700/60",
        ],
        variant === "underline" && [
          "pb-2.5 pt-1 px-1 border-b-2 -mb-[2px]",
          isActive
            ? "border-[#2563EB] dark:border-sky-400 text-[#2563EB] dark:text-sky-400 font-bold"
            : "border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700",
        ],
        variant === "enclosed" && [
          "px-3 py-1.5 rounded-lg",
          isActive
            ? "bg-[#00BFA6]/10 text-[#00BFA6] font-bold"
            : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100",
        ],
        className
      )}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
      {badge !== undefined && (
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[10px] font-bold",
            isActive
              ? variant === "pills"
                ? "bg-white/20 text-white"
                : "bg-blue-100 text-[#2563EB]"
              : "bg-slate-200 text-slate-600"
          )}
        >
          {badge}
        </span>
      )}
    </button>
  );
};

export interface TabsContentProps {
  value: string;
  children: React.ReactNode;
  className?: string;
}

export const TabsContent: React.FC<TabsContentProps> = ({
  value,
  children,
  className,
}) => {
  const context = useContext(TabsContext);
  if (!context) throw new Error("TabsContent must be used within Tabs");

  if (context.activeTab !== value) return null;

  return (
    <div
      role="tabpanel"
      className={cn("animate-in fade-in-50 duration-150 focus:outline-hidden", className)}
    >
      {children}
    </div>
  );
};

