"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Flag, Plus, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StudentsNav } from "@/components/students/StudentsNav";
import { useToast } from "@/components/ui/Toast";

interface HouseStudent {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  houseName?: string | null;
  section?: { name: string; class?: { name: string } };
}

export const StudentHousesView: React.FC = () => {
  const { toast } = useToast();
  const [houses, setHouses] = useState<string[]>([]);
  const [students, setStudents] = useState<HouseStudent[]>([]);
  const [newHouse, setNewHouse] = useState("");
  const [isLoading, setIsLoading] = useState(true);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/school/students/houses/list", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setHouses(Array.isArray(json?.houses) ? json.houses : []);
      setStudents(Array.isArray(json?.students) ? json.students : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAddHouse = async () => {
    if (!newHouse.trim()) return;
    const res = await fetch("/api/school/students/houses/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newHouseName: newHouse.trim() }),
    });
    if (res.ok) {
      toast({ title: `Added house "${newHouse.trim()}"`, variant: "success" });
      setNewHouse("");
      await load();
    }
  };

  const handleAssign = async (studentId: string, houseName: string) => {
    const res = await fetch("/api/school/students/houses/assign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentId, houseName }),
    });
    if (res.ok) {
      toast({ title: "House updated!", variant: "success" });
      setStudents((prev) =>
        prev.map((s) => (s.id === studentId ? { ...s, houseName } : s))
      );
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="School Houses & Student Allotment"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Houses" },
        ]}
      />
      <StudentsNav />

      <Card>
        <CardContent className="p-4 flex flex-wrap items-center gap-3 text-xs">
          <Flag className="h-4 w-4 text-blue-600" />
          <input
            type="text"
            value={newHouse}
            onChange={(e) => setNewHouse(e.target.value)}
            placeholder="New House Name (e.g. Emerald House)"
            className="flex-1 min-w-[200px] p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
          <Button size="sm" onClick={() => void handleAddHouse()} leftIcon={<Plus className="h-4 w-4" />}>
            Add House
          </Button>
        </CardContent>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Class</th>
                <th className="py-3 px-4">Assigned House</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="py-10 text-center text-slate-500">
                    <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                    Loading houses...
                  </td>
                </tr>
              ) : (
                students.map((s) => (
                  <tr key={s.id}>
                    <td className="py-3 px-4 font-bold">
                      {s.firstName} {s.lastName} ({s.admissionNo})
                    </td>
                    <td className="py-3 px-4">
                      {s.section?.class?.name || ""} - {s.section?.name || ""}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        value={s.houseName || ""}
                        onChange={(e) => void handleAssign(s.id, e.target.value)}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                      >
                        <option value="">Unassigned</option>
                        {houses.map((h) => (
                          <option key={h} value={h}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
