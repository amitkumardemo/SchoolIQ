"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  CloudUpload,
  Eye,
  Filter,
  FolderArchive,
  FolderOpen,
  IdCard,
  Image as ImageIcon,
  ImagePlus,
  Info,
  LayoutGrid,
  Lightbulb,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { StudentsNav } from "@/components/students/StudentsNav";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { resolveMediaSrc } from "@/lib/studentMappers";
import {
  autoMatchPhotosToStudents,
  compressPhotoForUpload,
  extractImagesFromFileList,
  extractImagesFromZipFile,
  isZipFileBuffer,
  type MatchedPhotoItem,
  type StudentMatchTarget,
} from "@/lib/studentPhotoZip";

type FilterTab = "ALL" | "MATCHED" | "UNMATCHED";

const METHOD_BADGE: Record<
  MatchedPhotoItem["matchMethod"],
  { label: string; cls: string }
> = {
  ADM_NO: {
    label: "Adm No Match",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
  },
  ROLL_NO: {
    label: "Roll No Match",
    cls: "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:border-teal-500/30",
  },
  NAME_CLASS: {
    label: "Class + Name",
    cls: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
  },
  NAME: {
    label: "Name Match",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30",
  },
  MANUAL: {
    label: "Manual Link",
    cls: "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/30",
  },
  AMBIGUOUS: {
    label: "Multiple Matches",
    cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
  },
  UNMATCHED: {
    label: "Select Student",
    cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30",
  },
};

const UPLOAD_CONCURRENCY = 5;
const DB_BATCH_SIZE = 150;

