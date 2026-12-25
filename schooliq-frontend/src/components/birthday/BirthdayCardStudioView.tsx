/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  Minus,
  Palette,
  Pencil,
  Plus,
  Power,
  RectangleHorizontal,
  RectangleVertical,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { BirthdayNav } from "@/components/birthday/BirthdayNav";
import type {
  BirthdayPersonRow,
  BirthdayTemplateDto,
} from "@/components/birthday/types";
import { useToast } from "@/components/ui/Toast";

function getThemeWingPill(t: BirthdayTemplateDto): string {
  if (t.recipientScope === "STAFF") return "Staff Wing";
  if (t.themeKey === "JUNIOR_CARTOON") return "Primary School";
  if (t.themeKey === "ROYAL_BLUE_GOLD" || t.themeKey === "ROYAL_PURPLE") {
    return "Senior Wing";
  }
  if (t.themeKey === "SCHOOL_LANDSCAPE") return "All Classes";
  return t.categoryLabel || "Custom";
}

function getDisplayCardTitle(t: BirthdayTemplateDto): string {
  if (t.code === "JUNIOR_CARTOON") return "Junior Cartoon (Class 1–5)";
  if (t.code === "ROYAL_BLUE_GOLD") return "Royal Blue & Gold (Class 6–12)";
  if (t.code === "ROYAL_PURPLE") return "Royal Purple (Class 6–12)";
  if (t.code === "SCHOOL_LANDSCAPE") return "School Celebration (Landscape)";
  if (t.code === "STAFF_LANDSCAPE") return "Staff Celebration (Landscape)";
  return t.name;
}

const DEFAULT_CUSTOM_MSG =
  "May this special day bring you good health, happiness and continued success.";

