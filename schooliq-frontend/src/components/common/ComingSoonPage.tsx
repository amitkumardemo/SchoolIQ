"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, Sparkles, CheckCircle2 } from "lucide-react";

interface ComingSoonPageProps {
  moduleName: string;
  categoryName?: string;
  description?: string;
  badge?: string;
}

export const ComingSoonPage: React.FC<ComingSoonPageProps> = ({
  moduleName,
  categoryName = "SchoolIQ Enterprise Module",
  description = "This advanced capability is currently scheduled in the SchoolIQ implementation pipeline for ANVAYROBO connected schools.",
  badge = "Roadmap Phase 2",
}) => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[70vh] py-12 px-4 text-center">
      <div className="w-full max-w-xl rounded-3xl bg-white p-8 sm:p-10 border border-slate-100 shadow-[0_10px_30px_-10px_rgba(15,23,42,0.08)]">
        {/* Brand Chip */}
        <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200/60 px-3 py-1 text-xs font-bold text-blue-700 mb-6">
          <Image
            src="/schooliq-icon.png"
            alt="SchoolIQ"
            width={16}
            height={16}
            className="object-contain rounded-sm"
          />
          <span>SchoolIQ Operating System</span>
          <span className="text-blue-300">•</span>
          <span className="text-teal-600 font-extrabold">{badge}</span>
        </div>

        {/* Module Title & Category */}
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            {categoryName}
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {moduleName}
          </h2>
          <p className="text-sm text-slate-500 max-w-md mx-auto pt-1 leading-relaxed">
            {description}
          </p>
        </div>

        {/* Feature Highlights Mockup Card */}
        <div className="mt-8 rounded-2xl bg-[#081B4B] p-5 text-left text-white shadow-xl border border-white/10 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 h-28 w-28 rounded-full bg-teal-500/15 blur-2xl pointer-events-none" />

          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#19D3AE]" />
              <span className="text-xs font-bold tracking-wide">
                Planned Features & API Integration
              </span>
            </div>
            <span className="text-[10px] uppercase font-bold bg-teal-500/20 text-[#19D3AE] px-2 py-0.5 rounded-full border border-teal-500/30">
              In Architecture
            </span>
          </div>

          <div className="mt-3 space-y-2 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#00BFA6]" />
              <span>Multi-tenant isolation & granular role-based access control</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#00BFA6]" />
              <span>Automated telemetry, parent WhatsApp pings & live sync</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#00BFA6]" />
              <span>Direct integration with SchoolIQ Principal Intelligence Copilot</span>
            </div>
          </div>
        </div>

        {/* Actions: Return to Dashboard */}
        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#081B4B] to-[#2563EB] px-5 py-2.5 text-xs font-bold text-white shadow-md hover:shadow-lg transition-all active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Principal Dashboard</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
