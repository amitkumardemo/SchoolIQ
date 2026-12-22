"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Sparkles, Send } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";

export const AiIntelligenceView: React.FC = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [asking, setAsking] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [answer, setAnswer] = useState("");
  const [insights, setInsights] = useState<{
    schoolName: string;
    metrics: Record<string, number>;
    recommendations: Array<{ id: string; title: string; detail: string; priority: string }>;
  } | null>(null);

  const loadInsights = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/ai/insights", { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setInsights(json);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInsights();
  }, [loadInsights]);

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setAsking(true);
    try {
      const res = await fetch("/api/school/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error("Failed");
      setAnswer(json.answer || "");
      toast({ title: "AI insight generated!", variant: "success" });
    } catch {
      toast({ title: "Could not reach AI Assistant.", variant: "danger" });
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="SchoolIQ AI Intelligence"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "AI Intelligence" },
        ]}
      />

      {loading ? (
        <div className="py-12 flex justify-center">
          <OrbitLoader size="md" label="loading" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: "Active Students", val: insights?.metrics?.activeStudents ?? 0 },
              { label: "Active Staff", val: insights?.metrics?.activeStaff ?? 0 },
              { label: "Classes", val: insights?.metrics?.totalClasses ?? 0 },
              { label: "Enquiries", val: insights?.metrics?.totalEnquiries ?? 0 },
              { label: "Fees Collected", val: `₹${(insights?.metrics?.totalFeeCollected ?? 0).toLocaleString("en-IN")}` },
              { label: "Vehicles", val: insights?.metrics?.totalVehicles ?? 0 },
            ].map((stat) => (
              <Card key={stat.label}>
                <CardContent className="p-3.5">
                  <p className="text-[10.5px] font-bold uppercase text-slate-400">{stat.label}</p>
                  <p className="text-lg font-extrabold text-slate-900 mt-1">{stat.val}</p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardContent className="p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#00BFA6]" />
                <h3 className="text-sm font-bold text-slate-900">
                  Ask SchoolIQ Copilot ({insights?.schoolName})
                </h3>
              </div>
              <form onSubmit={handleAsk} className="flex gap-2">
                <input
                  type="text"
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="Ask about students, fees collected, enquiries, or transport..."
                  className="flex-1 h-10 px-3 rounded-xl border border-slate-200 outline-none"
                />
                <Button
                  type="submit"
                  isLoading={asking}
                  className="cursor-pointer bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold px-4"
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  Ask AI
                </Button>
              </form>
              {answer && (
                <div className="p-3.5 rounded-xl bg-teal-50/70 border border-teal-200 text-slate-800 font-medium">
                  {answer}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(insights?.recommendations || []).map((rec) => (
              <Card key={rec.id}>
                <CardContent className="p-4 space-y-1.5">
                  <span className="inline-block px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-bold">
                    {rec.priority}
                  </span>
                  <h4 className="font-bold text-slate-900 text-sm">{rec.title}</h4>
                  <p className="text-slate-600 leading-relaxed">{rec.detail}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
};
