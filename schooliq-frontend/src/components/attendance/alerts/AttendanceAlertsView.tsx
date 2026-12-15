"use client";

import React, { useState, useMemo } from "react";
import {
  AlertTriangle,
  Bell,
  Search,
  Send,
  MessageSquare,
  ShieldAlert,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { AttendanceNav } from "@/components/attendance/AttendanceNav";
import { MOCK_ATTENDANCE_ALERTS } from "@/data/attendance/mockData";
import { AttendanceAlertItem, AlertSeverity } from "@/types/attendance";

export const AttendanceAlertsView: React.FC = () => {
  const [alerts, setAlerts] = useState<AttendanceAlertItem[]>(MOCK_ATTENDANCE_ALERTS);
  const [selectedSeverity, setSelectedSeverity] = useState<"All" | AlertSeverity>("All");
  const [selectedType, setSelectedType] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Quick Action Modal (e.g. Send SMS/WhatsApp to Parent)
  const [activeAlertForNotify, setActiveAlertForNotify] = useState<AttendanceAlertItem | null>(null);
  const [notifyChannel, setNotifyChannel] = useState<"SMS" | "WhatsApp" | "Both">("Both");
  const [customNoticeText, setCustomNoticeText] = useState("");
  const [isSentSuccess, setIsSentSuccess] = useState(false);

  // Filtered Alerts
  const filteredAlerts = useMemo(() => {
    return alerts.filter((item) => {
      const matchesSeverity = selectedSeverity === "All" || item.severity === selectedSeverity;
      const matchesType = selectedType === "All" || item.type === selectedType;
      const matchesSearch =
        item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.targetName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.targetMeta.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSeverity && matchesType && matchesSearch;
    });
  }, [alerts, selectedSeverity, selectedType, searchQuery]);

  // Statistics
  const stats = useMemo(() => {
    const total = alerts.length;
    const high = alerts.filter((a) => a.severity === "high").length;
    const medium = alerts.filter((a) => a.severity === "medium").length;
    const below75 = alerts.filter((a) => a.type === "Below 75% Threshold").length;
    return { total, high, medium, below75 };
  }, [alerts]);

  const handleOpenNotify = (alertItem: AttendanceAlertItem) => {
    setActiveAlertForNotify(alertItem);
    setIsSentSuccess(false);
    setCustomNoticeText(
      `Dear Parent, SchoolIQ automated compliance alert: Your ward ${alertItem.targetName} (${alertItem.targetMeta}) has an attendance alert: "${alertItem.title}". Current attendance is ${alertItem.attendancePercentage ?? "low"}. Please contact the school office or class teacher immediately to prevent CBSE admit card debarment.`
    );
  };

  const handleSendNotification = () => {
    setIsSentSuccess(true);
    setTimeout(() => {
      setActiveAlertForNotify(null);
      setIsSentSuccess(false);
    }, 1200);
  };

  const handleDismissAlert = (id: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance Alerts"
        subtitle="Automated statutory compliance engine, CBSE 75% admit card risk alarms, and chronic absenteeism detection."
        breadcrumbs={[
          { label: "Attendance", href: "/attendance" },
          { label: "Early Warning Alerts" },
        ]}
      />

      <AttendanceNav />

      {/* KPI Stats Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Alarms</span>
            <Bell className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Automated detection triggers</div>
        </Card>

        <Card className="border border-rose-200 bg-rose-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">CBSE &lt;75% Risk</span>
            <ShieldAlert className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-rose-700">{stats.below75}</div>
          <div className="text-[11px] text-rose-600/90 mt-0.5">Board exam debarment threshold</div>
        </Card>

        <Card className="border border-red-200 bg-red-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-red-700 uppercase tracking-wider">High Severity</span>
            <AlertTriangle className="w-4 h-4 text-red-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-red-700">{stats.high}</div>
          <div className="text-[11px] text-red-600/90 mt-0.5">Requires immediate parental contact</div>
        </Card>

        <Card className="border border-amber-200 bg-amber-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Medium / Punctuality</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{stats.medium}</div>
          <div className="text-[11px] text-amber-600/90 mt-0.5">Frequent tardiness / spikes</div>
        </Card>
      </div>

      {/* Filter and Control Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            {/* Severity Pills */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs font-medium">
              {(["All", "high", "medium", "low"] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSelectedSeverity(sev)}
                  className={`px-3 py-1.5 rounded-md font-semibold capitalize transition-all ${
                    selectedSeverity === sev
                      ? "bg-white text-blue-600 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {sev === "All" ? "All Severities" : `${sev} Severity`}
                </button>
              ))}
            </div>

            {/* Alert Category Filter */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Category:</span>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="h-8 px-2.5 rounded-md border border-slate-300 text-xs font-medium text-slate-800 bg-white"
              >
                <option value="All">All Categories</option>
                <option value="Below 75% Threshold">Below 75% Threshold (CBSE)</option>
                <option value="Consecutive Absences">Consecutive Absences (3+ Days)</option>
                <option value="Frequent Late Arrival">Frequent Late Arrival (5+ Days)</option>
                <option value="Class Absentee Spike">Class Absentee Spike</option>
                <option value="Staff Absentee">Staff Absentee Spike</option>
              </select>
            </div>
          </div>

          {/* Search */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search by student name, roll number, class, or alert description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs text-slate-800 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </CardContent>
      </Card>

      {/* Alert Cards List */}
      <div className="space-y-3">
        {filteredAlerts.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-2 border-slate-200">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
            <h3 className="text-sm font-semibold text-slate-800">All Clear — No Active Alerts</h3>
            <p className="text-xs text-slate-500 mt-1">
              No students or classes currently breach the statutory attendance thresholds.
            </p>
          </Card>
        ) : (
          filteredAlerts.map((item) => {
            const isHigh = item.severity === "high";
            const isMedium = item.severity === "medium";

            return (
              <Card
                key={item.id}
                className={`border bg-white shadow-xs transition-colors overflow-hidden ${
                  isHigh ? "border-l-4 border-l-rose-600 border-slate-200/80" : "border-l-4 border-l-amber-500 border-slate-200/80"
                }`}
              >
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  {/* Left Column: Details */}
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                          isHigh
                            ? "bg-rose-100 text-rose-800"
                            : isMedium
                            ? "bg-amber-100 text-amber-800"
                            : "bg-blue-100 text-blue-800"
                        }`}
                      >
                        {item.severity} Severity
                      </span>
                      <h4 className="font-bold text-sm text-slate-900">{item.title}</h4>
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono font-medium">
                        {item.targetMeta}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600">{item.description}</p>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                      <span>
                        Target: <strong className="text-slate-800">{item.targetName}</strong>
                      </span>
                      {item.attendancePercentage !== undefined && (
                        <span className="font-mono">
                          Current Rate:{" "}
                          <strong className={item.attendancePercentage < 75 ? "text-rose-600" : "text-amber-600"}>
                            {item.attendancePercentage}%
                          </strong>
                        </span>
                      )}
                      {item.consecutiveDays !== undefined && (
                        <span>
                          Consecutive Absences:{" "}
                          <strong className="text-rose-600">{item.consecutiveDays} days</strong>
                        </span>
                      )}
                      <span className="text-slate-400">Triggered: {item.dateTriggered}</span>
                    </div>
                  </div>

                  {/* Right Actions */}
                  <div className="flex sm:flex-col items-center sm:items-end gap-2 shrink-0">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleOpenNotify(item)}
                      leftIcon={<MessageSquare className="w-3.5 h-3.5 text-blue-600" />}
                      className="text-xs"
                    >
                      Notify Parent
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleDismissAlert(item.id)}
                      className="text-[11px] text-slate-400 hover:text-slate-600 transition-colors"
                    >
                      Dismiss Alert
                    </button>
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Parental Notification Dispatch Modal */}
      <Modal
        isOpen={Boolean(activeAlertForNotify)}
        onClose={() => setActiveAlertForNotify(null)}
        title="Send Attendance Warning Notice"
        size="md"
      >
        {activeAlertForNotify && (
          <div className="space-y-4 text-xs">
            {isSentSuccess ? (
              <div className="p-6 text-center space-y-2">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto animate-bounce" />
                <h4 className="font-bold text-sm text-slate-900">Notice Dispatched Successfully</h4>
                <p className="text-xs text-slate-500">
                  Notification transmitted to parents via {notifyChannel} gateway.
                </p>
              </div>
            ) : (
              <>
                <p className="text-slate-600">
                  Send official school notice regarding attendance default to parents of{" "}
                  <strong>{activeAlertForNotify.targetName}</strong> ({activeAlertForNotify.targetMeta}).
                </p>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1.5">Delivery Channel:</label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["Both", "WhatsApp", "SMS"] as const).map((channel) => (
                      <button
                        key={channel}
                        type="button"
                        onClick={() => setNotifyChannel(channel)}
                        className={`py-2 px-3 rounded-lg border text-xs font-semibold transition-all ${
                          notifyChannel === channel
                            ? "border-blue-600 bg-blue-50 text-blue-700 shadow-xs"
                            : "border-slate-200 text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {channel}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Notice Template Draft:</label>
                  <textarea
                    rows={4}
                    value={customNoticeText}
                    onChange={(e) => setCustomNoticeText(e.target.value)}
                    className="w-full p-2.5 border border-slate-300 rounded-md text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px]">
                  <strong>Statutory Notice:</strong> This dispatch creates an immutable audit entry in the student&apos;s
                  admit-card eligibility defense file.
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button variant="outline" size="sm" onClick={() => setActiveAlertForNotify(null)}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSendNotification}
                    leftIcon={<Send className="w-3.5 h-3.5" />}
                  >
                    Send Warning Notice
                  </Button>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

