"use client";

import React, { useState, useEffect } from "react";

// 7-Segment mapping for digits 0-9 [a, b, c, d, e, f, g]
const SEGMENTS: Record<string, number[]> = {
  "0": [1, 1, 1, 1, 1, 1, 0],
  "1": [0, 1, 1, 0, 0, 0, 0],
  "2": [1, 1, 0, 1, 1, 0, 1],
  "3": [1, 1, 1, 1, 0, 0, 1],
  "4": [0, 1, 1, 0, 0, 1, 1],
  "5": [1, 0, 1, 1, 0, 1, 1],
  "6": [1, 0, 1, 1, 1, 1, 1],
  "7": [1, 1, 1, 0, 0, 0, 0],
  "8": [1, 1, 1, 1, 1, 1, 1],
  "9": [1, 1, 1, 1, 0, 1, 1],
};

const SevenSegmentDigit: React.FC<{ char: string }> = ({ char }) => {
  const seg = SEGMENTS[char] || [0, 0, 0, 0, 0, 0, 0];
  const activeClass = "fill-[#045B9E] dark:fill-sky-400";
  const inactiveClass = "fill-slate-200 dark:fill-slate-700/60";

  return (
    <svg
      viewBox="0 0 19 32"
      className="w-3.5 h-6 sm:w-4 sm:h-7 shrink-0"
      style={{
        transform: "skewX(-3deg)",
      }}
    >
      <path d="M 3 1.8 L 16 1.8 L 14 3.8 L 5 3.8 Z" className={seg[0] ? activeClass : inactiveClass} />
      <path d="M 16.5 2.5 L 16.5 14.2 L 14.5 12.8 L 14.5 4.5 Z" className={seg[1] ? activeClass : inactiveClass} />
      <path d="M 16.5 17.2 L 16.5 29 L 14.5 27.2 L 14.5 18.8 Z" className={seg[2] ? activeClass : inactiveClass} />
      <path d="M 3 29.8 L 16 29.8 L 14 27.8 L 5 27.8 Z" className={seg[3] ? activeClass : inactiveClass} />
      <path d="M 2.2 17.2 L 4.2 18.8 L 4.2 27.2 L 2.2 29 Z" className={seg[4] ? activeClass : inactiveClass} />
      <path d="M 2.2 2.5 L 4.2 4.5 L 4.2 12.8 L 2.2 14.2 Z" className={seg[5] ? activeClass : inactiveClass} />
      <path d="M 3.8 15.8 L 5.2 14.4 L 13.8 14.4 L 15.2 15.8 L 13.8 17.2 L 5.2 17.2 Z" className={seg[6] ? activeClass : inactiveClass} />
    </svg>
  );
};

