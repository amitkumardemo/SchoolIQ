"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Megaphone, Calendar, Plus, Trash2, Send } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { OrbitLoader } from "@/components/ui/OrbitLoader";
import { useToast } from "@/components/ui/Toast";

interface NoticeItem {
  id: string;
  title: string;
  audience: string;
  channel: string;
  message: string;
  createdBy: string;
  createdAt: string;
}

interface PtmItem {
  id: string;
  title: string;
  date: string;
  timeSlot: string;
  className: string;
  venue: string;
  status: string;
}

export const CommunicationHubView: React.FC<{ defaultTab?: "notices" | "ptm" }> = ({
  defaultTab = "notices",
}) => {
  const { toast } = useToast();
  const [tab, setTab] = useState<"notices" | "ptm">(defaultTab);
  const [notices, setNotices] = useState<NoticeItem[]>([]);
  const [ptms, setPtms] = useState<PtmItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [noticeForm, setNoticeForm] = useState({
    title: "",
    audience: "All Parents & Staff",
    channel: "Portal + Email",
    message: "",
  });

  const [ptmForm, setPtmForm] = useState({
    title: "",
    date: "",
    timeSlot: "09:00 AM - 01:00 PM",
    className: "All Classes",
    venue: "School Campus",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/school/communication/bootstrap", { cache: "no-store" });
      const json = res.ok ? await res.json().catch(() => ({})) : {};
      setNotices(Array.isArray(json?.notices) ? json.notices : []);
      setPtms(Array.isArray(json?.ptms) ? json.ptms : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCreateNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.message.trim()) {
      toast({ title: "Notice title and message are required.", variant: "danger" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/school/communication/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(noticeForm),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Notice published!", variant: "success" });
      setNoticeForm({ title: "", audience: "All Parents & Staff", channel: "Portal + Email", message: "" });
      await loadData();
    } catch {
      toast({ title: "Could not publish notice.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteNotice = async (id: string) => {
    try {
      const res = await fetch(`/api/school/communication/notices/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "Notice deleted.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not delete notice.", variant: "danger" });
    }
  };

  const handleCreatePtm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ptmForm.title.trim()) {
      toast({ title: "PTM title is required.", variant: "danger" });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/school/communication/ptms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ptmForm),
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "PTM scheduled!", variant: "success" });
      setPtmForm({ title: "", date: "", timeSlot: "09:00 AM - 01:00 PM", className: "All Classes", venue: "School Campus" });
      await loadData();
    } catch {
      toast({ title: "Could not schedule PTM.", variant: "danger" });
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePtm = async (id: string) => {
    try {
      const res = await fetch(`/api/school/communication/ptms/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed");
      toast({ title: "PTM removed.", variant: "success" });
      await loadData();
    } catch {
      toast({ title: "Could not remove PTM.", variant: "danger" });
    }
  };

  return (
    <div className="space-y-5 pb-12 text-xs">
      <PageHeader
        title="Communication Hub"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Communication" },
        ]}
      />

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setTab("notices")}
          className={`cursor-pointer px-4 py-2 rounded-xl font-bold flex items-center gap-2 border ${
            tab === "notices"
              ? "bg-[#081B4B] text-white border-[#081B4B]"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          <Megaphone className="h-3.5 w-3.5" />
          <span>Notices &amp; Circulars ({notices.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("ptm")}
          className={`cursor-pointer px-4 py-2 rounded-xl font-bold flex items-center gap-2 border ${
            tab === "ptm"
              ? "bg-[#081B4B] text-white border-[#081B4B]"
              : "bg-white text-slate-700 border-slate-200"
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          <span>PTM Scheduler ({ptms.length})</span>
        </button>
      </div>

      {tab === "notices" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4">
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Publish Notice / Circular</h3>
              <form onSubmit={handleCreateNotice} className="space-y-3">
                <input
                  type="text"
                  required
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                  placeholder="Notice title..."
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <select
                  value={noticeForm.audience}
                  onChange={(e) => setNoticeForm({ ...noticeForm, audience: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 bg-white outline-none"
                >
                  <option>All Parents &amp; Staff</option>
                  <option>All Parents</option>
                  <option>All Teachers &amp; Staff</option>
                  <option>Transport &amp; Bus Drivers</option>
                </select>
                <textarea
                  rows={4}
                  required
                  value={noticeForm.message}
                  onChange={(e) => setNoticeForm({ ...noticeForm, message: e.target.value })}
                  placeholder="Write announcement details..."
                  className="w-full p-3 rounded-lg border border-slate-200 outline-none"
                />
                <Button
                  type="submit"
                  isLoading={saving}
                  className="cursor-pointer w-full bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                  leftIcon={<Send className="h-3.5 w-3.5" />}
                >
                  Publish Notice
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Published Notices</h3>
              {loading ? (
                <div className="py-10 flex justify-center">
                  <OrbitLoader size="sm" label="loading" />
                </div>
              ) : notices.length === 0 ? (
                <p className="py-8 text-center text-slate-400">No notices published yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {notices.map((n) => (
                    <div
                      key={n.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-900 text-sm">{n.title}</span>
                          <span className="px-2 py-0.5 rounded-full bg-teal-50 text-teal-700 text-[10px] font-bold">
                            {n.audience}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-1">{n.message}</p>
                        <p className="text-[10.5px] text-slate-400 mt-1.5">
                          By {n.createdBy} • {new Date(n.createdAt).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeleteNotice(n.id)}
                        className="cursor-pointer p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <Card className="lg:col-span-4">
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Schedule PTM</h3>
              <form onSubmit={handleCreatePtm} className="space-y-3">
                <input
                  type="text"
                  required
                  value={ptmForm.title}
                  onChange={(e) => setPtmForm({ ...ptmForm, title: e.target.value })}
                  placeholder="e.g. Term-1 Parent Teacher Meeting"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="date"
                  value={ptmForm.date}
                  onChange={(e) => setPtmForm({ ...ptmForm, date: e.target.value })}
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="text"
                  value={ptmForm.timeSlot}
                  onChange={(e) => setPtmForm({ ...ptmForm, timeSlot: e.target.value })}
                  placeholder="09:00 AM - 01:00 PM"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <input
                  type="text"
                  value={ptmForm.className}
                  onChange={(e) => setPtmForm({ ...ptmForm, className: e.target.value })}
                  placeholder="Class / Wing"
                  className="w-full h-9 px-3 rounded-lg border border-slate-200 outline-none"
                />
                <Button
                  type="submit"
                  isLoading={saving}
                  className="cursor-pointer w-full bg-[#081B4B] hover:bg-[#0f2766] text-white font-bold"
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Schedule PTM
                </Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-8">
            <CardContent className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Scheduled PTMs</h3>
              {ptms.length === 0 ? (
                <p className="py-8 text-center text-slate-400">No PTMs scheduled yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {ptms.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{p.title}</p>
                        <p className="text-[11px] text-slate-500">
                          {p.date || "TBD"} • {p.timeSlot} • {p.className} • {p.venue}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeletePtm(p.id)}
                        className="cursor-pointer p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
};
