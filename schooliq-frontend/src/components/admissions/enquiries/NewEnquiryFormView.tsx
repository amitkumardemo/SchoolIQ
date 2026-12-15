"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { EnquirySource } from "@/types/admissions";
import {
  apiCreateEnquiry,
  apiFetchCounsellors,
  StaffCounsellor,
} from "@/services/admissionsApiService";

export const NewEnquiryFormView: React.FC = () => {
  const router = useRouter();
  const toast = useToast();

  const [counsellors, setCounsellors] = useState<StaffCounsellor[]>([]);
  const [classOptions, setClassOptions] = useState<string[]>([
    "Nursery",
    "LKG",
    "UKG",
    "Class 1",
    "Class 2",
    "Class 3",
    "Class 4",
    "Class 5",
    "Class 6",
    "Class 7",
    "Class 8",
    "Class 9",
    "Class 10",
    "Class 11",
    "Class 12",
  ]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    studentName: "",
    dateOfBirth: "",
    gender: "Male" as "Male" | "Female" | "Other",
    parentName: "",
    relationship: "Father" as "Father" | "Mother" | "Guardian",
    mobileNumber: "",
    email: "",
    interestedClass: "Class 1",
    previousSchool: "",
    source: "Campus Walk-in" as EnquirySource,
    address: "",
    city: "",
    assignedCounsellor: "",
    notes: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void apiFetchCounsellors().then((res) => {
      if (active && res.success) {
        setCounsellors(res.data);
        if (res.data.length > 0) {
          setForm((prev) =>
            prev.assignedCounsellor
              ? prev
              : { ...prev, assignedCounsellor: res.data[0].name }
          );
        }
      }
    });
    void fetch("/api/academics/classes", { cache: "no-store" })
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.success && Array.isArray(json.classes) && json.classes.length > 0) {
          const names = Array.from(
            new Set(json.classes.map((c: { name: string }) => c.name).filter(Boolean))
          ) as string[];
          if (names.length > 0) {
            setClassOptions(names);
            setForm((prev) => ({
              ...prev,
              interestedClass: names.includes(prev.interestedClass)
                ? prev.interestedClass
                : names[0],
            }));
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!form.studentName.trim()) errs.studentName = "Student full name is required";
    if (!form.parentName.trim()) errs.parentName = "Parent or guardian name is required";
    if (!form.mobileNumber.trim()) {
      errs.mobileNumber = "Primary mobile number is required";
    } else if (!/^[0-9+ -]{10,16}$/.test(form.mobileNumber.trim())) {
      errs.mobileNumber = "Please enter a valid 10-digit mobile number";
    }
    if (form.email.trim() && !/^\S+@\S+\.\S+$/.test(form.email.trim())) {
      errs.email = "Please enter a valid email address";
    }
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast.error(
        "Form Validation Error",
        "Please fill in all mandatory fields before submitting."
      );
      return;
    }

    setSubmitting(true);
    const matchedStaff = counsellors.find(
      (c) => c.name === form.assignedCounsellor
    );

    const res = await apiCreateEnquiry({
      studentName: form.studentName.trim(),
      dateOfBirth: form.dateOfBirth || undefined,
      gender: form.gender,
      parentName: form.parentName.trim(),
      relationship: form.relationship,
      mobileNumber: form.mobileNumber.trim(),
      email: form.email.trim() || undefined,
      interestedClass: form.interestedClass,
      previousSchool: form.previousSchool.trim() || undefined,
      source: form.source,
      address: form.address.trim() || undefined,
      city: form.city.trim() || undefined,
      assignedCounsellorId: matchedStaff?.id,
      assignedCounsellorName:
        matchedStaff?.name || form.assignedCounsellor || undefined,
      notes: form.notes.trim() || undefined,
    });
    setSubmitting(false);

    if (!res.success) {
      toast.error(
        "Failed to Save Enquiry",
        res.error || "Could not persist enquiry to database."
      );
      return;
    }

    window.dispatchEvent(new CustomEvent("schooliq_enquiries_updated"));
    toast.success(
      "Enquiry Saved to Database",
      `${res.data?.enquiryNumber || "Enquiry"} for ${form.studentName} is live in the Admissions funnel.`
    );
    router.push("/admissions/enquiries");
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <PageHeader
        title="Register New Enquiry"
        subtitle="Capture prospective student information, parent contact, and assign a school counsellor"
        breadcrumbs={[
          { label: "Admissions CRM", href: "/admissions/overview" },
          { label: "Enquiries", href: "/admissions/enquiries" },
          { label: "New Enquiry" },
        ]}
        actions={
          <Link href="/admissions/enquiries">
            <Button
              variant="outline"
              size="sm"
              icon={<ArrowLeft className="h-4 w-4" />}
            >
              Back to Enquiries
            </Button>
          </Link>
        }
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold text-slate-900">
              1. Student Details
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input
              label="Student Full Name *"
              placeholder="e.g. Aarav Sharma"
              value={form.studentName}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              error={errors.studentName}
            />

            <Input
              label="Date of Birth"
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
            />

            <Select
              label="Gender"
              value={form.gender}
              onChange={(e) =>
                setForm({
                  ...form,
                  gender: e.target.value as "Male" | "Female" | "Other",
                })
              }
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </Select>

            <Select
              label="Interested Class *"
              value={form.interestedClass}
              onChange={(e) => setForm({ ...form, interestedClass: e.target.value })}
            >
              {classOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>

            <div className="sm:col-span-2">
              <Input
                label="Previous School Attended"
                placeholder="Previous institution name"
                value={form.previousSchool}
                onChange={(e) =>
                  setForm({ ...form, previousSchool: e.target.value })
                }
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold text-slate-900">
              2. Parent &amp; Contact Details
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Input
              label="Parent / Guardian Name *"
              placeholder="Full name"
              value={form.parentName}
              onChange={(e) => setForm({ ...form, parentName: e.target.value })}
              error={errors.parentName}
            />

            <Select
              label="Relationship"
              value={form.relationship}
              onChange={(e) =>
                setForm({
                  ...form,
                  relationship: e.target.value as "Father" | "Mother" | "Guardian",
                })
              }
            >
              <option value="Father">Father</option>
              <option value="Mother">Mother</option>
              <option value="Guardian">Guardian</option>
            </Select>

            <Input
              label="Primary Contact Number *"
              placeholder="+91 98XXXXXXXX"
              value={form.mobileNumber}
              onChange={(e) =>
                setForm({ ...form, mobileNumber: e.target.value })
              }
              error={errors.mobileNumber}
            />

            <Input
              label="Email Address"
              type="email"
              placeholder="parent@email.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              error={errors.email}
            />

            <Input
              label="City"
              placeholder="e.g. Noida / Lucknow / Jaipur"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />

            <div className="sm:col-span-3">
              <Input
                label="Residential Address"
                placeholder="House no., street, locality"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm font-bold text-slate-900">
              3. CRM Intake &amp; Counsellor Assignment
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Enquiry Source"
              value={form.source}
              onChange={(e) =>
                setForm({ ...form, source: e.target.value as EnquirySource })
              }
            >
              <option value="Website">Website Form</option>
              <option value="Campus Walk-in">Campus Walk-in</option>
              <option value="Parent Referral">Parent Referral</option>
              <option value="Social Media">Social Media</option>
              <option value="Google Ads">Google Ads</option>
              <option value="Education Fair">Education Fair</option>
              <option value="Phone Enquiry">Inbound Phone Enquiry</option>
            </Select>

            <Select
              label="Assign to School Counsellor"
              value={form.assignedCounsellor}
              onChange={(e) =>
                setForm({ ...form, assignedCounsellor: e.target.value })
              }
            >
              <option value="">
                {counsellors.length === 0
                  ? "Unassigned (No active staff counsellors yet)"
                  : "Select Counsellor"}
              </option>
              {counsellors.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name} ({c.role})
                </option>
              ))}
            </Select>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Parent Requirements / Initial Notes
              </label>
              <textarea
                rows={3}
                placeholder="Key queries, sibling details, transport or academic requirements..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#00BFA6] focus:outline-hidden"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link href="/admissions/enquiries">
            <Button variant="outline" type="button">
              Discard
            </Button>
          </Link>
          <Button variant="teal" type="submit" size="md" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin mr-1.5" />
                Saving...
              </>
            ) : (
              "Save & Intake Enquiry"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};
