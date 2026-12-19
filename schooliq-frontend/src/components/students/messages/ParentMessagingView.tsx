"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Mail, Send, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { StudentsNav } from "@/components/students/StudentsNav";
import { useToast } from "@/components/ui/Toast";

interface MsgRecord {
  id: string;
  targetLabel: string;
  title: string;
  message: string;
  category: string;
  sentBy: string;
  sentAt: string;
}

interface StudentOpt {
  id: string;
  admissionNo: string;
  name: string;
}

export const ParentMessagingView: React.FC = () => {
  const { toast } = useToast();
  const [messages, setMessages] = useState<MsgRecord[]>([]);
  const [students, setStudents] = useState<StudentOpt[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  const [studentId, setStudentId] = useState("ALL");
  const [category, setCategory] = useState("General Notice");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [sendEmail, setSendEmail] = useState(true);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    try {
      const [mRes, sRes] = await Promise.all([
        fetch("/api/school/students/messages", { cache: "no-store" }),
        fetch("/api/school/students", { cache: "no-store" }),
      ]);
      const mJson = mRes.ok ? await mRes.json().catch(() => ({})) : {};
      const sJson = sRes.ok ? await sRes.json().catch(() => ({})) : {};
      setMessages(Array.isArray(mJson?.messages) ? mJson.messages : []);
      setStudents(Array.isArray(sJson?.students) ? sJson.students : []);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSend = async () => {
    if (!title.trim() || !message.trim()) {
      toast({ title: "Enter message title and body.", variant: "danger" });
      return;
    }
    setIsSending(true);
    try {
      const res = await fetch("/api/school/students/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId, category, title, message, sendEmail }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || "Failed");
      toast({
        title: `Message delivered to Parent Dashboard (${json?.emailsSent || 0} emails sent)!`,
        variant: "success",
      });
      setTitle("");
      setMessage("");
      await loadAll();
    } catch (err) {
      toast({
        title: err instanceof Error ? err.message : "Could not send message",
        variant: "danger",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Parent Messaging & Broadcast"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Students", href: "/students" },
          { label: "Parent Messaging" },
        ]}
      />

      <StudentsNav />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardContent className="p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm flex items-center gap-2">
              <Mail className="h-4 w-4 text-blue-600" /> Send Parent Update
            </h3>
            <div>
              <label className="block font-semibold mb-1">Recipient</label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="ALL">All Active Parents</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.admissionNo})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="General Notice">General Notice</option>
                <option value="Fee Due Reminder">Fee Due Reminder</option>
                <option value="Holiday Update">Holiday Update</option>
                <option value="PTM / Exam Alert">PTM / Exam Alert</option>
              </select>
            </div>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Subject / Title..."
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Write message for parents..."
              className="w-full p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
            <label className="flex items-center gap-2 font-semibold text-emerald-700">
              <input
                type="checkbox"
                checked={sendEmail}
                onChange={(e) => setSendEmail(e.target.checked)}
              />
              Also send Email via Resend
            </label>
            <Button
              className="w-full"
              isLoading={isSending}
              onClick={() => void handleSend()}
              leftIcon={<Send className="h-4 w-4" />}
            >
              Deliver to Parents
            </Button>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardContent className="p-5 space-y-3 text-xs">
            <h3 className="font-bold text-sm">Sent Parent Messages &amp; Circulars</h3>
            {isLoading ? (
              <div className="py-10 text-center text-slate-500">
                <Loader2 className="h-5 w-5 animate-spin inline mr-2" />
                Loading messages...
              </div>
            ) : messages.length === 0 ? (
              <div className="py-10 text-center text-slate-500">
                No messages sent to parents yet.
              </div>
            ) : (
              <div className="space-y-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900 dark:text-white">{m.title}</span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-700 text-[10px] font-bold">
                        {m.category}
                      </span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-300">{m.message}</p>
                    <p className="text-[10px] text-slate-400">
                      To: {m.targetLabel} • By {m.sentBy} • {m.sentAt.slice(0, 10)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
