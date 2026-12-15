"use client";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Clock,
  PhoneCall,
  Video,
  MapPin,
  MessageSquare,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Search,
  Check,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { AdmissionsNav } from "@/components/admissions/AdmissionsNav";
import { Enquiry, FollowUp, FollowUpType } from "@/types/admissions";
import {
  apiCreateFollowUp,
  apiFetchCounsellors,
  apiFetchEnquiries,
  apiFetchFollowUps,
  apiUpdateFollowUp,
  StaffCounsellor,
} from "@/services/admissionsApiService";

export const FollowUpsManagementView: React.FC = () => {
  const toast = useToast();

  const [followups, setFollowups] = useState<FollowUp[]>([]);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [counsellors, setCounsellors] = useState<StaffCounsellor[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [counsellorFilter, setCounsellorFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [showScheduleModal, setShowScheduleModal] = useState(false);
  const [savingFollowUp, setSavingFollowUp] = useState(false);
  const [newFollowUp, setNewFollowUp] = useState({
    enquiryId: "",
    date: new Date().toISOString().split("T")[0],
    time: "10:30",
    type: "phone_call" as FollowUpType,
    assignedCounsellor: "",
    notes: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    const [flwRes, enqRes, staffRes] = await Promise.all([
      apiFetchFollowUps(),
      apiFetchEnquiries(),
      apiFetchCounsellors(),
    ]);

    if (!flwRes.success) {
      setErrorMsg(flwRes.error || "Unable to fetch follow-ups from database.");
    } else {
      setFollowups(flwRes.data);
    }

    if (enqRes.success) {
      setEnquiries(enqRes.data);
      if (enqRes.data.length > 0) {
        setNewFollowUp((prev) =>
          prev.enquiryId ? prev : { ...prev, enquiryId: enqRes.data[0].id }
        );
      }
    }
    if (staffRes.success) {
      setCounsellors(staffRes.data);
      if (staffRes.data.length > 0) {
        setNewFollowUp((prev) =>
          prev.assignedCounsellor
            ? prev
            : { ...prev, assignedCounsellor: staffRes.data[0].name }
        );
      }
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      void loadData();
    });
    return () => cancelAnimationFrame(raf);
  }, [loadData]);

  const filteredFollowups = useMemo(() => {
    return followups.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          item.studentName.toLowerCase().includes(q) ||
          item.parentName.toLowerCase().includes(q) ||
          item.enquiryNumber.toLowerCase().includes(q) ||
          item.contactNumber.includes(q);
        if (!match) return false;
      }
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (counsellorFilter !== "all" && item.assignedCounsellor !== counsellorFilter) {
        return false;
      }
      return true;
    });
  }, [followups, searchQuery, statusFilter, counsellorFilter]);

  const overdueCount = followups.filter((f) => f.status === "overdue").length;
  const scheduledCount = followups.filter((f) => f.status === "scheduled").length;
  const completedCount = followups.filter((f) => f.status === "completed").length;

  const handleMarkCompleted = async (id: string) => {
    const res = await apiUpdateFollowUp(id, { status: "COMPLETED" });
    if (!res.success) {
      toast.error("Update Failed", res.error || "Could not update follow-up status.");
      return;
    }
    toast.success("Follow-up Marked as Completed", "Logged in Neon PostgreSQL.");
    void loadData();
  };

  const handleCreateFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFollowUp.enquiryId) {
      toast.error("Enquiry Required", "Select a student enquiry first.");
      return;
    }

    setSavingFollowUp(true);
    const isoDateTime = new Date(`${newFollowUp.date}T${newFollowUp.time || "10:00"}:00`).toISOString();
    const res = await apiCreateFollowUp(newFollowUp.enquiryId, {
      scheduledAt: isoDateTime,
      type: newFollowUp.type.toUpperCase(),
      conductedBy: newFollowUp.assignedCounsellor || undefined,
      outcomeNotes: newFollowUp.notes || undefined,
    });
    setSavingFollowUp(false);

    if (!res.success) {
      toast.error("Schedule Failed", res.error || "Could not create follow-up.");
      return;
    }

    toast.success("Follow-up Scheduled", "Saved to Admissions follow-up queue.");
    setShowScheduleModal(false);
    setNewFollowUp((prev) => ({ ...prev, notes: "" }));
    void loadData();
  };

  const getTypeIcon = (type: FollowUpType) => {
    switch (type) {
      case "phone_call":
        return <PhoneCall className="h-3.5 w-3.5 text-blue-600" />;
      case "campus_visit":
        return <MapPin className="h-3.5 w-3.5 text-teal-600" />;
      case "virtual_meeting":
        return <Video className="h-3.5 w-3.5 text-indigo-600" />;
      default:
        return <MessageSquare className="h-3.5 w-3.5 text-emerald-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-ups & Counsellor Reminders"
        subtitle="Track scheduled parent calls, campus visits, and live enquiry interactions"
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Follow-ups" },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadData}
              leftIcon={<RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="teal"
              size="sm"
              iconOnly
              tooltip="Schedule Follow-up"
              icon={<Plus className="h-4 w-4" />}
              onClick={() => setShowScheduleModal(true)}
              disabled={enquiries.length === 0}
            />
          </div>
        }
      />

      <AdmissionsNav />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex items-center justify-between">
          <span className="flex items-center gap-2 text-xs text-rose-800">
            <AlertCircle className="h-4 w-4 text-rose-600" />
            {errorMsg}
          </span>
          <Button variant="outline" size="sm" onClick={loadData}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Overdue</span>
            <p className="text-2xl font-extrabold text-rose-700 mt-1">{overdueCount}</p>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Scheduled</span>
            <p className="text-2xl font-extrabold text-blue-700 mt-1">{scheduledCount}</p>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Clock className="h-5 w-5" />
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-100 shadow-2xs flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Completed</span>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{completedCount}</p>
          </div>
          <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-100 p-4 shadow-2xs flex flex-col md:flex-row gap-3">
        <div className="flex-1">
          <Input
            placeholder="Search student, parent, ENQ number..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            leftIcon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="scheduled">Scheduled</option>
            <option value="overdue">Overdue</option>
            <option value="completed">Completed</option>
          </Select>

          <Select value={counsellorFilter} onChange={(e) => setCounsellorFilter(e.target.value)}>
            <option value="all">All Counsellors</option>
            {counsellors.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="space-y-3">
        {loading && followups.length === 0 ? (
          <Card className="p-10 text-center text-xs text-slate-400 animate-pulse">
            Loading scheduled follow-ups from Neon PostgreSQL...
          </Card>
        ) : filteredFollowups.length === 0 ? (
          <Card className="p-10 text-center text-xs text-slate-400">
            No follow-ups found. {enquiries.length === 0 ? "Create an enquiry first to schedule follow-ups." : "Click 'Schedule Follow-up' to plan the next interaction."}
          </Card>
        ) : (
          filteredFollowups.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl bg-white border border-slate-100 p-4 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <div className="h-10 w-10 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
                  {getTypeIcon(item.type)}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs font-bold text-blue-600">{item.enquiryNumber}</span>
                    <span className="text-sm font-bold text-slate-900">{item.studentName}</span>
                    <StatusBadge
                      variant={
                        item.status === "completed"
                          ? "success"
                          : item.status === "overdue"
                            ? "danger"
                            : "warning"
                      }
                    >
                      {item.status}
                    </StatusBadge>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Parent: {item.parentName} ({item.contactNumber}) • {item.interestedClass} • {item.assignedCounsellor}
                  </p>
                  {item.notes && (
                    <p className="text-xs text-slate-600 mt-1 bg-slate-50 px-2.5 py-1 rounded-lg">
                      {item.notes}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="text-right text-xs mr-2">
                  <p className="font-bold text-slate-800">{item.date}</p>
                  <p className="text-slate-400">{item.time}</p>
                </div>
                {item.status !== "completed" && (
                  <Button
                    variant="teal"
                    size="sm"
                    onClick={() => void handleMarkCompleted(item.id)}
                    icon={<Check className="h-3.5 w-3.5" />}
                  >
                    Mark Done
                  </Button>
                )}
                <Link href={`/admissions/enquiries/${item.enquiryId}`}>
                  <Button variant="outline" size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />}>
                    Enquiry
                  </Button>
                </Link>
              </div>
            </div>
          ))
        )}
      </div>

      <Modal
        isOpen={showScheduleModal}
        onClose={() => setShowScheduleModal(false)}
        title="Schedule Parent Follow-up"
      >
        <form onSubmit={handleCreateFollowUp} className="space-y-4">
          <Select
            label="Select Enquiry Lead *"
            value={newFollowUp.enquiryId}
            onChange={(e) => setNewFollowUp({ ...newFollowUp, enquiryId: e.target.value })}
          >
            {enquiries.map((enq) => (
              <option key={enq.id} value={enq.id}>
                {enq.enquiryNumber} — {enq.studentName} ({enq.interestedClass})
              </option>
            ))}
          </Select>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Date *"
              type="date"
              value={newFollowUp.date}
              onChange={(e) => setNewFollowUp({ ...newFollowUp, date: e.target.value })}
            />
            <Input
              label="Time *"
              type="time"
              value={newFollowUp.time}
              onChange={(e) => setNewFollowUp({ ...newFollowUp, time: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Interaction Type"
              value={newFollowUp.type}
              onChange={(e) => setNewFollowUp({ ...newFollowUp, type: e.target.value as FollowUpType })}
            >
              <option value="phone_call">Phone Call</option>
              <option value="whatsapp">WhatsApp</option>
              <option value="campus_visit">Campus Visit</option>
              <option value="video_meeting">Video Meeting</option>
              <option value="email">Email</option>
            </Select>

            <Select
              label="Counsellor"
              value={newFollowUp.assignedCounsellor}
              onChange={(e) =>
                setNewFollowUp({ ...newFollowUp, assignedCounsellor: e.target.value })
              }
            >
              <option value="">Unassigned</option>
              {counsellors.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Agenda / Notes
            </label>
            <textarea
              rows={3}
              value={newFollowUp.notes}
              onChange={(e) => setNewFollowUp({ ...newFollowUp, notes: e.target.value })}
              placeholder="Fee discussion, campus tour, document checklist..."
              className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:border-[#00BFA6] focus:outline-hidden"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setShowScheduleModal(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="teal" disabled={savingFollowUp}>
              {savingFollowUp ? "Scheduling..." : "Save Follow-up"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
