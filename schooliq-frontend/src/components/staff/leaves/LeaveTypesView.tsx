"use client";

import React, { useState } from "react";
import { CalendarDays, Plus, Edit2, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import {
  getLeaveTypes,
  LeaveTypeConfig,
  saveLeaveTypes,
} from "@/lib/staffCatalogStore";
import { cn } from "@/lib/utils";

export const LeaveTypesView: React.FC = () => {
  const { toast } = useToast();
  const [leaveTypes, setLeaveTypes] = useState<LeaveTypeConfig[]>(() => getLeaveTypes());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveTypeConfig | null>(null);

  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [annualQuota, setAnnualQuota] = useState("12");
  const [isPaid, setIsPaid] = useState(true);
  const [carryForward, setCarryForward] = useState(false);
  const [description, setDescription] = useState("");

  const openCreate = () => {
    setEditing(null);
    setCode("");
    setName("");
    setAnnualQuota("12");
    setIsPaid(true);
    setCarryForward(false);
    setDescription("");
    setIsModalOpen(true);
  };

  const openEdit = (lt: LeaveTypeConfig) => {
    setEditing(lt);
    setCode(lt.code);
    setName(lt.name);
    setAnnualQuota(String(lt.annualQuota));
    setIsPaid(lt.isPaid);
    setCarryForward(lt.carryForward);
    setDescription(lt.description);
    setIsModalOpen(true);
  };

  const handleSave = () => {
    if (!code.trim() || !name.trim()) {
      toast({ title: "Enter Leave Code and Name.", variant: "danger" });
      return;
    }

    let next: LeaveTypeConfig[];
    if (editing) {
      next = leaveTypes.map((l) =>
        l.id === editing.id
          ? {
              ...l,
              code: code.trim().toUpperCase(),
              name: name.trim(),
              annualQuota: Math.max(0, Number(annualQuota) || 0),
              isPaid,
              carryForward,
              description: description.trim(),
            }
          : l
      );
      toast({ title: "Leave type updated!", variant: "success" });
    } else {
      next = [
        ...leaveTypes,
        {
          id: `lt-${Date.now()}`,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          annualQuota: Math.max(0, Number(annualQuota) || 0),
          isPaid,
          carryForward,
          description: description.trim() || "School leave policy category",
        },
      ];
      toast({ title: "Leave type added!", variant: "success" });
    }

    setLeaveTypes(next);
    saveLeaveTypes(next);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    const next = leaveTypes.filter((l) => l.id !== id);
    setLeaveTypes(next);
    saveLeaveTypes(next);
    toast({ title: "Leave type removed", variant: "info" });
  };

  return (
    <div className="space-y-6 pb-12">
      <PageHeader
        title="Leave Types & Annual Quotas"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Staff & HR", href: "/staff" },
          { label: "Leave Type" },
        ]}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-[#2563EB] text-xs font-semibold">
            <CalendarDays className="h-3.5 w-3.5" /> {leaveTypes.length} Leave Policies
          </span>
        }
        actions={
          <Button
            variant="primary"
            size="sm"
            onClick={openCreate}
            leftIcon={<Plus className="h-3.5 w-3.5" />}
          >
            Add Leave Type
          </Button>
        }
      />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {leaveTypes.map((lt) => (
          <Card key={lt.id} className="border-slate-200/80 dark:border-slate-800 flex flex-col justify-between">
            <div>
              <CardHeader className="pb-3 flex flex-row items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#2563EB] font-mono text-[10px] font-bold border border-blue-200/70">
                      {lt.code}
                    </span>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-full text-[10px] font-bold",
                        lt.isPaid
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-rose-100 text-rose-700"
                      )}
                    >
                      {lt.isPaid ? "Paid Leave" : "Unpaid (LWP)"}
                    </span>
                  </div>
                  <CardTitle className="text-sm font-bold text-[#081B4B] dark:text-white mt-1.5">
                    {lt.name}
                  </CardTitle>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(lt)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#2563EB] hover:bg-blue-50 cursor-pointer"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(lt.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </CardHeader>
              <CardContent className="pt-0 text-xs space-y-2">
                <p className="text-slate-500">{lt.description}</p>
              </CardContent>
            </div>
            <div className="px-5 py-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500">
              <span>
                Quota: <strong className="text-[#081B4B] dark:text-white">{lt.annualQuota} Days / Yr</strong>
              </span>
              <span>{lt.carryForward ? "Carry Forward: Yes" : "Carry Forward: No"}</span>
            </div>
          </Card>
        ))}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? "Edit Leave Type" : "Add Leave Type"}
        size="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleSave}>
              {editing ? "Save Changes" : "Create Leave Type"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Input
              label="Code *"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. CL"
              className="uppercase font-mono font-bold"
            />
            <Input
              label="Leave Type Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Casual Leave"
              containerClassName="col-span-2"
            />
          </div>
          <Input
            label="Annual Quota (Days)"
            type="number"
            value={annualQuota}
            onChange={(e) => setAnnualQuota(e.target.value)}
          />
          <div className="flex items-center gap-6 text-xs pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPaid}
                onChange={(e) => setIsPaid(e.target.checked)}
                className="accent-[#2563EB]"
              />
              <span className="font-semibold text-slate-700">Paid Leave</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={carryForward}
                onChange={(e) => setCarryForward(e.target.checked)}
                className="accent-[#2563EB]"
              />
              <span className="font-semibold text-slate-700">Carry Forward Allowed</span>
            </label>
          </div>
          <Input
            label="Policy Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Eligibility and approval rules..."
          />
        </div>
      </Modal>
    </div>
  );
};
