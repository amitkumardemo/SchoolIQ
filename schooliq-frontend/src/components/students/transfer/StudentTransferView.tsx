"use client";

import React, { useCallback, useEffect, useState } from "react";
import { FileText, Printer } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { StudentsNav } from "../StudentsNav";
import { useToast } from "@/components/ui/Toast";

interface DbStudent {
  id: string;
  admissionNumber: string;
  name: string;
  className?: string;
  sectionName?: string;
  fatherName?: string;
  status?: string;
}

export const StudentTransferView: React.FC = () => {
  const { toast } = useToast();
  const [students, setStudents] = useState<DbStudent[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [reason, setReason] = useState("Parent Relocation / Transfer");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/students", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      const list = Array.isArray(json?.students) ? json.students : [];
      setStudents(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedId]);

  useEffect(() => {
    void loadStudents();
  }, [loadStudents]);

  const activeStudent = students.find((s) => s.id === selectedId) || students[0];

  const handleIssueTc = async () => {
    if (!activeStudent) return;
    setProcessing(true);
    try {
      const res = await fetch(`/api/school/students/${encodeURIComponent(activeStudent.id)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "TRANSFERRED", reason }),
      });
      if (!res.ok) throw new Error("Failed");
      toast({
        title: `Transfer Certificate issued for ${activeStudent.name}!`,
        variant: "success",
      });
      await loadStudents();
    } catch {
      toast({ title: "Could not process student transfer.", variant: "danger" });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Student Transfer & Certificate (TC) Hub"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Transfer & TC" },
        ]}
      />
      <StudentsNav />

      {loading ? (
        <div className="py-12 flex justify-center">
          <OrbitLoader size="md" label="loading" />
        </div>
      ) : students.length === 0 ? (
        <Card className="p-8 text-center text-slate-500">
          No enrolled students found in the database for this school.
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-5">
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Select Student for TC</h3>
              <select
                value={selectedId}
                onChange={(e) => setSelectedId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white outline-none"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.admissionNumber}) — {s.status || "ACTIVE"}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for Transfer"
                className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  isLoading={processing}
                  onClick={() => void handleIssueTc()}
                  className="cursor-pointer flex-1 bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                  leftIcon={<FileText className="h-3.5 w-3.5" />}
                >
                  Mark Transferred &amp; Issue TC
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => window.print()}
                  className="cursor-pointer"
                  leftIcon={<Printer className="h-3.5 w-3.5" />}
                >
                  Print
                </Button>
              </div>
            </CardContent>
          </Card>

          {activeStudent && (
            <Card className="lg:col-span-7">
              <CardContent className="p-5 space-y-2">
                <h3 className="font-bold text-sm text-slate-900">Transfer Certificate Preview</h3>
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-1.5">
                  <p><strong>Student Name:</strong> {activeStudent.name}</p>
                  <p><strong>Admission No:</strong> {activeStudent.admissionNumber}</p>
                  <p><strong>Class / Section:</strong> {activeStudent.className || "-"} {activeStudent.sectionName || ""}</p>
                  <p><strong>Father Name:</strong> {activeStudent.fatherName || "-"}</p>
                  <p><strong>Current Status:</strong> {activeStudent.status || "ACTIVE"}</p>
                  <p><strong>Reason:</strong> {reason}</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
};
