"use client";

import React, { useState, useRef, useEffect, createContext, useContext } from "react";
import { cn } from "@/lib/utils";

interface DropdownMenuContextValue {
  isOpen: boolean;
  setIsOpen: React.Dispatch<React.SetStateAction<boolean>>;
  closeMenu: () => void;
}

const DropdownMenuContext = createContext<DropdownMenuContextValue | undefined>(undefined);

export interface DropdownMenuProps {
  children: React.ReactNode;
  className?: string;
}

export const DropdownMenu: React.FC<DropdownMenuProps> = ({ children, className }) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEscape);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [isOpen]);

  return (
    <DropdownMenuContext.Provider
      value={{
        isOpen,
        setIsOpen,
        closeMenu: () => setIsOpen(false),
      }}
    >
      <div ref={containerRef} className={cn("relative inline-block text-left", className)}>
        {children}
      </div>
    </DropdownMenuContext.Provider>
  );
};

export interface DropdownMenuTriggerProps {
  children: React.ReactNode;
  asChild?: boolean;
}

export const DropdownMenuTrigger: React.FC<DropdownMenuTriggerProps> = ({ children }) => {
  const context = useContext(DropdownMenuContext);
  if (!context) throw new Error("DropdownMenuTrigger must be within DropdownMenu");

  return (
    <div
      onClick={() => context.setIsOpen((prev) => !prev)}
      className="cursor-pointer inline-flex"
      aria-haspopup="true"
      aria-expanded={context.isOpen}
    >
      {children}
    </div>
  );
};

export interface DropdownMenuContentProps {
  align?: "left" | "right";
  width?: string;
  children: React.ReactNode;
  className?: string;
}

export const DropdownMenuContent: React.FC<DropdownMenuContentProps> = ({
  align = "right",
  width = "w-56",
  children,
  className,
}) => {
  const context = useContext(DropdownMenuContext);
  if (!context) throw new Error("DropdownMenuContent must be within DropdownMenu");

  if (!context.isOpen) return null;

  return (
    <div
      role="menu"
      className={cn(
        "absolute z-50 mt-2 rounded-2xl bg-white dark:bg-slate-900 p-1.5 shadow-xl border border-slate-100 dark:border-slate-800 animate-in fade-in zoom-in-95 duration-150 focus:outline-hidden",
        align === "right" ? "right-0" : "left-0",
        width,
        className
      )}
    >
      {children}
    </div>
  );
};

export interface DropdownMenuItemProps {
  onClick?: () => void;
  disabled?: boolean;
  destructive?: boolean;
  icon?: React.ReactNode;
  shortcut?: string;
  children: React.ReactNode;
  className?: string;
}

export const DropdownMenuItem: React.FC<DropdownMenuItemProps> = ({
  onClick,
  disabled = false,
  destructive = false,
  icon,
  shortcut,
  children,
  className,
}) => {
  const context = useContext(DropdownMenuContext);

  const handleClick = () => {
    if (disabled) return;
    if (onClick) onClick();
    context?.closeMenu();
  };

  return (
    <button
      role="menuitem"
      type="button"
      disabled={disabled}
      onClick={handleClick}
      className={cn(
        "flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:pointer-events-none select-none",
        destructive
          ? "text-rose-600 hover:bg-rose-50"
          : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
        className
      )}
    >
      <div className="flex items-center gap-2.5 truncate">
        {icon && <span className="h-4 w-4 shrink-0 text-slate-400">{icon}</span>}
        <span className="truncate">{children}</span>
      </div>
      {shortcut && (
        <span className="text-[10px] font-mono text-slate-400 pl-2">{shortcut}</span>
      )}
    </button>
  );
};

export const DropdownMenuSeparator: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn("my-1 h-px bg-slate-100", className)} role="separator" />
);

export const DropdownMenuLabel: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className,
}) => (
  <div
    className={cn(
      "px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider",
      className
    )}
  >
    {children}
  </div>
);