export const BulkPhotoUploadView: React.FC = () => {
  const toast = useToast();
  const zipInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const multiImgInputRef = useRef<HTMLInputElement | null>(null);

  const [students, setStudents] = useState<StudentMatchTarget[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [studentsError, setStudentsError] = useState<string | null>(null);

  const [archiveName, setArchiveName] = useState("");
  const [extracting, setExtracting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const [items, setItems] = useState<MatchedPhotoItem[]>([]);
  const [overwriteExisting, setOverwriteExisting] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>("ALL");
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [previewPhotoId, setPreviewPhotoId] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadStats, setUploadStats] = useState<{
    done: number;
    total: number;
    phase: "UPLOADING" | "SAVING";
  } | null>(null);
  const [resultSummary, setResultSummary] = useState<{
    updatedCount: number;
    failedCount: number;
    failedNames: string[];
    firstError?: string;
  } | null>(null);

  const fetchStudents = useCallback(async () => {
    setLoadingStudents(true);
    setStudentsError(null);
    try {
      const res = await fetch("/api/school/students", { cache: "no-store" });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success && Array.isArray(json.students)) {
        const mapped: StudentMatchTarget[] = json.students.map(
          (s: Record<string, unknown>) => ({
            id: String(s.id ?? ""),
            admissionNo: String(s.admissionNo ?? ""),
            rollNo: s.rollNo ? String(s.rollNo) : null,
            name: String(
              s.name || `${String(s.firstName ?? "")} ${String(s.lastName ?? "")}`
            ).trim(),
            className: String(s.className ?? ""),
            sectionName: String(s.sectionName ?? ""),
            photoUrl: typeof s.photoUrl === "string" ? s.photoUrl : null,
          })
        );
        setStudents(mapped);
        if (mapped.length > 0) {
          setItems((prev) => {
            if (prev.length === 0) return prev;
            const reMatched = autoMatchPhotosToStudents(prev, mapped);
            return prev.map((existing, idx) =>
              existing.matchMethod === "MANUAL" && existing.studentId
                ? existing
                : reMatched[idx] ?? existing
            );
          });
        }
      } else {
        setStudentsError(
          json?.error ||
            json?.message ||
            `Students list load nahi hui (HTTP ${res.status})`
        );
      }
    } catch (err: unknown) {
      setStudentsError(
        err instanceof Error
          ? err.message
          : "Backend / database connection fail hua."
      );
    } finally {
      setLoadingStudents(false);
    }
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void fetchStudents();
    });
    return () => cancelAnimationFrame(raf);
  }, [fetchStudents]);

  // Revoke object URLs on reset/unmount
  const revokeItemUrls = (list: MatchedPhotoItem[]) => {
    for (const item of list) {
      if (item.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(item.previewUrl);
      }
    }
  };

  useEffect(() => {
    return () => {
      revokeItemUrls(items);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const studentById = useMemo(
    () => new Map(students.map((s) => [s.id, s])),
    [students]
  );

  const sortedStudentOptions = useMemo(
    () =>
      [...students].sort((a, b) => {
        const clsCmp = a.className.localeCompare(b.className, undefined, { numeric: true });
        if (clsCmp !== 0) return clsCmp;
        return a.name.localeCompare(b.name);
      }),
    [students]
  );

  const processSelectedFiles = async (fileList: File[]) => {
    if (fileList.length === 0) return;
    setExtracting(true);
    setResultSummary(null);
    revokeItemUrls(items);
    setItems([]);

    try {
      const extracted = [];
      let label = "";

      for (const file of fileList) {
        const lower = file.name.toLowerCase();
        if (lower.endsWith(".zip")) {
          const bufHead = await file.slice(0, 4).arrayBuffer();
          if (isZipFileBuffer(bufHead)) {
            const imgs = await extractImagesFromZipFile(file);
            extracted.push(...imgs);
            label = file.name;
            continue;
          }
        }
        extracted.push(...extractImagesFromFileList([file]));
        if (!label) {
          label =
            fileList.length === 1
              ? file.name
              : `${fileList.length} selected photo file(s)`;
        }
      }

      if (extracted.length === 0) {
        toast.warning(
          "Is ZIP/selection me koi valid .jpg, .png ya .webp photo nahi mili."
        );
        setArchiveName("");
        return;
      }

      const matched = autoMatchPhotosToStudents(extracted, students);
      setArchiveName(label);
      setItems(matched);

      if (students.length === 0) {
        toast.warning(
          `${extracted.length} photos extract ho gayi, lekin abhi students list load nahi hui hai.`
        );
      } else {
        const matchedCount = matched.filter((m) => Boolean(m.studentId)).length;
        toast.success(
          `${extracted.length} photos extracted · ${matchedCount} auto-matched!`
        );
      }
    } catch (err: unknown) {
      toast.error(
        err instanceof Error ? err.message : "ZIP / Photo files read karne me error aaya."
      );
    } finally {
      setExtracting(false);
    }
  };

  const handleZipChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    void processSelectedFiles(files);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files ? Array.from(e.dataTransfer.files) : [];
    void processSelectedFiles(files);
  };

  const handleReset = () => {
    revokeItemUrls(items);
    setItems([]);
    setArchiveName("");
    setResultSummary(null);
    setUploadStats(null);
    setSearchQuery("");
    setFilterTab("ALL");
    setSelectedClassFilter("ALL");
    setPreviewPhotoId(null);
    if (zipInputRef.current) zipInputRef.current.value = "";
    if (folderInputRef.current) folderInputRef.current.value = "";
    if (multiImgInputRef.current) multiImgInputRef.current.value = "";
  };

  const handleManualAssign = (photoId: string, studentId: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== photoId) return item;
        if (!studentId) {
          return { ...item, studentId: null, matchMethod: "UNMATCHED" };
        }
        return { ...item, studentId, matchMethod: "MANUAL" };
      })
    );
  };

  const handleRemoveItem = (photoId: string) => {
    setItems((prev) => {
      const target = prev.find((i) => i.id === photoId);
      if (target && target.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((i) => i.id !== photoId);
    });
  };

  const counts = useMemo(() => {
    let matched = 0;
    let unmatched = 0;
    let readyToUpload = 0;
    let skippedExisting = 0;
    const seenStudents = new Set<string>();

    for (const item of items) {
      if (item.studentId) {
        matched += 1;
        const stu = studentById.get(item.studentId);
        const hasPhoto = Boolean(stu?.photoUrl);
        if (!overwriteExisting && hasPhoto) {
          skippedExisting += 1;
        } else if (!seenStudents.has(item.studentId)) {
          seenStudents.add(item.studentId);
          readyToUpload += 1;
        }
      } else {
        unmatched += 1;
      }
    }

    return {
      total: items.length,
      matched,
      unmatched,
      readyToUpload,
      skippedExisting,
    };
  }, [items, studentById, overwriteExisting]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (!item.studentId) continue;
      const stu = studentById.get(item.studentId);
      if (stu?.className) set.add(stu.className);
    }
    return Array.from(set).sort((a, b) =>
      a.localeCompare(b, undefined, { numeric: true })
    );
  }, [items, studentById]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterTab === "MATCHED" && !item.studentId) return false;
      if (filterTab === "UNMATCHED" && item.studentId) return false;
      const stu = item.studentId ? studentById.get(item.studentId) : undefined;
      if (selectedClassFilter !== "ALL") {
        if (!stu || stu.className !== selectedClassFilter) return false;
      }
      if (!q) return true;
      return [
        item.fileName,
        item.folderHint,
        stu?.name,
        stu?.admissionNo,
        stu?.className,
        stu?.sectionName,
      ]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [items, filterTab, selectedClassFilter, searchQuery, studentById]);

  const previewItem = useMemo(
    () => (previewPhotoId ? items.find((i) => i.id === previewPhotoId) ?? null : null),
    [items, previewPhotoId]
  );
  const previewMatchedStudent = previewItem?.studentId
    ? studentById.get(previewItem.studentId)
    : undefined;

  const handleUploadMatchedPhotos = async () => {
    // Build deduplicated upload queue (1 photo per matched student)
    const queue: Array<{ item: MatchedPhotoItem; studentId: string }> = [];
    const seen = new Set<string>();

    for (const item of items) {
      if (!item.studentId || seen.has(item.studentId)) continue;
      const stu = studentById.get(item.studentId);
      if (!overwriteExisting && stu?.photoUrl) continue;
      seen.add(item.studentId);
      queue.push({ item, studentId: item.studentId });
    }

    if (queue.length === 0) {
      toast.warning("Koi valid matched student photo upload ke liye ready nahi hai.");
      return;
    }

    setUploading(true);
    setResultSummary(null);
    setUploadStats({ done: 0, total: queue.length, phase: "UPLOADING" });

    const uploadedPairs: Array<{ studentId: string; photoUrl: string }> = [];
    const failedNames: string[] = [];
    let firstError: string | undefined;
    let completedCount = 0;

    // Upload files concurrently (5 workers)
    let cursor = 0;
    const worker = async () => {
      while (true) {
        const idx = cursor;
        cursor += 1;
        if (idx >= queue.length) break;

        const { item, studentId } = queue[idx];
        try {
          const optimizedFile = await compressPhotoForUpload(item.file);
          const form = new FormData();
          form.append("file", optimizedFile);
          form.append("folder", "student-photos");

          const upRes = await fetch("/api/upload", {
            method: "POST",
            body: form,
          });
          const upJson = await upRes.json().catch(() => null);
          if (!upRes.ok || !upJson?.success || !upJson?.url) {
            failedNames.push(item.fileName);
            if (!firstError) {
              firstError =
                upJson?.error ||
                upJson?.message ||
                `Image upload failed (HTTP ${upRes.status})`;
            }
          } else {
            uploadedPairs.push({ studentId, photoUrl: upJson.url });
          }
        } catch (err: unknown) {
          failedNames.push(item.fileName);
          if (!firstError && err instanceof Error) {
            firstError = err.message;
          }
        } finally {
          completedCount += 1;
          setUploadStats({
            done: completedCount,
            total: queue.length,
            phase: "UPLOADING",
          });
        }
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(UPLOAD_CONCURRENCY, queue.length) }, () => worker())
    );

    // Commit photoUrl updates to PostgreSQL in clean chunks
    setUploadStats({
      done: queue.length,
      total: queue.length,
      phase: "SAVING",
    });

    let updatedCount = 0;
    for (let i = 0; i < uploadedPairs.length; i += DB_BATCH_SIZE) {
      const slice = uploadedPairs.slice(i, i + DB_BATCH_SIZE);
      try {
        const saveRes = await fetch("/api/school/students/bulk-photos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ updates: slice }),
        });
        const saveJson = await saveRes.json().catch(() => null);
        if (saveRes.ok && saveJson?.success) {
          updatedCount += saveJson.updatedCount || 0;
        } else {
          failedNames.push(`DB Batch ${Math.floor(i / DB_BATCH_SIZE) + 1}`);
          if (!firstError) {
            firstError =
              saveJson?.error ||
              saveJson?.message ||
              `Database save failed (HTTP ${saveRes.status})`;
          }
        }
      } catch (err: unknown) {
        failedNames.push(`DB Batch ${Math.floor(i / DB_BATCH_SIZE) + 1}`);
        if (!firstError && err instanceof Error) {
          firstError = err.message;
        }
      }
    }

    setUploading(false);
    setUploadStats(null);
    setResultSummary({
      updatedCount,
      failedCount: failedNames.length,
      failedNames,
      firstError,
    });

    void fetchStudents();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("schooliq_students_updated"));
    }
    if (updatedCount === 0) {
      toast.error(
        firstError
          ? `Photos save nahi ho payi: ${firstError}`
          : "Koi bhi photo save nahi hui. Kripya retry karein."
      );
    } else if (failedNames.length > 0) {
      toast.warning(
        `${updatedCount} photo(s) save hui, ${failedNames.length} fail hui.`
      );
    } else {
      toast.success(`Successfully saved photos for ${updatedCount} student(s)!`);
    }
  };

  const progressPct = uploadStats
    ? Math.round((uploadStats.done / Math.max(1, uploadStats.total)) * 100)
    : 0;

  return (
    <div className="space-y-4 pb-10">
      <StudentsNav />

      {/* Enterprise Navy-to-Royal-Blue Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-linear-to-r from-[#0A2558] via-[#123D8A] to-[#1D4ED8] px-5 py-4 sm:px-7 sm:py-5 shadow-md border border-blue-900/30">
        {/* Subtle decorative campus architectural grid & glow on right */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-25"
        >
          <svg
            viewBox="0 0 420 140"
            className="h-full w-full object-cover"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="campusGlow" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.35" />
                <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <circle cx="340" cy="25" r="95" fill="url(#campusGlow)" />
            <g fill="#FFFFFF" fillOpacity="0.16">
              <rect x="210" y="54" width="175" height="86" rx="4" />
              <rect x="268" y="34" width="60" height="106" rx="3" />
              <polygon points="262,34 298,14 334,34" />
              <rect x="225" y="68" width="12" height="16" rx="1.5" />
              <rect x="245" y="68" width="12" height="16" rx="1.5" />
              <rect x="342" y="68" width="12" height="16" rx="1.5" />
              <rect x="362" y="68" width="12" height="16" rx="1.5" />
              <rect x="225" y="94" width="12" height="16" rx="1.5" />
              <rect x="245" y="94" width="12" height="16" rx="1.5" />
              <rect x="342" y="94" width="12" height="16" rx="1.5" />
              <rect x="362" y="94" width="12" height="16" rx="1.5" />
              <rect x="286" y="52" width="24" height="22" rx="12" />
              <rect x="289" y="90" width="18" height="50" rx="2" />
            </g>
          </svg>
        </div>

        <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 sm:gap-4">
            <div className="flex h-12 w-12 sm:h-13 sm:w-13 shrink-0 items-center justify-center rounded-2xl bg-blue-500/35 border border-white/25 backdrop-blur-md shadow-inner text-white">
              <Camera className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>
            <div>
              <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight text-white">
                Bulk Student Photo Upload
              </h1>
              <p className="text-xs sm:text-sm text-blue-100/90 font-medium mt-0.5">
                Upload multiple student photos quickly and easily
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 border border-white/25 backdrop-blur-md px-3 py-1.5 text-xs font-bold text-white">
              {loadingStudents ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Loading Students...
                </>
              ) : (
                <>
                  <span className="h-2 w-2 rounded-full bg-emerald-400" />
                  {students.length} Students Ready
                </>
              )}
            </span>

            <Button
              href="/students/id-cards"
              variant="outline"
              size="sm"
              leftIcon={<IdCard className="h-4 w-4" />}
              className="bg-white/15 hover:bg-white/25 border-white/25 text-white hover:text-white dark:bg-white/15 dark:hover:bg-white/25 dark:border-white/25 dark:text-white"
            >
              ID Cards
            </Button>
            <Button
              href="/students"
              variant="outline"
              size="sm"
              leftIcon={<Users className="h-4 w-4" />}
              className="bg-white/15 hover:bg-white/25 border-white/25 text-white hover:text-white dark:bg-white/15 dark:hover:bg-white/25 dark:border-white/25 dark:text-white"
            >
              Directory
            </Button>
          </div>
        </div>
      </div>

      {/* Student Load Error Banner (if DB/API fails) */}
      {(studentsError || (!loadingStudents && students.length === 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/90 dark:bg-rose-500/10 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 shadow-xs">
          <div className="flex items-center gap-2.5 font-semibold">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
            <span>
              {studentsError ||
                "Koi student record load nahi hua (isliye auto-match 0 aa sakta hai)."}
            </span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchStudents()}
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
          >
            Retry Load Students
          </Button>
        </div>
      )}

      {/* Upload Dropzone + Important Instructions Panel */}
      <div className="rounded-2xl border border-slate-200/90 dark:border-[#243456] bg-white dark:bg-[#0F172A] p-3.5 sm:p-4 shadow-sm">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`grid grid-cols-1 lg:grid-cols-12 items-center gap-5 rounded-2xl border-2 border-dashed p-4 sm:p-5 transition-all ${
            isDragging
              ? "border-blue-500 bg-blue-50/80 dark:bg-blue-500/15 scale-[1.003]"
              : "border-blue-300/80 dark:border-[#2B3F6B] bg-slate-50/60 dark:bg-[#0B1222]/80"
          }`}
        >
          {/* Hidden Inputs */}
          <input
            ref={zipInputRef}
            type="file"
            accept=".zip,application/zip,application/x-zip-compressed,.jpg,.jpeg,.png,.webp,image/*"
            multiple
            onChange={handleZipChange}
            className="hidden"
          />
          <input
            ref={folderInputRef}
            type="file"
            {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
            multiple
            onChange={handleZipChange}
            className="hidden"
          />
          <input
            ref={multiImgInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleZipChange}
            className="hidden"
          />

          {/* Left Layered Photo Card Illustration */}
          <div className="hidden lg:flex lg:col-span-3 items-center justify-center border-r border-slate-200/80 dark:border-[#253456] pr-4">
            <div className="relative h-28 w-36 flex items-center justify-center">
              <div className="absolute -left-1 top-2 h-22 w-26 -rotate-12 rounded-2xl bg-blue-100/80 dark:bg-blue-950/60 border border-blue-200/80 dark:border-blue-700/40 shadow-xs" />
              <div className="absolute left-3 top-1 h-22 w-26 rotate-6 rounded-2xl bg-sky-100/80 dark:bg-slate-800 border border-sky-200/80 dark:border-slate-700 shadow-xs" />
              <div className="relative flex h-24 w-28 flex-col items-center justify-center rounded-2xl bg-white dark:bg-[#16223F] border-2 border-blue-200 dark:border-blue-500/40 shadow-md">
                {extracting ? (
                  <Loader2 className="h-9 w-9 text-blue-600 animate-spin" />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-300">
                    <ImageIcon className="h-7 w-7" />
                  </div>
                )}
                <span className="mt-1.5 text-[10px] font-bold text-slate-500 dark:text-slate-300">
                  {extracting ? "Extracting..." : "ZIP / Portraits"}
                </span>
              </div>
              <div className="absolute -right-1 bottom-1 flex h-9 w-9 items-center justify-center rounded-full bg-linear-to-br from-blue-600 to-indigo-600 text-white shadow-md ring-4 ring-white dark:ring-[#0B1222]">
                <CloudUpload className="h-4.5 w-4.5" />
              </div>
            </div>
          </div>

          {/* Center Drop Prompt & Choose Files CTA */}
          <div className="lg:col-span-5 flex flex-col items-center text-center space-y-2.5">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                {extracting
                  ? "ZIP archive se photos extract aur match ho rahi hain..."
                  : "Drag & Drop Photos Here"}
              </h2>
              <p className="text-xs font-semibold text-slate-400 mt-0.5">or</p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                title="Choose Files / ZIP"
                aria-label="Choose Files / ZIP"
                disabled={extracting}
                onClick={() => zipInputRef.current?.click()}
                className="uiverse-pill-btn uiverse-pill-lg bg-linear-to-r from-[#2563EB] to-[#1D4ED8] hover:from-[#1D4ED8] hover:to-[#1E40AF] text-white text-xs sm:text-sm cursor-pointer disabled:opacity-60"
              >
                <span className="uiverse-pill-icon">
                  {extracting ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" />
                  ) : (
                    <FolderArchive className="h-4.5 w-4.5" />
                  )}
                </span>
                <span className="uiverse-pill-label">Choose Files / ZIP</span>
              </button>

              <button
                type="button"
                title="Select Folder"
                aria-label="Select Folder"
                disabled={extracting}
                onClick={() => folderInputRef.current?.click()}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] hover:bg-slate-100 dark:hover:bg-[#1A294A] text-xs text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-60"
              >
                <span className="uiverse-pill-icon">
                  <FolderOpen className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                </span>
                <span className="uiverse-pill-label">Select Folder</span>
              </button>

              <button
                type="button"
                title="Select Multiple Photos"
                aria-label="Select Multiple Photos"
                disabled={extracting}
                onClick={() => multiImgInputRef.current?.click()}
                className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] hover:bg-slate-100 dark:hover:bg-[#1A294A] text-xs text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-60"
              >
                <span className="uiverse-pill-icon">
                  <ImagePlus className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                </span>
                <span className="uiverse-pill-label">Select Photos</span>
              </button>
            </div>

            <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Supports: <span className="font-semibold text-slate-700 dark:text-slate-300">.zip, .jpg, .jpeg, .png, .webp</span> · Auto-compressed for fast upload
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {archiveName && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-500/30 px-3 py-1 text-[11px] font-bold text-blue-700 dark:text-blue-300">
                  Loaded: {archiveName}
                </span>
              )}

              <label className="inline-flex items-center gap-2 text-[11px] font-bold text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={overwriteExisting}
                  onChange={(e) => setOverwriteExisting(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                Replace existing photos
              </label>
            </div>
          </div>

          {/* Right Important Instructions Box */}
          <div className="lg:col-span-4 rounded-2xl border border-blue-200/80 dark:border-blue-500/25 bg-linear-to-br from-[#F0F6FF] to-[#E6F0FF] dark:from-[#132240] dark:to-[#0F1B33] p-4 shadow-xs">
            <div className="flex items-center gap-2 mb-2.5">
              <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300">
                <Lightbulb className="h-3.5 w-3.5" />
              </span>
              <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white">
                Important Instructions
              </h3>
            </div>
            <ul className="space-y-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>Use a `.zip` archive, extracted folder, or multiple images</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>File names match Adm No / Roll No / Name (`547.jpg`, `3rd/MARS/Name.jpg`)</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>Supported formats: JPG, JPEG, PNG, WEBP</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>Ensure clear and recent student portrait photos</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Extracted & Matched Stats + Controls */}
      {items.length > 0 && (
        <div className="space-y-4">
          {/* 4 Pastel Wave Stat Cards */}
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3.5">
            <div className="relative overflow-hidden rounded-2xl border border-blue-200/80 dark:border-blue-500/25 bg-linear-to-r from-white via-[#F4F8FF] to-[#E5F0FF] dark:from-[#0F172A] dark:to-[#132544] p-4 shadow-xs">
              <div className="pointer-events-none absolute -right-4 -bottom-6 h-24 w-24 rounded-full bg-blue-500/10" />
              <div className="relative flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-blue-500 to-blue-600 text-white shadow-sm">
                  <ImageIcon className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                    {counts.total}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-300">
                    Total Photos Extracted
                  </div>
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-emerald-200/80 dark:border-emerald-500/25 bg-linear-to-r from-white via-[#F2FBF6] to-[#E0F7EC] dark:from-[#0F172A] dark:to-[#112A24] p-4 shadow-xs">
              <div className="pointer-events-none absolute -right-4 -bottom-6 h-24 w-24 rounded-full bg-emerald-500/10" />
              <div className="relative flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-emerald-500 to-green-600 text-white shadow-sm">
                  <Check className="h-5 w-5 stroke-[3]" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                    {counts.matched}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-300">
                    Matched Students
                  </div>
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-amber-200/80 dark:border-amber-500/25 bg-linear-to-r from-white via-[#FFF9F0] to-[#FEF0DA] dark:from-[#0F172A] dark:to-[#2B2113] p-4 shadow-xs">
              <div className="pointer-events-none absolute -right-4 -bottom-6 h-24 w-24 rounded-full bg-amber-500/10" />
              <div className="relative flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-linear-to-br from-amber-500 to-orange-500 text-white shadow-sm">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-amber-700 dark:text-amber-300 leading-none">
                    {counts.unmatched}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-300">
                    Needs Review
                  </div>
                </div>
              </div>
            </div>

            <div className="relative overflow-hidden rounded-2xl border border-violet-200/80 dark:border-violet-500/25 bg-linear-to-r from-white via-[#F7F5FF] to-[#ECE7FF] dark:from-[#0F172A] dark:to-[#22193E] p-4 shadow-xs">
              <div className="pointer-events-none absolute -right-4 -bottom-6 h-24 w-24 rounded-full bg-violet-500/10" />
              <div className="relative flex items-center gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-violet-500 to-indigo-600 text-white shadow-sm">
                  <CloudUpload className="h-5 w-5" />
                </div>
                <div>
                  <div className="text-2xl font-extrabold text-slate-900 dark:text-white leading-none">
                    {counts.readyToUpload}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-slate-500 dark:text-slate-300">
                    Ready to Upload
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Filter Pills + Search + Class Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex flex-wrap items-center gap-2">
              <button
                type="button"
                title={`All (${counts.total})`}
                aria-label={`All (${counts.total})`}
                onClick={() => setFilterTab("ALL")}
                className={`uiverse-pill-btn uiverse-pill-sm text-xs cursor-pointer border ${
                  filterTab === "ALL"
                    ? "bg-[#2563EB] text-white border-[#2563EB]"
                    : "bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#253456] hover:bg-slate-50"
                }`}
              >
                <span className="uiverse-pill-icon">
                  <LayoutGrid className="h-3.5 w-3.5" />
                </span>
                <span className="uiverse-pill-label">All ({counts.total})</span>
              </button>

              <button
                type="button"
                title={`Matched (${counts.matched})`}
                aria-label={`Matched (${counts.matched})`}
                onClick={() => setFilterTab("MATCHED")}
                className={`uiverse-pill-btn uiverse-pill-sm text-xs cursor-pointer border ${
                  filterTab === "MATCHED"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#253456] hover:bg-emerald-50/60"
                }`}
              >
                <span className="uiverse-pill-icon">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${
                      filterTab === "MATCHED" ? "text-white" : "text-emerald-600"
                    }`}
                  />
                </span>
                <span className="uiverse-pill-label">Matched ({counts.matched})</span>
              </button>

              <button
                type="button"
                title={`Unmatched (${counts.unmatched})`}
                aria-label={`Unmatched (${counts.unmatched})`}
                onClick={() => setFilterTab("UNMATCHED")}
                className={`uiverse-pill-btn uiverse-pill-sm text-xs cursor-pointer border ${
                  filterTab === "UNMATCHED"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-white dark:bg-[#0F172A] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-[#253456] hover:bg-rose-50/60"
                }`}
              >
                <span className="uiverse-pill-icon">
                  <AlertTriangle
                    className={`h-3.5 w-3.5 ${
                      filterTab === "UNMATCHED" ? "text-white" : "text-rose-600"
                    }`}
                  />
                </span>
                <span className="uiverse-pill-label">Unmatched ({counts.unmatched})</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
              <div className="relative flex-1 sm:w-64">
                <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by Name or Admission No..."
                  className="w-full rounded-full border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0F172A] pl-9 pr-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 shadow-xs focus:border-blue-500 focus:outline-none"
                />
              </div>

              <div className="relative">
                <Filter className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={selectedClassFilter}
                  onChange={(e) => setSelectedClassFilter(e.target.value)}
                  aria-label="Filter by Class"
                  className="rounded-full border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#0F172A] pl-8 pr-6 py-2 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-xs focus:border-blue-500 focus:outline-none cursor-pointer"
                >
                  <option value="ALL">Filter: All Classes</option>
                  {availableClasses.map((cls) => (
                    <option key={cls} value={cls}>
                      Class: {cls}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* 5-Column Clean Student Photo Cards Container */}
          <Card className="border-slate-200/90 dark:border-[#243456] shadow-sm">
            <CardContent className="p-3.5 sm:p-4 space-y-3">
              {filteredItems.length === 0 ? (
                <div className="py-10 text-center text-xs font-semibold text-slate-400">
                  Koi photo is filter/search criteria se match nahi hui.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 max-h-[560px] overflow-auto pr-1">
                  {filteredItems.slice(0, 150).map((item) => {
                    const matchedStudent = item.studentId
                      ? studentById.get(item.studentId)
                      : undefined;
                    const badge = METHOD_BADGE[item.matchMethod];
                    const isMatched = Boolean(matchedStudent);

                    return (
                      <div
                        key={item.id}
                        className={`group relative flex flex-col justify-between gap-2 rounded-2xl border p-2.5 transition-all hover:shadow-md ${
                          isMatched
                            ? "border-slate-200/90 dark:border-[#26375E] bg-white dark:bg-[#111C35] hover:border-blue-300 dark:hover:border-blue-500/50"
                            : "border-amber-200/90 dark:border-amber-500/35 bg-amber-50/30 dark:bg-amber-950/20"
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {/* Portrait Thumbnail */}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.previewUrl}
                            alt={matchedStudent?.name || item.fileName}
                            className="h-[76px] w-[64px] rounded-xl object-cover border border-slate-200 dark:border-[#2C3E66] shrink-0 bg-slate-100"
                          />

                          {/* Student Match Details */}
                          <div className="min-w-0 flex-1 flex flex-col justify-between min-h-[76px]">
                            <div>
                              <div className="flex items-center justify-between gap-1">
                                {isMatched ? (
                                  <span
                                    title={badge.label}
                                    className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200/80 dark:border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300"
                                  >
                                    <span className="flex h-3 w-3 items-center justify-center rounded-full bg-emerald-500 text-white">
                                      <Check className="h-2 w-2 stroke-[3.5]" />
                                    </span>
                                    Matched
                                  </span>
                                ) : (
                                  <span
                                    className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                                  >
                                    {badge.label}
                                  </span>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(item.id)}
                                  title="Remove photo"
                                  className="opacity-60 group-hover:opacity-100 text-slate-400 hover:text-rose-600 p-0.5 cursor-pointer transition-opacity"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>

                              <p
                                title={matchedStudent?.name || item.fileName}
                                className="mt-1 text-xs font-extrabold text-slate-900 dark:text-white truncate uppercase"
                              >
                                {matchedStudent?.name || item.fileName}
                              </p>

                              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                                {matchedStudent
                                  ? `(${matchedStudent.admissionNo})`
                                  : item.folderHint || "Click below to link student"}
                              </p>
                            </div>

                            {matchedStudent && (
                              <div className="mt-1 flex items-center justify-between gap-1.5">
                                <span className="truncate rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-100 dark:border-blue-500/25 px-2 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                                  {matchedStudent.className}-{matchedStudent.sectionName}
                                </span>

                                <button
                                  type="button"
                                  onClick={() => setPreviewPhotoId(item.id)}
                                  title="Preview & edit match"
                                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-500/20 text-blue-600 dark:text-blue-300 hover:bg-blue-600 hover:text-white transition-colors cursor-pointer"
                                >
                                  <Eye className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Inline selector only on unmatched/ambiguous cards so fixing them takes 1 click */}
                        {!matchedStudent && (
                          <div className="flex items-center gap-1.5">
                            <select
                              value={item.studentId || ""}
                              onChange={(e) => handleManualAssign(item.id, e.target.value)}
                              className="w-full rounded-lg border border-amber-300/80 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] px-2 py-1 text-[11px] font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                            >
                              <option value="">-- Select Student --</option>
                              {item.candidateIds.length > 0 && (
                                <optgroup label="Suggested Matches">
                                  {item.candidateIds.map((cid) => {
                                    const cs = studentById.get(cid);
                                    if (!cs) return null;
                                    return (
                                      <option key={`cand-${cid}`} value={cs.id}>
                                        [{cs.admissionNo}] {cs.name} ({cs.className}-{cs.sectionName})
                                      </option>
                                    );
                                  })}
                                </optgroup>
                              )}
                              <optgroup label="All Students">
                                {sortedStudentOptions.map((s) => (
                                  <option key={s.id} value={s.id}>
                                    [{s.admissionNo}] {s.name} ({s.className}-{s.sectionName})
                                  </option>
                                ))}
                              </optgroup>
                            </select>
                            <button
                              type="button"
                              onClick={() => setPreviewPhotoId(item.id)}
                              title="Zoom photo"
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-[#131F38] border border-slate-200 dark:border-[#2C3E66] text-blue-600 hover:bg-blue-50 cursor-pointer"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {filteredItems.length > 150 && (
                <p className="text-[11px] font-semibold text-slate-400 text-center">
                  Showing first 150 of {filteredItems.length} photos in preview grid — upload button will process all {counts.readyToUpload} matched photos.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Bottom Docked Progress & Action Bar */}
          <div className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 dark:border-[#26375E] bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md px-4 py-3 shadow-lg">
            <button
              type="button"
              title="Reset Photos"
              aria-label="Reset Photos"
              onClick={handleReset}
              disabled={uploading}
              className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 dark:border-[#2C3E66] bg-white dark:bg-[#131F38] hover:bg-slate-50 dark:hover:bg-[#1A294A] text-xs text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
            >
              <span className="uiverse-pill-icon">
                <RotateCcw className="h-3.5 w-3.5" />
              </span>
              <span className="uiverse-pill-label">Reset</span>
            </button>

            <div className="flex-1 min-w-[220px] rounded-2xl border border-slate-200/80 dark:border-[#253456] bg-slate-50/90 dark:bg-[#0B1222] px-4 py-2">
              {uploading && uploadStats ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
                      <Info className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                      {uploadStats.phase === "SAVING"
                        ? "Saving photos to student profiles & ID cards..."
                        : `Uploading compressed photos (${uploadStats.done} / ${uploadStats.total})...`}
                    </span>
                    <span className="text-blue-700 dark:text-blue-300 font-extrabold">
                      {progressPct}%
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-linear-to-r from-blue-600 via-indigo-500 to-teal-500 transition-all duration-300"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between text-xs font-semibold text-slate-600 dark:text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                    {counts.readyToUpload > 0
                      ? `${counts.readyToUpload} matched photo(s) ready to save to ERP profiles & ID cards`
                      : "Assign at least 1 student to upload"}
                  </span>
                  {counts.skippedExisting > 0 && (
                    <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400">
                      {counts.skippedExisting} existing skipped
                    </span>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              title="Upload Photos"
              aria-label="Upload Photos"
              onClick={handleUploadMatchedPhotos}
              disabled={uploading || counts.readyToUpload === 0}
              className="uiverse-pill-btn uiverse-pill-lg bg-linear-to-r from-[#1D4ED8] to-[#1E40AF] hover:from-[#1E40AF] hover:to-[#1E3A8A] text-xs sm:text-sm text-white cursor-pointer disabled:opacity-50"
            >
              <span className="uiverse-pill-icon">
                {uploading ? (
                  <Loader2 className="h-4.5 w-4.5 animate-spin" />
                ) : (
                  <CloudUpload className="h-4.5 w-4.5" />
                )}
              </span>
              <span className="uiverse-pill-label">
                {uploading
                  ? uploadStats?.phase === "SAVING"
                    ? "Saving..."
                    : `Uploading ${uploadStats?.done}/${uploadStats?.total}...`
                  : `Upload Photos (${counts.readyToUpload})`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Upload Result Summary */}
      {resultSummary && (
        <Card
          className={
            resultSummary.updatedCount > 0
              ? "border-emerald-200 dark:border-emerald-500/30"
              : "border-rose-200 dark:border-rose-500/30"
          }
        >
          <CardContent className="p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                  resultSummary.updatedCount > 0
                    ? "bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"
                    : "bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300"
                }`}
              >
                {resultSummary.updatedCount > 0 ? (
                  <CheckCircle2 className="h-5 w-5" />
                ) : (
                  <AlertTriangle className="h-5 w-5" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  {resultSummary.updatedCount > 0
                    ? "Bulk Photo Upload Complete"
                    : "Bulk Photo Upload Failed"}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Saved photos for <strong>{resultSummary.updatedCount}</strong> student(s)
                  {resultSummary.failedCount > 0
                    ? ` · Failed: ${resultSummary.failedCount} (${resultSummary.failedNames.slice(0, 5).join(", ")})`
                    : " — all ID Cards & Student Profiles updated live!"}
                </p>
                {resultSummary.firstError && (
                  <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                    Reason: {resultSummary.firstError}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                href="/students/id-cards"
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                Open ID Cards
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Photo Preview & Re-assign Modal */}
      {previewItem && (
        <div
          onClick={() => setPreviewPhotoId(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#26375E] bg-white dark:bg-[#0F172A] p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Photo Preview &amp; Student Match
                </h3>
                <p className="text-[11px] font-semibold text-slate-400 truncate max-w-xs">
                  {previewItem.relativePath}
                </p>
              </div>
              <button
                type="button"
                title="Close Preview"
                aria-label="Close Preview"
                onClick={() => setPreviewPhotoId(null)}
                className="uiverse-pill-btn uiverse-pill-sm bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 text-xs cursor-pointer"
              >
                <span className="uiverse-pill-icon">
                  <X className="h-4 w-4" />
                </span>
                <span className="uiverse-pill-label">Close</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="flex flex-col items-center rounded-2xl border border-slate-200 dark:border-[#253456] bg-slate-50 dark:bg-[#0B1222] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewItem.previewUrl}
                  alt={previewItem.fileName}
                  className="h-48 w-40 rounded-xl object-cover shadow-sm border border-slate-200"
                />
                <span className="mt-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  New Photo ({Math.round(previewItem.sizeBytes / 1024)} KB)
                </span>
              </div>

              <div className="space-y-3">
                {previewMatchedStudent ? (
                  <div className="rounded-xl border border-blue-100 dark:border-blue-500/30 bg-blue-50/60 dark:bg-blue-500/10 p-3 space-y-1.5">
                    <div className="text-xs font-extrabold text-slate-900 dark:text-white uppercase">
                      {previewMatchedStudent.name}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Adm No: <span className="font-bold">{previewMatchedStudent.admissionNo}</span>
                    </div>
                    <div className="text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                      Class: {previewMatchedStudent.className}-{previewMatchedStudent.sectionName}
                    </div>
                    {previewMatchedStudent.photoUrl && (
                      <div className="pt-1 flex items-center gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={resolveMediaSrc(previewMatchedStudent.photoUrl) || ""}
                          alt="Current"
                          className="h-10 w-9 rounded-lg object-cover border border-slate-200"
                        />
                        <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          Current ERP Photo
                        </span>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs font-semibold text-amber-800">
                    Is photo ke liye abhi koi student linked nahi hai. Neeche se select karein.
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Assign / Change Student
                  </label>
                  <select
                    value={previewItem.studentId || ""}
                    onChange={(e) => handleManualAssign(previewItem.id, e.target.value)}
                    className="w-full rounded-xl border border-slate-200 dark:border-[#253456] bg-white dark:bg-[#131F38] px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 focus:border-blue-500 focus:outline-none"
                  >
                    <option value="">-- Unlinked / Select Student --</option>
                    {sortedStudentOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        [{s.admissionNo}] {s.name} ({s.className}-{s.sectionName})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setPreviewPhotoId(null)}
              >
                Done
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
