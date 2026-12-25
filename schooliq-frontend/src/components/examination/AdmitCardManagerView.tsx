"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Download,
  Eye,
  Home,
  IdCard,
  Monitor,
  Palette,
  QrCode,
  Send,
  Smartphone,
  User,
} from "lucide-react";
import { getActiveAuthSession } from "@/services/masterAdminStore";
import { useToast } from "@/components/ui/Toast";

type TemplateStyle = {
  id: string;
  name: string;
  borderClass: string;
  headerBg: string;
  accentBar: string;
  ribbonClass: string;
};

const ADMIT_TEMPLATES: TemplateStyle[] = [
  { id: "modern-blue", name: "Modern Blue Gold", borderClass: "border-[#0B1E47]", headerBg: "bg-white", accentBar: "bg-[#0B1E47]", ribbonClass: "from-[#0B1E47] via-[#1D4ED8] to-[#0B1E47] text-white" },
  { id: "classic-elegant", name: "Classic Elegant", borderClass: "border-amber-700", headerBg: "bg-[#FFFCF5]", accentBar: "bg-amber-700", ribbonClass: "from-amber-800 via-amber-600 to-amber-800 text-white" },
  { id: "minimal-white", name: "Minimal White", borderClass: "border-slate-300", headerBg: "bg-white", accentBar: "bg-slate-800", ribbonClass: "from-slate-800 to-slate-700 text-white" },
  { id: "creative-kids", name: "Creative Kids", borderClass: "border-sky-400", headerBg: "bg-sky-50/50", accentBar: "bg-sky-500", ribbonClass: "from-pink-500 via-amber-400 to-sky-500 text-white" },
  { id: "premium-royal", name: "Premium Royal", borderClass: "border-indigo-900", headerBg: "bg-indigo-50/40", accentBar: "bg-indigo-900", ribbonClass: "from-indigo-950 via-purple-800 to-indigo-950 text-amber-200" },
  { id: "green-eco", name: "Green Eco", borderClass: "border-emerald-700", headerBg: "bg-emerald-50/40", accentBar: "bg-emerald-700", ribbonClass: "from-emerald-800 via-teal-600 to-emerald-800 text-white" },
];

