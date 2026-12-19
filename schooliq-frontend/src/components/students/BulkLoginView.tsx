"use client";

import React, { useState } from "react";
import { KeyRound, Loader2, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StudentsNav } from "@/components/students/StudentsNav";
import { useToast } from "@/components/ui/Toast";

interface BulkResult {
  studentId: string;
  admissionNo: string;
  studentName: string;
  email: string;
  password: string;
  emailSent: boolean;
}

export const BulkLoginView: React.FC = () => {
  const { toast } = useToast();
  const [defaultPassword, setDefaultPassword] = useState("");
  const [sendEmail, setSendEmail] = useState(true);
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<BulkResult[]>([]);

  const handleRun = async () => {
    setIsRunning(true);
    try {
      const res = await fetch("/api/school/students/bulk-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          defaultPassword: defaultPassword.trim() || undefined,
          sendEmail,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      setResults(Array.isArray(json?.results) ? json.results : []);
      toast({
        title: `Generated Parent Portal logins for ${json?.count || 0} students!`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Bulk login update failed",
        variant: "danger",
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Bulk Parent Login Update"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Bulk Login Update" },
        ]}
      />

      <StudentsNav />

      <Card>
        <CardContent className="p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
            <div>
              <label className="block font-semibold mb-1">
                Custom Password (Leave blank to auto-generate per Admission No)
              </label>
              <input
                type="text"
                value={defaultPassword}
                onChange={(e) => setDefaultPassword(e.target.value)}
                placeholder="e.g. Parent@2026 (optional)"
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>

            <label className="flex items-center gap-2 font-semibold text-emerald-700 pb-2.5">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
              />
              Send Credentials Email to Parents
            </label>

            <Button
              isLoading={isRunning}
              onClick={() => void handleRun()}
              leftIcon={<KeyRound className="h-4 w-4" />}
            >
              Generate / Reset All Parent Logins
            </Button>
          </div>
        </CardContent>
      </Card>

      {results.length > 0 && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b text-[11px] font-bold uppercase text-slate-500">
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Parent Login ID</th>
                  <th className="py-3 px-4">Password</th>
                  <th className="py-3 px-4 text-center">Email</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {results.map((r) => (
                  <tr key={r.studentId}>
                    <td className="py-2.5 px-4 font-bold">
                      {r.studentName} ({r.admissionNo})
                    </td>
                    <td className="py-2.5 px-4 font-mono">{r.email}</td>
                    <td className="py-2.5 px-4 font-mono font-bold text-blue-600">
                      {r.password}
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      {r.emailSent ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Sent
                        </span>
                      ) : (
                        <span className="text-slate-400">Saved</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
};
