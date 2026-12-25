"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Home, Palette } from "lucide-react";

interface AllocatedTemplate {
  id: string;
  category: string;
  isDefault: boolean;
  masterTemplate: {
    name: string;
    code: string;
    boardStyle: string;
    orientation: string;
    description: string | null;
  };
}

export const TemplateStudioView: React.FC = () => {
  const [templates, setTemplates] = useState<AllocatedTemplate[]>([]);

  useEffect(() => {
    fetch("/api/report-card/templates", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => Array.isArray(d) && setTemplates(d))
      .catch(() => null);
  }, []);

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-600 to-purple-700 text-white shadow-lg">
            <Palette className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Templates &amp; Design Studio
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Placeholder-driven Admit Card, Report Card &amp; Demand Notice designs assigned by Master Admin
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Template Studio</span>
        </nav>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templates.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-xs text-slate-500 dark:border-[#243456] dark:bg-[#111B30]">
            No custom Master templates assigned yet. Meanwhile, use the 6 built-in themes inside{" "}
            <Link href="/examination/admit-cards" className="font-bold text-blue-600 underline">
              Admit Card Management
            </Link>
            .
          </div>
        ) : (
          templates.map((t) => (
            <div key={t.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold text-blue-700">{t.category}</span>
                {t.isDefault && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-700">Default</span>}
              </div>
              <h3 className="mt-2 text-sm font-extrabold">{t.masterTemplate.name}</h3>
              <p className="mt-1 text-xs text-slate-500">{t.masterTemplate.description || `${t.masterTemplate.boardStyle} • ${t.masterTemplate.orientation}`}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
