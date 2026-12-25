"use client";

import React from "react";
import { Activity } from "lucide-react";
import { ICON_MAP } from "@/lib/iconMap";
import { cn } from "@/lib/utils";

export interface AnimatedWaveCardProps {
  title: string;
  value: string;
  trend: string;
  trendDirection?: "up" | "down" | "neutral";
  icon: string;
  accentColor: string;
  waveColors?: [string, string, string];
  subtitle?: string;
  className?: string;
}

export const AnimatedWaveCard: React.FC<AnimatedWaveCardProps> = ({
  title,
  value,
  trend,
  trendDirection = "up",
  icon,
  accentColor,
  className,
}) => {
  const isNegative = trendDirection === "down";

  // Palette config matching the reference screenshot
  const getCardTheme = (titleStr: string) => {
    switch (titleStr) {
      case "Total Students":
        return {
          iconBg: "bg-[#EFF6FF] dark:bg-blue-500/15",
          iconColor: "text-[#2563EB] dark:text-[#60A5FA]",
          gradientId: "grad-students",
          waveFill1: "rgba(147, 197, 253, 0.45)",
          waveFill2: "rgba(96, 165, 250, 0.25)",
        };
      case "Total Teachers":
      case "Total Faculty":
        return {
          iconBg: "bg-[#F0FDF9] dark:bg-teal-500/15",
          iconColor: "text-[#0D9488] dark:text-[#2DD4BF]",
          gradientId: "grad-teachers",
          waveFill1: "rgba(94, 234, 212, 0.45)",
          waveFill2: "rgba(45, 212, 191, 0.25)",
        };
      case "New Enquiries":
      case "Admission Enquiries":
        return {
          iconBg: "bg-[#EEF2FF] dark:bg-indigo-500/15",
          iconColor: "text-[#6366F1] dark:text-[#818CF8]",
          gradientId: "grad-enquiries",
          waveFill1: "rgba(196, 181, 253, 0.45)",
          waveFill2: "rgba(167, 139, 250, 0.25)",
        };
      case "Today's Attendance":
        return {
          iconBg: "bg-[#ECFDF5] dark:bg-emerald-500/15",
          iconColor: "text-[#059669] dark:text-[#34D399]",
          gradientId: "grad-attendance",
          waveFill1: "rgba(110, 231, 183, 0.45)",
          waveFill2: "rgba(52, 211, 153, 0.25)",
        };
      case "Fee Collection (MTD)":
        return {
          iconBg: "bg-[#FEF3C7] dark:bg-amber-500/15",
          iconColor: "text-[#D97706] dark:text-[#FBBF24]",
          gradientId: "grad-fees",
          waveFill1: "rgba(252, 211, 77, 0.45)",
          waveFill2: "rgba(251, 191, 36, 0.25)",
        };
      case "Pending Dues":
        return {
          iconBg: "bg-[#FEE2E2] dark:bg-rose-500/15",
          iconColor: "text-[#DC2626] dark:text-[#FB7185]",
          gradientId: "grad-dues",
          waveFill1: "rgba(253, 164, 175, 0.45)",
          waveFill2: "rgba(244, 63, 94, 0.25)",
        };
      default:
        return {
          iconBg: "bg-slate-50 dark:bg-slate-800/80",
          iconColor: accentColor,
          gradientId: "grad-default",
          waveFill1: `${accentColor}30`,
          waveFill2: `${accentColor}15`,
        };
    }
  };

  const theme = getCardTheme(title);

  const compactMobileValue =
    typeof value === "string" && value.toLowerCase() === "unavailable" ? "—" : value;

  return (
    <div
      title={`${title}: ${value}${trend ? ` (${trend})` : ""}`}
      className={cn(
        "group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-white dark:bg-linear-to-b dark:from-[#131F38] dark:to-[#0E172B]",
        "border border-slate-100/90 dark:border-slate-700/60 dark:hover:border-slate-600/80 shadow-[0_4px_16px_rgba(15,23,42,0.03)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.32)]",
        "transition-all duration-300 hover:shadow-[0_8px_24px_rgba(15,23,42,0.06)] hover:-translate-y-0.5",
        "min-h-[88px] sm:min-h-[128px] p-3 sm:p-4 select-none",
        className
      )}
    >
      {/* Subtle Background Watermark Icon */}
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute -right-2 top-3 sm:right-2 sm:top-4 z-0 opacity-[0.09] dark:opacity-[0.12] -rotate-12 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
          theme.iconColor
        )}
      >
        {React.createElement(ICON_MAP[icon] ?? Activity, {
          className: "h-16 w-16 sm:h-20 sm:w-20",
          strokeWidth: 1.6,
        })}
      </div>

      {/* Metric Content */}
      <div className="relative z-10 mt-1">
        <p className="hidden sm:block text-[12.5px] font-medium text-slate-500 dark:text-slate-400">
          {title}
        </p>
        <div className="sm:mt-1 flex items-baseline gap-2">
          <span className="sm:hidden text-xl font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-none">
            {compactMobileValue}
          </span>
          <span
            className={cn(
              "hidden sm:inline font-extrabold tracking-tight text-slate-900 dark:text-slate-100 leading-none truncate max-w-full",
              String(value).length > 7 ? "text-lg" : "text-[26px]"
            )}
          >
            {value}
          </span>
        </div>

        {/* Trend Indicator */}
        <div className="hidden sm:flex mt-1.5 items-center text-[12px] font-medium">
          <span
            className={cn(
              "font-medium",
              isNegative ? "text-[#EF4444]" : "text-[#10B981]"
            )}
          >
            {trend}
          </span>
        </div>
      </div>

      {/* Signature Animated Flowing Wave at bottom right/bottom */}
      <div
        className="pointer-events-none absolute bottom-0 left-0 right-0 h-16 overflow-hidden z-0 dark:opacity-25"
        aria-hidden="true"
      >
        <div className="relative w-full h-full animate-wave-bob">
          {/* Wave Layer 1 (Back wave, subtle counter-drift) */}
          <div className="absolute top-0 left-0 h-full w-[200%] animate-wave-back flex">
            <svg
              className="w-1/2 h-full shrink-0 block"
              viewBox="0 0 600 70"
              preserveAspectRatio="none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M 0 50 C 150 25, 350 65, 450 35 C 520 15, 570 30, 600 45 L 600 70 L 0 70 Z"
                fill={theme.waveFill2}
              />
            </svg>
            <svg
              className="w-1/2 h-full shrink-0 block"
              viewBox="0 0 600 70"
              preserveAspectRatio="none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M 0 50 C 150 25, 350 65, 450 35 C 520 15, 570 30, 600 45 L 600 70 L 0 70 Z"
                fill={theme.waveFill2}
              />
            </svg>
          </div>

          {/* Wave Layer 2 (Front wave, organic flow rising to right) */}
          <div className="absolute top-0 left-0 h-full w-[200%] animate-wave-front flex">
            <svg
              className="w-1/2 h-full shrink-0 block"
              viewBox="0 0 600 70"
              preserveAspectRatio="none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M 0 55 C 180 35, 320 60, 420 30 C 500 10, 560 30, 600 40 L 600 70 L 0 70 Z"
                fill={theme.waveFill1}
              />
            </svg>
            <svg
              className="w-1/2 h-full shrink-0 block"
              viewBox="0 0 600 70"
              preserveAspectRatio="none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M 0 55 C 180 35, 320 60, 420 30 C 500 10, 560 30, 600 40 L 600 70 L 0 70 Z"
                fill={theme.waveFill1}
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
