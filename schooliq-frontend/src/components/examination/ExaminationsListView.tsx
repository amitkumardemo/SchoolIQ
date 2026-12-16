"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  FileCheck2,
  Plus,
  Search,
  Calendar,
  Clock,
  Lock,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  BookOpen,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { ExaminationNav } from "./ExaminationNav";
import { ExamCreateModal } from "./ExamCreateModal";
import type { ExamDetailDto, ExamSchoolContext } from "@/types/examinations";
import {
  apiFetchExamContext,
  apiFetchExams,
} from "@/services/examinationsApiService";

export const ExaminationsListView: React.FC = () => {
  const router = useRouter();
  const [context, setContext] = useState<ExamSchoolContext | null>(null);
  const [exams, setExams] = useState<ExamDetailDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadContext = useCallback(async () => {
    const ctxRes = await apiFetchExamContext();
    if (ctxRes.success && ctxRes.data) {
      setContext(ctxRes.data);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [ctxRes, examsRes] = await Promise.all([
      apiFetchExamContext(),
      apiFetchExams({
        search: searchQuery.trim() || undefined,
        status: statusFilter || undefined,
        limit: 50,
      }),
    ]);

    if (ctxRes.success && ctxRes.data) {
      setContext(ctxRes.data);
    }
    if (!examsRes.success || !examsRes.data) {
      setErrorMsg(examsRes.error || "Unable to load examinations.");
    } else {
      setExams(examsRes.data.exams);
    }
    setLoading(false);
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadAll();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadAll]);

  const draftCount = exams.filter((e) => e.status === "DRAFT").length;
  const finalizedCount = exams.filter(
    (e) => e.status === "FINALIZED" || e.status === "PUBLISHED"
  ).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Examinations"
        actions={
          <div className="flex items-center gap-2">
            <Link href="/examination/question-bank">
              <Button
                variant="outline"
                size="sm"
                iconOnly
                tooltip="Question Bank"
                leftIcon={<BookOpen className="h-4 w-4" />}
              />
            </Link>
            <Button
              variant="primary"
              size="sm"
              iconOnly
              tooltip="Create Examination"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setShowCreateModal(true)}
            />
          </div>
        }
      />

      <ExaminationNav />

      {errorMsg && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-amber-700 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4 border border-slate-200/80">
          <span className="text-[11px] font-bold uppercase text-slate-400">Total Exams</span>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">{exams.length}</p>
        </Card>
        <Card className="p-4 border border-slate-200/80">
          <span className="text-[11px] font-bold uppercase text-amber-600">Drafts in Progress</span>
          <p className="mt-1 text-2xl font-extrabold text-amber-700">{draftCount}</p>
        </Card>
        <Card className="p-4 border border-slate-200/80">
          <span className="text-[11px] font-bold uppercase text-emerald-600">Finalized / Published</span>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{finalizedCount}</p>
        </Card>
        <Card className="p-4 border border-slate-200/80">
          <span className="text-[11px] font-bold uppercase text-blue-600">Active Subjects</span>
          <p className="mt-1 text-2xl font-extrabold text-blue-700">
            {context?.subjects?.length ?? 0}
          </p>
        </Card>
      </div>

      {/* Filter Bar */}
      <Card className="p-3.5 border border-slate-200/80 flex flex-col sm:flex-row items-center gap-3">
        <div className="relative flex-1 w-full">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            placeholder="Search examination title or paper code..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-9 pl-9 pr-3 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:border-blue-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 text-xs rounded-xl border border-slate-200 bg-white font-semibold text-slate-700"
        >
          <option value="">All Statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="FINALIZED">Finalized</option>
          <option value="PUBLISHED">Published</option>
          <option value="COMPLETED">Completed</option>
        </select>
      </Card>

      {/* Exams Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-44 rounded-2xl bg-white border border-slate-100 animate-pulse" />
          ))}
        </div>
      ) : exams.length === 0 ? (
        <Card className="p-10 text-center border border-dashed border-slate-300 space-y-3">
          <FileCheck2 className="h-10 w-10 text-blue-500 mx-auto" />
          <h3 className="text-sm font-bold text-slate-800">No Examinations Created Yet</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Create your first school examination to launch the 3-panel Board Question Paper Designer with live A4 preview, Answer Key isolation, and PDF/LaTeX export.
          </p>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setShowCreateModal(true)}
          >
            Create Examination
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {exams.map((exam) => (
            <Card
              key={exam.id}
              className="p-4 border border-slate-200/80 hover:border-blue-300 hover:shadow-md transition-all flex flex-col justify-between gap-3"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {exam.examType.replace("_", " ")}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1.5 leading-snug">
                      {exam.title}
                    </h3>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[10.5px] font-bold px-2.5 py-0.5 rounded-full border shrink-0 ${
                      exam.status === "DRAFT"
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}
                  >
                    {exam.isAnswerKeyFrozen ? (
                      <Lock className="h-3 w-3" />
                    ) : (
                      <CheckCircle2 className="h-3 w-3" />
                    )}
                    {exam.status}
                  </span>
                </div>

                <div className="text-xs text-slate-600 space-y-1">
                  <p>
                    <strong>{exam.subject?.name}</strong> ({exam.subject?.code}) &bull;{" "}
                    {exam.class?.name}
                    {exam.section?.name ? `-${exam.section.name}` : ""}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {exam.durationMinutes} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3 w-3" />{" "}
                      {exam.examDate
                        ? new Date(exam.examDate).toLocaleDateString("en-IN")
                        : "Date TBD"}
                    </span>
                    <span className="font-bold text-slate-700">
                      {Number(exam.maxMarks)} Marks
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <span className="text-slate-500">
                  {exam._count?.examQuestions ?? 0} Questions &bull; {exam._count?.paperSets ?? 0} Sets
                </span>
                <Link
                  href={`/examination/paper-designer?examId=${encodeURIComponent(exam.id)}`}
                  className="inline-flex items-center gap-1 font-bold text-blue-600 hover:text-blue-800"
                >
                  <span>Open Designer</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </Card>
          ))}
        </div>
      )}

      <ExamCreateModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        context={context}
        onContextRefresh={loadContext}
        onCreated={(created) => {
          router.push(`/examination/paper-designer?examId=${encodeURIComponent(created.id)}`);
        }}
      />
    </div>
  );
};