export const AdmitCardManagerView: React.FC = () => {
  const { success } = useToast();
  const [schoolName, setSchoolName] = useState("Your School");
  const [schoolAddress, setSchoolAddress] = useState("Examination Cell");
  const [schoolLogo, setSchoolLogo] = useState<string | null>(null);
  const [selectedTpl, setSelectedTpl] = useState<string>("modern-blue");
  const [previewMode, setPreviewMode] = useState<"DESKTOP" | "MOBILE">("DESKTOP");
  const [examTitle, setExamTitle] = useState("Half Yearly Examination");
  const [className, setClassName] = useState("Class 5 - A");

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const s = getActiveAuthSession();
      if (s?.tenant?.name) setSchoolName(s.tenant.name);
      const logoUrl = (s?.tenant as { branding?: { logoUrl?: string } } | undefined)?.branding?.logoUrl;
      if (logoUrl) setSchoolLogo(logoUrl);
      if (s?.tenant?.city) setSchoolAddress([s.tenant.city, s.tenant.state].filter(Boolean).join(", "));
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const tpl = ADMIT_TEMPLATES.find((t) => t.id === selectedTpl) || ADMIT_TEMPLATES[0];

  return (
    <div className="space-y-5 pb-10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-lg">
            <IdCard className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white sm:text-2xl">
              Admit Card Management – Dynamic Generator
            </h1>
            <p className="text-xs font-medium text-slate-500">
              Create, design and publish student admit cards with live preview
            </p>
          </div>
        </div>
        <nav className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
          <Link href="/" className="hover:text-blue-600"><Home className="h-3.5 w-3.5" /></Link>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span>Examination</span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-300" />
          <span className="text-blue-700">Admit Card</span>
        </nav>
      </div>

      {/* Main 3-Column Studio */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Left Details */}
        <div className="space-y-4 xl:col-span-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <h3 className="mb-3 text-sm font-extrabold text-slate-900 dark:text-white">Admit Card Details</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">Examination *</label>
                <select value={examTitle} onChange={(e) => setExamTitle(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold dark:border-[#2A3B5F] dark:bg-[#0D1628]">
                  <option>Half Yearly Examination</option>
                  <option>FA-1 Examination</option>
                  <option>Annual Examination</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">Class / Section *</label>
                <select value={className} onChange={(e) => setClassName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold dark:border-[#2A3B5F] dark:bg-[#0D1628]">
                  <option>Class 5 - A</option>
                  <option>Class 6 - A</option>
                  <option>Class 10 - A</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-slate-600">Template *</label>
                <select value={selectedTpl} onChange={(e) => setSelectedTpl(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-semibold dark:border-[#2A3B5F] dark:bg-[#0D1628]">
                  {ADMIT_TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <button type="button" onClick={() => success("Live preview refreshed.")} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2 font-bold text-white hover:bg-blue-700">
                <Eye className="h-3.5 w-3.5" /> Refresh Preview
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <h4 className="mb-2 text-xs font-extrabold">Template Features</h4>
            <ul className="space-y-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {["Editable Design", "Dynamic School Fields", "Verification QR Code", "Multiple Print Layouts"].map((f) => (
                <li key={f} className="flex items-center gap-2"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" /> {f}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Center Live Preview */}
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-md dark:border-[#243456] dark:bg-[#111B30] xl:col-span-6">
          <div className="flex items-center justify-between bg-[#0B1E47] px-4 py-2.5 text-white">
            <span className="text-xs font-bold">Live Admit Card Preview</span>
            <div className="flex rounded-lg bg-white/10 p-0.5 text-[11px] font-bold">
              <button type="button" onClick={() => setPreviewMode("DESKTOP")} className={`no-btn-anim flex items-center gap-1 rounded px-2.5 py-1 ${previewMode === "DESKTOP" ? "bg-blue-600 text-white" : "text-slate-200"}`}><Monitor className="h-3 w-3" /> Desktop</button>
              <button type="button" onClick={() => setPreviewMode("MOBILE")} className={`no-btn-anim flex items-center gap-1 rounded px-2.5 py-1 ${previewMode === "MOBILE" ? "bg-blue-600 text-white" : "text-slate-200"}`}><Smartphone className="h-3 w-3" /> Mobile</button>
            </div>
          </div>

          <div className="flex justify-center bg-slate-100 p-5 dark:bg-[#0B1324]">
            <div className={`w-full overflow-hidden rounded-xl border-2 p-5 text-slate-900 shadow-lg transition-all ${tpl.borderClass} ${tpl.headerBg} ${previewMode === "MOBILE" ? "max-w-[320px]" : "max-w-[600px]"}`}>
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-amber-400 bg-white">
                  {schoolLogo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={schoolLogo} alt={schoolName} className="h-10 w-10 object-contain" />
                  ) : (
                    <span className="text-sm font-black text-[#0B1E47]">{schoolName.slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
                <div className="text-center">
                  <h2 className="text-base font-black uppercase tracking-wide text-[#0B1E47]">{schoolName}</h2>
                  <p className="text-[10px] font-semibold text-slate-500">{schoolAddress}</p>
                </div>
                <span className="text-[9px] font-bold italic text-[#0B1E47] hidden sm:inline">Official Hall Ticket</span>
              </div>

              <div className={`mx-auto my-3 w-fit rounded-full bg-gradient-to-r px-5 py-1 text-[11px] font-extrabold shadow ${tpl.ribbonClass}`}>
                {examTitle} – Admit Card
              </div>

              <div className="grid grid-cols-12 gap-3 text-[11px]">
                <div className="col-span-3 flex items-center justify-center">
                  <div className="flex h-20 w-16 items-center justify-center rounded-lg border-2 border-slate-300 bg-slate-100 text-slate-400">
                    <User className="h-10 w-10" />
                  </div>
                </div>
                <div className="col-span-6 space-y-1 font-semibold">
                  <div><span className="text-slate-500">Name:</span> Sample Student</div>
                  <div><span className="text-slate-500">Adm No.:</span> SCH-2026-001</div>
                  <div><span className="text-slate-500">Class:</span> {className}</div>
                  <div><span className="text-slate-500">Roll No.:</span> 12</div>
                </div>
                <div className="col-span-3 flex flex-col items-center justify-center">
                  <QrCode className="h-14 w-14 text-[#0B1E47]" />
                  <span className="text-[8px] font-bold text-slate-500">QR Verify</span>
                </div>
              </div>

              <div className="mt-3 overflow-hidden rounded-lg border border-slate-300">
                <div className={`px-2 py-1 text-center text-[10px] font-bold text-white ${tpl.accentBar}`}>Examination Schedule</div>
                <table className="w-full text-[10px]">
                  <thead className="bg-slate-100 font-bold">
                    <tr><th className="px-2 py-1 text-left">Subject</th><th className="px-2 py-1">Date</th><th className="px-2 py-1">Time</th><th className="px-2 py-1">Room</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-medium">
                    <tr><td className="px-2 py-1">English</td><td className="px-2 py-1 text-center">10-09-2027</td><td className="px-2 py-1 text-center">09:00 AM</td><td className="px-2 py-1 text-center">R101</td></tr>
                    <tr><td className="px-2 py-1">Mathematics</td><td className="px-2 py-1 text-center">11-09-2027</td><td className="px-2 py-1 text-center">09:00 AM</td><td className="px-2 py-1 text-center">R102</td></tr>
                    <tr><td className="px-2 py-1">Hindi</td><td className="px-2 py-1 text-center">12-09-2027</td><td className="px-2 py-1 text-center">09:00 AM</td><td className="px-2 py-1 text-center">R103</td></tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex items-end justify-between text-[9px] font-bold text-slate-600">
                <div className="text-center"><div className="mb-1 h-px w-20 bg-slate-400" />Class Teacher</div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-amber-500 text-[8px] font-black text-amber-700">SEAL</div>
                <div className="text-center"><div className="mb-1 h-px w-20 bg-slate-400" />Principal</div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Publish Status */}
        <div className="space-y-4 xl:col-span-3">
          <div className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
            <div className="mb-3 flex items-center gap-2 rounded-xl bg-emerald-50 p-3 dark:bg-emerald-500/15">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
              <div>
                <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-200">Ready to Publish</p>
                <p className="text-[10px] text-emerald-700/80">Template verified</p>
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <button type="button" onClick={() => success("Admit Cards published for selected class.")} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 py-2.5 font-bold text-white shadow hover:bg-blue-700">
                <Send className="h-3.5 w-3.5" /> Publish Admit Card
              </button>
              <button type="button" onClick={() => window.print()} className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-300 py-2 font-bold text-slate-700 hover:bg-slate-50 dark:border-[#2A3B5F] dark:text-slate-200">
                <Download className="h-3.5 w-3.5" /> Download PDF
              </button>
              <Link href="/examination/fee-clearance" className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2 font-bold text-white hover:bg-emerald-700">
                Send via Fee Gate &rarr;
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Templates Carousel */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-[#243456] dark:bg-[#111B30]">
        <div className="mb-3 flex items-center gap-2">
          <Palette className="h-4 w-4 text-blue-600" />
          <h3 className="text-sm font-extrabold">Available Templates</h3>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {ADMIT_TEMPLATES.map((t) => {
            const active = t.id === selectedTpl;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelectedTpl(t.id)}
                className={`no-btn-anim relative rounded-xl border-2 p-2 text-center transition ${active ? "border-blue-600 bg-blue-50/70 shadow-md" : "border-slate-200 hover:border-blue-300 dark:border-[#2A3B5F]"}`}
              >
                {active && <Check className="absolute right-1.5 top-1.5 h-4 w-4 rounded-full bg-blue-600 p-0.5 text-white" />}
                <div className={`mb-2 h-14 rounded-lg border ${t.borderClass} ${t.headerBg} flex flex-col justify-between p-1.5`}>
                  <div className={`h-2 w-full rounded ${t.accentBar}`} />
                  <div className="h-1 w-2/3 rounded bg-slate-300" />
                </div>
                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">{t.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
