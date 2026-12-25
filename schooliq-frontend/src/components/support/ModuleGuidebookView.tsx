"use client";

import React, { useMemo, useState } from "react";
import {
  BookOpen,
  FileText,
  Layers,
  ShieldCheck,
  Clock,
  Search,
  Printer,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { MODULE_GUIDEBOOK_DATA } from "@/data/moduleGuidebook";
import { resolveLucideIcon } from "@/lib/iconMap";

export const ModuleGuidebookView: React.FC = () => {
  const [activeModuleId, setActiveModuleId] = useState<string>(
    MODULE_GUIDEBOOK_DATA[0]?.id || "student-management"
  );
  const [searchQuery, setSearchQuery] = useState("");

  const totalChapters = useMemo(
    () =>
      MODULE_GUIDEBOOK_DATA.reduce(
        (sum, mod) => sum + 2 + mod.chapters.length,
        0
      ),
    []
  );

  const activeModule = useMemo(
    () =>
      MODULE_GUIDEBOOK_DATA.find((m) => m.id === activeModuleId) ||
      MODULE_GUIDEBOOK_DATA[0],
    [activeModuleId]
  );

  const filteredChapters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeModule.chapters;
    return activeModule.chapters.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.whenToUse.toLowerCase().includes(q) ||
        c.steps.some((s) => s.toLowerCase().includes(q))
    );
  }, [activeModule, searchQuery]);

  return (
    <div className="space-y-4 pb-12">
      {/* Top Dark Header Banner */}
      <div className="rounded-xl bg-[#0F172A] px-4 py-3 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center">
            <BookOpen className="h-4 w-4 text-[#19D3AE]" />
          </div>
          <div>
            <h1 className="text-sm font-bold tracking-tight">
              Module Standard Operating Procedures &amp; Guidelines
            </h1>
            <p className="text-[11px] text-slate-400">
              Step-by-step school handbook for every SchoolIQ module
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 print:hidden">
          <div className="relative">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search steps..."
              className="h-8 pl-8 pr-3 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-white placeholder:text-slate-400 outline-none focus:border-[#19D3AE]"
            />
          </div>
          <button
            type="button"
            title="Print Manual"
            aria-label="Print Manual"
            onClick={() => window.print()}
            className="uiverse-pill-btn uiverse-pill-sm bg-white/10 hover:bg-white/20 text-white border border-white/15"
          >
            <span className="uiverse-pill-icon"><Printer className="h-3.5 w-3.5" /></span>
            <span className="uiverse-pill-label">Print Manual</span>
          </button>
          <span className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-800 border border-slate-700 text-[10.5px] font-semibold text-slate-200">
            <ShieldCheck className="h-3 w-3 text-[#19D3AE]" />
            Super Admin Verified SOPs
          </span>
        </div>
      </div>

      {/* 4 Colorful Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-xl bg-gradient-to-r from-[#5B4CE6] to-[#6366F1] p-3.5 text-white flex items-center gap-3 shadow-xs">
          <div className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <Layers className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
              Modules Covered
            </p>
            <p className="text-base font-extrabold">
              {MODULE_GUIDEBOOK_DATA.length} Modules
            </p>
          </div>
        </div>

        <div className="rounded-xl bg-gradient-to-r from-[#059669] to-[#10B981] p-3.5 text-white flex items-center gap-3 shadow-xs">
          <div className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <FileText className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
              Active SOP Guidelines
            </p>
            <p className="text-base font-extrabold">{totalChapters} Documents</p>
          </div>
        </div>

        <div className="rounded-xl bg-gradient-to-r from-[#6366F1] to-[#7C3AED] p-3.5 text-white flex items-center gap-3 shadow-xs">
          <div className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
              Staff Portal Status
            </p>
            <p className="text-base font-extrabold">Super Admin Verified</p>
          </div>
        </div>

        <div className="rounded-xl bg-gradient-to-r from-[#D97706] to-[#F59E0B] p-3.5 text-white flex items-center gap-3 shadow-xs">
          <div className="h-9 w-9 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
            <Clock className="h-4.5 w-4.5" />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-white/80">
              Documentation Version
            </p>
            <p className="text-base font-extrabold">100% Up to Date</p>
          </div>
        </div>
      </div>

      {/* Module Selector Tabs */}
      <div className="flex flex-wrap gap-2 print:hidden">
        {MODULE_GUIDEBOOK_DATA.map((mod) => {
          const Icon = resolveLucideIcon(mod.iconName, BookOpen);
          const isActive = mod.id === activeModule.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => {
                setActiveModuleId(mod.id);
                setSearchQuery("");
              }}
              className={`cursor-pointer inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                isActive
                  ? "bg-[#4F46E5] text-white border-[#4F46E5] shadow-xs"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{mod.title}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  isActive
                    ? "bg-white text-[#4F46E5]"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {2 + mod.chapters.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Book Content Cards */}
      <div className="space-y-4">
        {/* 1. Quick Guide */}
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
            <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
              <FileText className="h-3.5 w-3.5 text-indigo-600" />
              <span>Quick Guide — {activeModule.title}</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10.5px] font-semibold text-slate-500">
              <Clock className="h-3 w-3" />
              Updated: {activeModule.updatedAt}
            </span>
          </div>
          <div className="p-4 space-y-1.5 text-xs text-slate-700">
            {activeModule.quickGuide.map((step, idx) => (
              <div key={idx} className="flex items-start gap-2 leading-relaxed">
                <span className="font-bold text-slate-900 min-w-[16px]">
                  {idx + 1}.
                </span>
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Use of Module Menu */}
        <div className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-2xs">
          <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
            <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
              <FileText className="h-3.5 w-3.5 text-indigo-600" />
              <span>Use of {activeModule.title} Menu</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10.5px] font-semibold text-slate-500">
              <Clock className="h-3 w-3" />
              Updated: {activeModule.updatedAt}
            </span>
          </div>
          <div className="p-4">
            <table className="w-full text-left border-collapse text-xs">
              <tbody className="divide-y divide-slate-100">
                {activeModule.menuGuide.map((row) => (
                  <tr key={row.menu}>
                    <td className="py-2 pr-4 font-bold text-slate-800 w-48 align-top">
                      {row.menu}
                    </td>
                    <td className="py-2 text-slate-600">{row.purpose}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 3. Detailed Step-by-Step Chapters */}
        {filteredChapters.map((chapter, cIdx) => (
          <div
            key={cIdx}
            className="rounded-xl bg-white border border-slate-200 overflow-hidden shadow-2xs"
          >
            <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2 font-bold text-xs text-slate-800">
                <FileText className="h-3.5 w-3.5 text-indigo-600" />
                <span>{chapter.title}</span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-slate-200 text-[10.5px] font-semibold text-slate-500">
                <Clock className="h-3 w-3" />
                Updated: {activeModule.updatedAt}
              </span>
            </div>
            <div className="p-4 space-y-3 text-xs text-slate-700">
              <div>
                <span className="font-bold text-blue-700">When to use: </span>
                <span>{chapter.whenToUse}</span>
              </div>

              <div className="space-y-1.5">
                {chapter.steps.map((s, sIdx) => (
                  <div key={sIdx} className="flex items-start gap-2 leading-relaxed">
                    <span className="font-bold text-slate-900 min-w-[16px]">
                      {sIdx + 1}.
                    </span>
                    <span>{s}</span>
                  </div>
                ))}
              </div>

              {chapter.buttonFunctions && chapter.buttonFunctions.length > 0 && (
                <div className="pt-2 space-y-1.5">
                  <p className="font-bold text-blue-700">Button - Function</p>
                  {chapter.buttonFunctions.map((bf) => (
                    <div key={bf.name} className="flex items-start gap-2">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>
                        <strong className="text-slate-900">{bf.name}</strong> —{" "}
                        {bf.desc}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {chapter.note && (
                <div className="pt-2 flex items-start gap-2 text-rose-700 font-medium">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                  <span>
                    <strong>Note:</strong> {chapter.note}
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