export const BirthdayCardStudioView: React.FC = () => {
  const toast = useToast();
  const artworkInputRef = useRef<HTMLInputElement | null>(null);

  const [templates, setTemplates] = useState<BirthdayTemplateDto[]>([]);
  const [allowCustomUpload, setAllowCustomUpload] = useState(false);
  const [themeFilter, setThemeFilter] = useState<"ALL" | "PRINT" | "CLASSIC" | "STAFF">("ALL");
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  const [students, setStudents] = useState<BirthdayPersonRow[]>([]);
  const [staff, setStaff] = useState<BirthdayPersonRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Active Studio Workspace State
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [selectedRecipientId, setSelectedRecipientId] = useState<string>("");
  const [orientation, setOrientation] = useState<"PORTRAIT" | "LANDSCAPE">("LANDSCAPE");
  const [customMessage, setCustomMessage] = useState<string>(DEFAULT_CUSTOM_MSG);
  const [showMessage, setShowMessage] = useState(true);
  const [showLogo, setShowLogo] = useState(true);
  const [showPhoto, setShowPhoto] = useState(true);
  const [showMeta, setShowMeta] = useState(true);
  const [zoomPct, setZoomPct] = useState(100);

  const [livePreviewPng, setLivePreviewPng] = useState<string | null>(null);
  const [loadingLivePreview, setLoadingLivePreview] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [sendingNow, setSendingNow] = useState(false);

  // Quick Send Modal (when clicking Send Now)
  const [sendModalOpen, setSendModalOpen] = useState(false);
  const [sendTestMode, setSendTestMode] = useState(false);
  const [sendTestMobile, setSendTestMobile] = useState("");

  // Create / Edit Template Modal
  const [editingTpl, setEditingTpl] = useState<BirthdayTemplateDto | null>(null);
  const [creatingNew, setCreatingNew] = useState(false);
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [formScope, setFormScope] = useState<"STUDENT" | "STAFF">("STUDENT");
  const [formThemeKey, setFormThemeKey] = useState("JUNIOR_CARTOON");
  const [formCategory, setFormCategory] = useState("Primary School");
  const [formOrientation, setFormOrientation] = useState<"PORTRAIT" | "LANDSCAPE">("LANDSCAPE");
  const [formPriority, setFormPriority] = useState(1);
  const [formArtworkUrl, setFormArtworkUrl] = useState("");
  const [uploadingArtwork, setUploadingArtwork] = useState(false);
  const [savingTpl, setSavingTpl] = useState(false);

  const loadStudioData = useCallback(async () => {
    setLoading(true);
    try {
      const [tplRes, stuRes, stfRes] = await Promise.all([
        fetch("/api/school/birthday/templates", { cache: "no-store" }),
        fetch("/api/school/birthday/students?range=ALL", { cache: "no-store" }),
        fetch("/api/school/birthday/staff?range=ALL", { cache: "no-store" }),
      ]);
      const [tplJson, stuJson, stfJson] = await Promise.all([
        tplRes.json().catch(() => null),
        stuRes.json().catch(() => null),
        stfRes.json().catch(() => null),
      ]);

      const stuList = (stuJson?.students || []).slice(0, 120) as BirthdayPersonRow[];
      const stfList = (stfJson?.staff || []) as BirthdayPersonRow[];
      setStudents(stuList);
      setStaff(stfList);

      if (tplJson?.success) {
        if (typeof tplJson?.access?.allowCustomArtworkUpload === "boolean") {
          setAllowCustomUpload(tplJson.access.allowCustomArtworkUpload);
        }
        const rawList = (tplJson.templates || []) as BirthdayTemplateDto[];
        const list = [...rawList].sort((a, b) => {
          if (a.recipientScope !== b.recipientScope) {
            return a.recipientScope === "STUDENT" ? -1 : 1;
          }
          return a.priority - b.priority;
        });
        setTemplates(list);

        if (!selectedTemplateId && list.length > 0) {
          const defaultRoyal =
            list.find((t) => t.code === "ROYAL_BLUE_GOLD") || list[0];
          setSelectedTemplateId(defaultRoyal.id);
          setOrientation(defaultRoyal.orientation);
        }
        if (!selectedRecipientId && stuList[0]) {
          setSelectedRecipientId(stuList[0].id);
        }

        const nextThumbs: Record<string, string> = {};
        await Promise.all(
          list.map(async (t) => {
            try {
              const pRes = await fetch("/api/school/birthday/cards/preview", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  recipientType: t.recipientScope,
                  templateId: t.id,
                  orientation: t.orientation,
                  format: "PNG",
                }),
              });
              const pJson = await pRes.json().catch(() => null);
              if (pRes.ok && pJson?.pngBase64) {
                nextThumbs[t.id] = pJson.pngBase64;
              }
            } catch {
              // ignore thumbnail fail
            }
          })
        );
        setThumbnails(nextThumbs);
      }
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadStudioData();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadStudioData]);

  const activeTemplate =
    templates.find((t) => t.id === selectedTemplateId) || templates[0] || null;
  const activeScope = activeTemplate?.recipientScope || "STUDENT";
  const recipientPool = activeScope === "STAFF" ? staff : students;

  // Render crisp live PNG whenever studio controls change (debounced for typing)
  useEffect(() => {
    if (!activeTemplate) return;
    let active = true;
    const timer = setTimeout(() => {
      setLoadingLivePreview(true);
      void fetch("/api/school/birthday/cards/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: activeTemplate.recipientScope,
          recipientId: selectedRecipientId || undefined,
          templateId: activeTemplate.id,
          customMessage: showMessage ? customMessage : "",
          orientation,
          showMessage,
          showLogo,
          showPhoto,
          showMeta,
          format: "PNG",
        }),
      })
        .then((r) => r.json())
        .then((j) => {
          if (active && j?.pngBase64) {
            setLivePreviewPng(j.pngBase64);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingLivePreview(false);
        });
    }, 180);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [
    activeTemplate,
    selectedRecipientId,
    orientation,
    customMessage,
    showMessage,
    showLogo,
    showPhoto,
    showMeta,
  ]);

  const handleSelectTemplate = (tpl: BirthdayTemplateDto) => {
    setSelectedTemplateId(tpl.id);
    setOrientation(tpl.orientation);
    if (tpl.recipientScope === "STAFF" && staff[0]) {
      setSelectedRecipientId(staff[0].id);
    } else if (tpl.recipientScope === "STUDENT" && students[0]) {
      setSelectedRecipientId(students[0].id);
    }
  };

  const handleDownloadCard = async () => {
    if (!activeTemplate) return;
    setDownloading(true);
    try {
      const res = await fetch("/api/school/birthday/cards/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: activeTemplate.recipientScope,
          recipientId: selectedRecipientId || undefined,
          templateId: activeTemplate.id,
          customMessage: showMessage ? customMessage : "",
          orientation,
          showMessage,
          showLogo,
          showPhoto,
          showMeta,
        }),
      });
      if (!res.ok) {
        toast.error("Card download failed.");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${activeTemplate.code}_BirthdayCard.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("High-resolution PNG card downloaded!");
    } finally {
      setDownloading(false);
    }
  };

  const handleConfirmSendNow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTemplate) return;
    const targetId = selectedRecipientId || recipientPool[0]?.id;
    if (!targetId) {
      toast.warning("Select a recipient to send.");
      return;
    }
    if (sendTestMode && !sendTestMobile.trim()) {
      toast.warning("Enter an authorized test mobile number.");
      return;
    }
    setSendingNow(true);
    try {
      const res = await fetch("/api/school/birthday/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          recipientType: activeTemplate.recipientScope,
          recipientId: targetId,
          templateId: activeTemplate.id,
          customMessage: showMessage ? customMessage : undefined,
          isTest: sendTestMode,
          testMobile: sendTestMode ? sendTestMobile.trim() : undefined,
          forceResend: true,
        }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(json.message || "Birthday wish dispatched!");
        setSendModalOpen(false);
      } else {
        toast.error(json?.message || json?.error || "Dispatch failed.");
      }
    } finally {
      setSendingNow(false);
    }
  };

  const openCreateModal = () => {
    setEditingTpl(null);
    setCreatingNew(true);
    setFormName("");
    setFormDesc("");
    setFormScope("STUDENT");
    setFormThemeKey("CUSTOM");
    setFormCategory("Custom Theme");
    setFormOrientation("LANDSCAPE");
    setFormPriority(templates.length + 1);
    setFormArtworkUrl("");
  };

  const openEditModal = (t: BirthdayTemplateDto) => {
    setCreatingNew(false);
    setEditingTpl(t);
    setFormName(t.name);
    setFormDesc(t.description || "");
    setFormScope(t.recipientScope);
    setFormThemeKey(t.themeKey);
    setFormCategory(t.categoryLabel);
    setFormOrientation(t.orientation);
    setFormPriority(t.priority);
    setFormArtworkUrl(t.artworkUrl || "");
  };

  const handleArtworkFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingArtwork(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("File read failed"));
        reader.readAsDataURL(file);
      });
      const res = await fetch("/api/school/birthday/templates/artwork", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl, fileName: file.name }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && json.artworkUrl) {
        setFormArtworkUrl(json.artworkUrl);
        toast.success("Custom background uploaded (original aspect ratio preserved)!");
      } else {
        toast.error(json?.message || "Upload failed.");
      }
    } finally {
      setUploadingArtwork(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTpl(true);
    try {
      const payload = {
        name: formName,
        description: formDesc,
        recipientScope: formScope,
        themeKey: formThemeKey,
        categoryLabel: formCategory,
        orientation: formOrientation,
        priority: formPriority,
        artworkUrl: formArtworkUrl || null,
        preserveAspect: true,
      };
      const url = editingTpl
        ? `/api/school/birthday/templates/${editingTpl.id}`
        : "/api/school/birthday/templates";
      const res = await fetch(url, {
        method: editingTpl ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        toast.success(editingTpl ? "Template updated!" : "New template created!");
        setCreatingNew(false);
        setEditingTpl(null);
        void loadStudioData();
      } else {
        toast.error(json?.message || "Save failed.");
      }
    } finally {
      setSavingTpl(false);
    }
  };

  const handleDuplicate = async (t: BirthdayTemplateDto) => {
    const res = await fetch(`/api/school/birthday/templates/${t.id}/duplicate`, {
      method: "POST",
    });
    if (res.ok) {
      toast.success(`Duplicated "${t.name}"`);
      void loadStudioData();
    }
  };

  const handleToggleActive = async (t: BirthdayTemplateDto) => {
    const res = await fetch(`/api/school/birthday/templates/${t.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !t.isActive }),
    });
    if (res.ok) {
      toast.success(`${t.name} ${!t.isActive ? "activated" : "deactivated"}`);
      void loadStudioData();
    }
  };

  const handleDelete = async (t: BirthdayTemplateDto) => {
    const res = await fetch(`/api/school/birthday/templates/${t.id}`, {
      method: "DELETE",
    });
    const json = await res.json().catch(() => null);
    if (res.ok && json?.success) {
      toast.success("Template deleted.");
      void loadStudioData();
    } else {
      toast.error(json?.message || "Cannot delete template.");
    }
  };

  return (
    <div className="space-y-4 pb-10">
      <BirthdayNav />

      {/* Hero Header Bar Matching Reference */}
      <div className="rounded-2xl bg-linear-to-r from-[#0A1F54] via-[#1245A8] to-[#1D5EEB] px-5 py-4 text-white flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 border border-white/25 backdrop-blur-xs">
            <Palette className="h-5.5 w-5.5 text-amber-300" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight">
              Birthday Card Studio
            </h1>
            <p className="text-xs text-blue-100 font-medium">
              Create Beautiful Birthday Cards with Multiple Themes
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white text-slate-800 px-3.5 py-1.5 text-xs font-bold shadow-xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Live Preview
          </span>
          {allowCustomUpload ? (
            <button
              type="button"
              title="Create New Template"
              onClick={openCreateModal}
              className="uiverse-pill-btn uiverse-pill-sm bg-white hover:bg-blue-50 text-[#1245A8] text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <Plus className="h-3.5 w-3.5" />
              </span>
              <span className="uiverse-pill-label">Create Template</span>
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/25 px-3 py-1.5 text-[11px] font-semibold text-blue-100">
              Master Admin Managed Templates
            </span>
          )}
        </div>
      </div>

      {/* Top Section: Select Birthday Card Theme (4-Column Card Strip) */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Select Birthday Card Theme
            </h2>
            <span className="text-[11px] font-semibold text-slate-400">
              ({templates.length} active studio themes)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1 text-[11px] font-bold">
            {(
              [
                { id: "ALL", label: "All Themes" },
                { id: "PRINT", label: "Print Artworks" },
                { id: "CLASSIC", label: "Classic Crown" },
                { id: "STAFF", label: "Staff" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setThemeFilter(pill.id)}
                className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                  themeFilter === pill.id
                    ? "bg-[#103D8C] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-[#13203C] dark:text-slate-300"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {loading && templates.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-400">
            <Loader2 className="h-5 w-5 animate-spin mx-auto mb-1.5 text-blue-600" />
            Loading Birthday Card Studio themes...
          </div>
        ) : templates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#243456] bg-slate-50/70 dark:bg-[#13203C] py-10 px-4 text-center space-y-1.5">
            <Palette className="h-7 w-7 mx-auto text-slate-400" />
            <p className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
              No Birthday Templates Assigned Yet
            </p>
            <p className="text-[11px] text-slate-500 max-w-md mx-auto">
              Ask Master Admin to allocate placeholder birthday templates to your school from Master Admin → Birthday Control Center.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {templates
              .filter((t) => {
                if (themeFilter === "STAFF") return t.recipientScope === "STAFF";
                if (themeFilter === "CLASSIC") return t.themeKey.endsWith("_SVG");
                if (themeFilter === "PRINT")
                  return !t.themeKey.endsWith("_SVG") && t.recipientScope === "STUDENT";
                return true;
              })
              .map((tpl) => {
              const isSelected = activeTemplate?.id === tpl.id;
              return (
                <div
                  key={tpl.id}
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`group relative rounded-2xl border p-2.5 transition-all cursor-pointer bg-white dark:bg-[#111C35] ${
                    isSelected
                      ? "border-2 border-[#2563EB] shadow-md ring-2 ring-blue-500/15"
                      : "border-slate-200 dark:border-[#26375E] hover:border-blue-300 hover:shadow-sm"
                  } ${!tpl.isActive ? "opacity-60" : ""}`}
                >
                  {/* Thumbnail Frame (Shows full Portrait or Landscape card cleanly) */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl bg-slate-100/90 dark:bg-[#0B1222]">
                    {thumbnails[tpl.id] ? (
                      <img
                        src={thumbnails[tpl.id]}
                        alt={tpl.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Loader2 className="h-4 w-4 animate-spin text-blue-500" />
                      </div>
                    )}

                    {/* Top-Right Selected Checkmark Badge */}
                    {isSelected && (
                      <span className="absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full bg-[#2563EB] text-white shadow-md">
                        <Check className="h-3.5 w-3.5 stroke-[3]" />
                      </span>
                    )}

                    {/* Hover Quick Actions (Edit / Duplicate / Toggle / Delete) */}
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-2 left-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <button
                        type="button"
                        title="Edit Template"
                        onClick={() => openEditModal(tpl)}
                        className="uiverse-pill-btn uiverse-pill-sm bg-white/95 text-slate-700 hover:bg-blue-600 hover:text-white text-[11px] cursor-pointer"
                      >
                        <span className="uiverse-pill-icon">
                          <Pencil className="h-3 w-3" />
                        </span>
                        <span className="uiverse-pill-label">Edit</span>
                      </button>
                      <button
                        type="button"
                        title="Duplicate Template"
                        onClick={() => void handleDuplicate(tpl)}
                        className="uiverse-pill-btn uiverse-pill-sm bg-white/95 text-slate-700 hover:bg-blue-600 hover:text-white text-[11px] cursor-pointer"
                      >
                        <span className="uiverse-pill-icon">
                          <Copy className="h-3 w-3" />
                        </span>
                        <span className="uiverse-pill-label">Copy</span>
                      </button>
                      <button
                        type="button"
                        title={tpl.isActive ? "Deactivate" : "Activate"}
                        onClick={() => void handleToggleActive(tpl)}
                        className="uiverse-pill-btn uiverse-pill-sm bg-white/95 text-slate-700 hover:bg-emerald-600 hover:text-white text-[11px] cursor-pointer"
                      >
                        <span className="uiverse-pill-icon">
                          <Power className="h-3 w-3" />
                        </span>
                        <span className="uiverse-pill-label">
                          {tpl.isActive ? "Disable" : "Enable"}
                        </span>
                      </button>
                      {!tpl.isSystem && (
                        <button
                          type="button"
                          title="Delete Custom Template"
                          onClick={() => void handleDelete(tpl)}
                          className="uiverse-pill-btn uiverse-pill-sm bg-white/95 text-rose-600 hover:bg-rose-600 hover:text-white text-[11px] cursor-pointer"
                        >
                          <span className="uiverse-pill-icon">
                            <Trash2 className="h-3 w-3" />
                          </span>
                          <span className="uiverse-pill-label">Delete</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Card Footer Info Matching Reference */}
                  <div className="mt-2.5 flex items-center justify-between gap-2 px-0.5">
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                      {getDisplayCardTitle(tpl)}
                    </span>
                    <span className="shrink-0 rounded-md border border-slate-200 dark:border-[#2C3E66] bg-slate-50 dark:bg-[#0B1222] px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:text-slate-300">
                      {getThemeWingPill(tpl)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Split Grid: Left Preview Canvas + Right Options & Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 8 Columns: Preview Your Card */}
        <div className="lg:col-span-8 rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Preview Your Card
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              {/* Zoom Controls */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0B1222] divide-x divide-slate-200 dark:divide-[#26375E] text-xs font-bold">
                <button
                  type="button"
                  title="Zoom In"
                  onClick={() => setZoomPct((z) => Math.min(150, z + 15))}
                  className="p-1.5 hover:bg-slate-50 text-slate-600 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Zoom Out"
                  onClick={() => setZoomPct((z) => Math.max(60, z - 15))}
                  className="p-1.5 hover:bg-slate-50 text-slate-600 cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  title="Reset 100%"
                  onClick={() => setZoomPct(100)}
                  className="px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {zoomPct}%
                </button>
              </div>

              {/* Landscape / Portrait Quick Toggle */}
              <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0B1222] p-0.5 gap-0.5 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setOrientation("LANDSCAPE")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    orientation === "LANDSCAPE"
                      ? "bg-blue-50 text-[#2563EB] border border-blue-200"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <RectangleHorizontal className="h-3.5 w-3.5" />
                  Landscape
                </button>
                <button
                  type="button"
                  onClick={() => setOrientation("PORTRAIT")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                    orientation === "PORTRAIT"
                      ? "bg-blue-50 text-[#2563EB] border border-blue-200"
                      : "text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <RectangleVertical className="h-3.5 w-3.5" />
                  Portrait
                </button>
              </div>
            </div>
          </div>

          {/* Live PNG Canvas */}
          <div className="relative rounded-xl border border-slate-200/80 dark:border-[#253456] bg-[#F8FAFC] dark:bg-[#0B1222] min-h-[380px] max-h-[560px] overflow-auto flex items-center justify-center p-4">
            {loadingLivePreview && (
              <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-bold text-blue-600 shadow-xs">
                <Loader2 className="h-3 w-3 animate-spin" />
                Rendering...
              </div>
            )}

            {livePreviewPng ? (
              <img
                src={livePreviewPng}
                alt={activeTemplate?.name || "Birthday Card Preview"}
                style={{
                  transform: `scale(${zoomPct / 100})`,
                  transformOrigin: "center center",
                }}
                className="max-h-[480px] w-auto rounded-2xl shadow-lg border border-slate-200 transition-transform duration-200"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                Generating live PNG birthday card...
              </div>
            )}
          </div>
        </div>

        {/* Right 4 Columns: Template Options & Controls */}
        <div className="lg:col-span-4 rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-4 sm:p-5 shadow-xs space-y-4 text-xs">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Template Options &amp; Controls
          </h2>

          {/* Select Theme Dropdown */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Select Theme
            </label>
            <select
              value={activeTemplate?.id || ""}
              onChange={(e) => {
                const hit = templates.find((t) => t.id === e.target.value);
                if (hit) handleSelectTemplate(hit);
              }}
              className="w-full rounded-xl border border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0B1222] px-3 py-2 font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.recipientScope})
                </option>
              ))}
            </select>
          </div>

          {/* Preview Sample Recipient Selector */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Preview Recipient ({activeScope === "STAFF" ? "Staff" : "Student"})
            </label>
            <select
              value={selectedRecipientId}
              onChange={(e) => setSelectedRecipientId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0B1222] px-3 py-2 font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            >
              {recipientPool.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.admissionNo || r.employeeId})
                </option>
              ))}
            </select>
          </div>

          {/* Orientation Segmented Control */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Orientation
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setOrientation("PORTRAIT")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-bold transition-colors cursor-pointer ${
                  orientation === "PORTRAIT"
                    ? "border-[#2563EB] bg-blue-50/70 text-[#2563EB]"
                    : "border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200"
                }`}
              >
                <RectangleVertical className="h-3.5 w-3.5" />
                Portrait
              </button>
              <button
                type="button"
                onClick={() => setOrientation("LANDSCAPE")}
                className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 font-bold transition-colors cursor-pointer ${
                  orientation === "LANDSCAPE"
                    ? "border-[#2563EB] bg-blue-50/70 text-[#2563EB]"
                    : "border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0B1222] text-slate-700 dark:text-slate-200"
                }`}
              >
                <RectangleHorizontal className="h-3.5 w-3.5" />
                Landscape
              </button>
            </div>
          </div>

          {/* Custom Message Textarea */}
          <div>
            <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1.5">
              Custom Message
            </label>
            <textarea
              rows={3}
              value={customMessage}
              onChange={(e) => setCustomMessage(e.target.value)}
              className="w-full rounded-xl border border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0B1222] p-2.5 text-xs text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          {/* 4 Live Toggle Checkboxes */}
          <div className="grid grid-cols-2 gap-y-2.5 gap-x-2 pt-0.5 text-[11px] font-bold text-slate-700 dark:text-slate-200">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showMessage}
                onChange={(e) => setShowMessage(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              Add Custom Message
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showLogo}
                onChange={(e) => setShowLogo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              Include School Logo
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showPhoto}
                onChange={(e) => setShowPhoto(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              Include {activeScope === "STAFF" ? "Staff" : "Student"} Photo
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={showMeta}
                onChange={(e) => setShowMeta(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
              />
              Show Birthdate / Class
            </label>
          </div>

          {/* Bottom Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              title="Download Card PNG"
              disabled={downloading || !activeTemplate}
              onClick={() => void handleDownloadCard()}
              className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] hover:bg-slate-50 text-xs text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
            >
              <span className="uiverse-pill-icon">
                {downloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
              </span>
              <span className="uiverse-pill-label">Download Card</span>
            </button>

            <button
              type="button"
              title="Send Birthday Wish Now"
              disabled={!activeTemplate}
              onClick={() => setSendModalOpen(true)}
              className="uiverse-pill-btn uiverse-pill-sm bg-[#10B981] hover:bg-[#059669] text-xs text-white cursor-pointer disabled:opacity-50"
            >
              <span className="uiverse-pill-icon">
                <Send className="h-3.5 w-3.5" />
              </span>
              <span className="uiverse-pill-label">Send Now</span>
            </button>
          </div>

          <p className="text-center text-[11px] font-medium text-slate-400">
            Automatically queued for automated 6:00 AM dispatch
          </p>
        </div>
      </div>

      {/* Send Now Confirmation Modal */}
      {sendModalOpen && (
        <div
          onClick={() => setSendModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <form
            onSubmit={handleConfirmSendNow}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-5 shadow-2xl space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Send Birthday Card Now
              </h3>
              <button
                type="button"
                onClick={() => setSendModalOpen(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold mb-1">Recipient</label>
                <select
                  value={selectedRecipientId}
                  onChange={(e) => setSelectedRecipientId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                >
                  {recipientPool.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} ({r.admissionNo || r.employeeId})
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-2 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={sendTestMode}
                  onChange={(e) => setSendTestMode(e.target.checked)}
                />
                Send as safe test to a custom mobile number
              </label>

              {sendTestMode && (
                <input
                  type="text"
                  required
                  value={sendTestMobile}
                  onChange={(e) => setSendTestMobile(e.target.value)}
                  placeholder="Enter 10-digit test mobile number"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2"
                />
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                title="Cancel"
                onClick={() => setSendModalOpen(false)}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white text-slate-700 text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <X className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">Cancel</span>
              </button>
              <button
                type="submit"
                title="Dispatch Now"
                disabled={sendingNow}
                className="uiverse-pill-btn uiverse-pill-sm bg-[#10B981] hover:bg-[#059669] text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  {sendingNow ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Send className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Dispatch Now</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create / Edit Template Modal */}
      {(creatingNew || editingTpl) && (
        <div
          onClick={() => {
            setCreatingNew(false);
            setEditingTpl(null);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <form
            onSubmit={handleSaveTemplate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-5 shadow-2xl space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                {editingTpl ? `Edit Template — ${editingTpl.name}` : "Create New Birthday Template"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCreatingNew(false);
                  setEditingTpl(null);
                }}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Template Name *</label>
                <input
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Annual Gold Junior Card"
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Recipient Scope</label>
                <select
                  value={formScope}
                  onChange={(e) => setFormScope(e.target.value as "STUDENT" | "STAFF")}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                >
                  <option value="STUDENT">Student Template</option>
                  <option value="STAFF">Staff Template</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Base Theme Style</label>
                <select
                  value={formThemeKey}
                  onChange={(e) => setFormThemeKey(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                >
                  <option value="JUNIOR_CARTOON">Junior Cartoon (Print Artwork)</option>
                  <option value="ROYAL_BLUE_GOLD">Royal Blue &amp; Gold (Print Artwork)</option>
                  <option value="ROYAL_PURPLE">Royal Purple (Print Artwork)</option>
                  <option value="SCHOOL_LANDSCAPE">School Heritage (Print Artwork)</option>
                  <option value="JUNIOR_CARTOON_SVG">Junior Cartoon Meadow (Classic)</option>
                  <option value="ROYAL_BLUE_GOLD_SVG">Royal Blue Laurel Crown (Classic)</option>
                  <option value="ROYAL_PURPLE_SVG">Royal Purple Crown (Classic)</option>
                  <option value="SCHOOL_CLASSIC_SVG">School Heritage Bow (Classic)</option>
                  <option value="STAFF_LANDSCAPE">Staff Heritage Landscape</option>
                  <option value="STAFF_ROYAL_SVG">Staff Royal Navy Crown (Classic)</option>
                  <option value="CUSTOM">Custom Artwork Overlay</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Orientation</label>
                <select
                  value={formOrientation}
                  onChange={(e) =>
                    setFormOrientation(e.target.value as "PORTRAIT" | "LANDSCAPE")
                  }
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                >
                  <option value="PORTRAIT">Portrait (900×1200)</option>
                  <option value="LANDSCAPE">Landscape (1280×820)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold mb-1">Priority</label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={formPriority}
                  onChange={(e) => setFormPriority(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Category Badge</label>
                <input
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Description</label>
                <textarea
                  rows={2}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0B1222] px-3 py-2 text-xs"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block font-bold">
                  Custom Background Artwork (Original Proportions Preserved)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={artworkInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleArtworkFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    title="Upload Custom Artwork"
                    disabled={uploadingArtwork}
                    onClick={() => artworkInputRef.current?.click()}
                    className="uiverse-pill-btn uiverse-pill-sm border border-blue-200 bg-blue-50 text-blue-700 text-xs cursor-pointer"
                  >
                    <span className="uiverse-pill-icon">
                      {uploadingArtwork ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ImagePlus className="h-3.5 w-3.5" />
                      )}
                    </span>
                    <span className="uiverse-pill-label">Upload Artwork</span>
                  </button>
                  {formArtworkUrl && (
                    <button
                      type="button"
                      onClick={() => setFormArtworkUrl("")}
                      className="text-rose-600 font-bold underline cursor-pointer"
                    >
                      Remove Artwork
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                title="Save Template"
                disabled={savingTpl}
                className="uiverse-pill-btn uiverse-pill-sm bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  {savingTpl ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Save Template</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
