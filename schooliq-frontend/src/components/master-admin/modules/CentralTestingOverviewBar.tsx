"use client";

import React from "react";
import {
  Layers,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Play,
  History,
  Loader2,
} from "lucide-react";
import { Card } from "@/components/ui/Card";

interface CentralTestingOverviewBarProps {
  stats: {
    totalModules: number;
    activeModules: number;
    fullyTestedCount: number;
    partiallyTestedCount: number;
    failedCount: number;
    notTestedCount: number;
  };
  isRunningAll: boolean;
  runAllProgress?: {
    current: number;
    total: number;
    currentModuleName: string;
  } | null;
  onRunAllTests: () => void;
  onOpenHistory: () => void;
}

export const CentralTestingOverviewBar: React.FC<CentralTestingOverviewBarProps> = ({
  stats,
  isRunningAll,
  runAllProgress,
  onRunAllTests,
  onOpenHistory,
}) => {
  return (
    <Card className="border border-slate-200/80 bg-white shadow-xs p-5 rounded-2xl space-y-4">
      {/* Top Title & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <h2 className="font-bold text-sm sm:text-base text-slate-900 tracking-tight">
          Module Testing
        </h2>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenHistory}
            title="Test History"
            className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 hover:bg-slate-800 text-slate-700 hover:text-white border border-slate-200 text-xs cursor-pointer"
          >
            <span className="uiverse-pill-icon">
              <History className="w-4 h-4" />
            </span>
            <span className="uiverse-pill-label text-[11px]">History</span>
          </button>

          <button
            type="button"
            onClick={onRunAllTests}
            disabled={isRunningAll}
            title="Run All Tests"
            className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 hover:bg-blue-700 text-white text-xs cursor-pointer disabled:opacity-60"
          >
            <span className="uiverse-pill-icon">
              {isRunningAll ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5 fill-current" />
              )}
            </span>
            <span className="uiverse-pill-label text-[11px]">
              {isRunningAll ? "Testing..." : "Run All"}
            </span>
          </button>
        </div>
      </div>

      {/* Progress Bar when Running All */}
      {isRunningAll && runAllProgress && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 animate-in fade-in space-y-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-600" />
              {runAllProgress.currentModuleName}
            </span>
            <span className="font-mono text-blue-700">
              {runAllProgress.current}/{runAllProgress.total}
            </span>
          </div>
          <div className="w-full bg-blue-200/80 rounded-full h-2 overflow-hidden">
            <div
              className="bg-blue-600 h-2 rounded-full transition-all duration-300"
              style={{
                width: `${(runAllProgress.current / runAllProgress.total) * 100}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* 6 Summary Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/70">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total</span>
            <Layers className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-900 mt-1">{stats.totalModules}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/50 border border-emerald-200/60">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Active</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-emerald-950 mt-1">{stats.activeModules}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-teal-50/60 border border-teal-200/70">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700">Passed</span>
            <CheckCircle2 className="w-3.5 h-3.5 text-teal-600" />
          </div>
          <p className="text-2xl font-black text-teal-950 mt-1">{stats.fullyTestedCount}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/70">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700">Partial</span>
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <p className="text-2xl font-black text-amber-950 mt-1">{stats.partiallyTestedCount}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-rose-50/50 border border-rose-200/60">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Failed</span>
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <p className="text-2xl font-black text-rose-950 mt-1">{stats.failedCount}</p>
        </div>

        <div className="p-3.5 rounded-xl bg-slate-100/70 border border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">Untested</span>
            <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
          </div>
          <p className="text-2xl font-black text-slate-800 mt-1">{stats.notTestedCount}</p>
        </div>
      </div>
    </Card>
  );
};