export const DigitalClockWatch: React.FC = () => {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [colonVisible, setColonVisible] = useState(true);

  useEffect(() => {
    const mountTimer = setTimeout(() => setMounted(true), 0);
    const interval = setInterval(() => {
      const cur = new Date();
      setNow(cur);
      setColonVisible((v) => !v);
    }, 1000);
    return () => {
      clearTimeout(mountTimer);
      clearInterval(interval);
    };
  }, []);

  if (!mounted) {
    return (
      <div className="hidden lg:flex items-center gap-2 h-11 px-3.5 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 text-xs font-mono select-none shrink-0 shadow-2xs">
        <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
        <span>Syncing Clock...</span>
      </div>
    );
  }

  const dayNames = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const currentDayName = dayNames[now.getDay()];

  const rawHours = now.getHours();
  const isPM = rawHours >= 12;
  const hours12 = rawHours % 12 || 12;
  const hoursStr = String(hours12).padStart(2, "0");
  const minutesStr = String(now.getMinutes()).padStart(2, "0");
  const secondsStr = String(now.getSeconds()).padStart(2, "0");

  const day = now.getDate();
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const month = months[now.getMonth()];
  const year = now.getFullYear();

  return (
    <div
      suppressHydrationWarning
      title={`SchoolIQ Clock: ${currentDayName}, ${day} ${month} ${year} • ${hoursStr}:${minutesStr}:${secondsStr} ${isPM ? "PM" : "AM"}`}
      className="hidden lg:inline-flex items-center gap-2 h-11 px-2.5 rounded-2xl select-none shrink-0 transition-transform hover:scale-[1.015] duration-200 relative overflow-hidden bg-gradient-to-b from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 shadow-sm"
    >
      {/* 1. DAY BADGE */}
      <div className="flex flex-col items-center justify-center px-2 py-1 rounded-xl shrink-0 bg-gradient-to-b from-sky-50 to-blue-50 dark:from-sky-950/80 dark:to-blue-950/70 border border-sky-200/80 dark:border-sky-800/70">
        <span className="text-[6.5px] font-mono font-bold tracking-widest text-[#0284C7] dark:text-sky-400 leading-none mb-0.5 uppercase">
          DAY
        </span>
        <span className="text-[11px] font-mono font-black tracking-wider leading-none text-[#045B9E] dark:text-sky-200">
          {currentDayName}
        </span>
      </div>

      {/* 2. AM / PM INDICATOR */}
      <div className="flex flex-col justify-center gap-0.5 px-1.5 py-0.5 rounded-lg shrink-0 bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
        <span
          className={`text-[7.5px] font-mono font-black tracking-wider leading-none text-center ${
            !isPM ? "text-[#0264A5] dark:text-sky-400" : "text-slate-300 dark:text-slate-600"
          }`}
        >
          AM
        </span>
        <span
          className={`text-[7.5px] font-mono font-black tracking-wider leading-none text-center ${
            isPM ? "text-[#0264A5] dark:text-sky-400" : "text-slate-300 dark:text-slate-600"
          }`}
        >
          PM
        </span>
      </div>

      {/* 3. CLEAN 7-SEGMENT TIME DISPLAY */}
      <div className="flex items-center gap-0.5 px-2 py-1 rounded-xl shrink-0 bg-white dark:bg-slate-950/70 border border-slate-200/90 dark:border-slate-700/80 shadow-[inset_0_1px_2px_rgba(15,23,42,0.04)]">
        <SevenSegmentDigit char={hoursStr[0]} />
        <SevenSegmentDigit char={hoursStr[1]} />

        {/* Blinking Colon */}
        <div className="flex flex-col justify-center gap-1.5 px-0.5">
          <span
            className={`w-1 h-1 rounded-full transition-opacity duration-150 ${
              colonVisible ? "bg-[#0284C7] dark:bg-sky-400" : "bg-slate-200 dark:bg-slate-700"
            }`}
          />
          <span
            className={`w-1 h-1 rounded-full transition-opacity duration-150 ${
              colonVisible ? "bg-[#0284C7] dark:bg-sky-400" : "bg-slate-200 dark:bg-slate-700"
            }`}
          />
        </div>

        <SevenSegmentDigit char={minutesStr[0]} />
        <SevenSegmentDigit char={minutesStr[1]} />

        {/* Ticking Seconds */}
        <div className="flex flex-col justify-center pl-1.5 border-l border-slate-200 dark:border-slate-700 ml-1">
          <span className="text-[6.5px] font-mono font-bold text-slate-400 leading-none mb-0.5">
            SEC
          </span>
          <span className="text-[10px] font-mono font-black text-[#0284C7] dark:text-sky-400 leading-none tabular-nums">
            {secondsStr}
          </span>
        </div>
      </div>

      {/* 4. DATE & YEAR PILL */}
      <div className="flex flex-col justify-center text-right font-mono px-2 py-0.5 rounded-xl shrink-0 bg-slate-50/90 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700">
        <span className="text-[11px] font-mono font-extrabold text-slate-800 dark:text-slate-100 tracking-wide leading-tight">
          {day} {month}
        </span>
        <span className="text-[9px] font-mono font-bold text-[#0284C7] dark:text-sky-400 tracking-widest leading-tight">
          {year}
        </span>
      </div>
    </div>
  );
};
