"use client";

import React, { useState, useMemo, useRef } from "react";
import Link from "next/link";
import {
  Percent,
  Plus,
  Search,
  Users,
  Award,
} from "lucide-react";
import { PageHeader } from "@/components/ui/PageHeader";
import { Button } from "@/components/ui/Button";
import { Card, CardContent } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { FinanceNav } from "@/components/finance/FinanceNav";
import { MOCK_SCHOLARSHIPS } from "@/data/finance/mockData";
import { Scholarship, FeeCategory } from "@/types/finance";

const ALL_FEE_CATEGORIES: FeeCategory[] = [
  "Tuition Fee",
  "Admission Fee",
  "Registration Fee",
  "Examination Fee",
  "Transport Fee",
  "Library Fee",
  "Laboratory Fee",
  "Activity Fee",
  "Other Charges",
];

export const ScholarshipsView: React.FC = () => {
  const [scholarships, setScholarships] = useState<Scholarship[]>(MOCK_SCHOLARSHIPS);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState("All");

  // Modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const nextIdRef = useRef(10);
  const [formName, setFormName] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formCategory, setFormCategory] = useState<Scholarship["category"]>("Merit-based");
  const [formDiscountType, setFormDiscountType] = useState<"Percentage" | "Fixed Amount">("Percentage");
  const [formDiscountValue, setFormDiscountValue] = useState(20);
  const [formCriteria, setFormCriteria] = useState("");
  const [selectedFeeCats, setSelectedFeeCats] = useState<FeeCategory[]>(["Tuition Fee"]);

  const formatINR = (val: number) => {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(val);
  };

  const filteredScholarships = useMemo(() => {
    return scholarships.filter((item) => {
      const matchesCat =
        selectedCategoryFilter === "All" || item.category === selectedCategoryFilter;
      const matchesSearch =
        item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        item.eligibilityCriteria.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesCat && matchesSearch;
    });
  }, [scholarships, selectedCategoryFilter, searchQuery]);

  const stats = useMemo(() => {
    const totalBeneficiaries = scholarships.reduce((sum, s) => sum + s.totalAwardees, 0);
    const totalAmount = scholarships.reduce((sum, s) => sum + s.totalSanctionedAmount, 0);
    return { count: scholarships.length, totalBeneficiaries, totalAmount };
  }, [scholarships]);

  const toggleCategory = (cat: FeeCategory) => {
    if (selectedFeeCats.includes(cat)) {
      setSelectedFeeCats(selectedFeeCats.filter((c) => c !== cat));
    } else {
      setSelectedFeeCats([...selectedFeeCats, cat]);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName || !formCode) return;

    const newSch: Scholarship = {
      id: `sch-${++nextIdRef.current}`,
      name: formName,
      code: formCode,
      category: formCategory,
      discountType: formDiscountType,
      discountValue: Number(formDiscountValue),
      eligibilityCriteria: formCriteria || "Institutional criteria verified",
      applicableFeeCategories: selectedFeeCats,
      totalAwardees: 0,
      totalSanctionedAmount: 0,
      status: "Active",
      academicSession: "2026-2027",
    };

    setScholarships([newSch, ...scholarships]);
    setShowCreateModal(false);
    setFormName("");
    setFormCode("");
    setFormCriteria("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Scholarships & Fee Concessions"
        subtitle="Manage merit scholarships, sibling fee discounts, RTE quotas, and sports excellence concessions."
        breadcrumbs={[
          { label: "Finance", href: "/finance" },
          { label: "Scholarships" },
        ]}
        actions={
          <Button
            variant="primary"
            size="sm"
            iconOnly
            tooltip="Create Scholarship Scheme"
            onClick={() => setShowCreateModal(true)}
            leftIcon={<Plus className="w-4 h-4" />}
          />
        }
      />

      <FinanceNav />

      {/* KPI Stats Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="border border-slate-200/80 bg-white shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Active Scholarship Schemes
            </span>
            <Award className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{stats.count} Schemes</div>
          <div className="text-[11px] text-slate-500 mt-0.5">Academic Session 2026-27</div>
        </Card>

        <Card className="border border-emerald-200 bg-emerald-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              Total Beneficiary Students
            </span>
            <Users className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">
            {stats.totalBeneficiaries} Students
          </div>
          <div className="text-[11px] text-emerald-600/90 mt-0.5">
            14.3% of total student body subsidized
          </div>
        </Card>

        <Card className="border border-purple-200 bg-purple-50/40 shadow-xs p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-700 uppercase tracking-wider">
              Total Sanctioned Subsidy
            </span>
            <Percent className="w-4 h-4 text-purple-600" />
          </div>
          <div className="mt-2 text-2xl font-bold text-purple-700 font-mono">
            {formatINR(stats.totalAmount)}
          </div>
          <div className="text-[11px] text-purple-600 mt-0.5">Annual institutional budget</div>
        </Card>
      </div>

      {/* Filter and Search Bar */}
      <Card className="border border-slate-200/80 bg-white shadow-xs">
        <CardContent className="p-4 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Concession Category
              </label>
              <select
                value={selectedCategoryFilter}
                onChange={(e) => setSelectedCategoryFilter(e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-medium text-slate-800 bg-white"
              >
                <option value="All">All Categories</option>
                <option value="Merit-based">Merit-based</option>
                <option value="Sibling Concession">Sibling Concession</option>
                <option value="Staff Child">Staff Child Welfare</option>
                <option value="Sports / Talent">Sports / Talent</option>
                <option value="EWS / RTE">EWS / RTE Quota</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Search Schemes
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Scheme title, code (SCH-MERIT-25), or criteria keyword..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-8 pl-8 pr-2.5 rounded-md border border-slate-300 text-slate-800 bg-white placeholder:text-slate-400"
                />
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Schemes Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredScholarships.map((sch) => (
          <Card
            key={sch.id}
            className="border border-slate-200/80 bg-white shadow-xs hover:border-blue-400 transition-all flex flex-col justify-between"
          >
            <div className="p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-mono font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded uppercase">
                    {sch.code}
                  </span>
                  <h3 className="font-bold text-sm text-slate-900 mt-1.5 leading-snug">
                    {sch.name}
                  </h3>
                </div>
                <span className="text-xs px-2.5 py-0.5 rounded-full font-bold bg-emerald-100 text-emerald-800">
                  {sch.status}
                </span>
              </div>

              {/* Discount Value Badge */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500 font-medium">Concession Value</div>
                  <div className="text-xl font-extrabold text-blue-600 font-mono mt-0.5">
                    {sch.discountValue}
                    {sch.discountType === "Percentage" ? "% Discount" : " INR Off"}
                  </div>
                </div>
                <div className="text-right text-xs">
                  <span className="font-semibold text-slate-800 block">
                    {sch.totalAwardees} Beneficiaries
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono font-medium">
                    {formatINR(sch.totalSanctionedAmount)}
                  </span>
                </div>
              </div>

              <div className="text-xs text-slate-600 space-y-1">
                <div>
                  <strong className="text-slate-700">Category: </strong>
                  <span>{sch.category}</span>
                </div>
                <div>
                  <strong className="text-slate-700">Criteria: </strong>
                  <span className="text-slate-600">{sch.eligibilityCriteria}</span>
                </div>
              </div>

              {/* Fee Heads Covered */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-1">
                {sch.applicableFeeCategories.map((cat) => (
                  <span
                    key={cat}
                    className="text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded font-medium"
                  >
                    {cat}
                  </span>
                ))}
              </div>
            </div>

            <div className="p-3 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="text-slate-500">Session {sch.academicSession}</span>
              <Link
                href="/finance/assignments"
                className="text-blue-600 font-semibold hover:underline"
              >
                Assign to Students &rarr;
              </Link>
            </div>
          </Card>
        ))}
      </div>

      {/* Create Scholarship Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title="Create Scholarship or Concession Scheme"
        size="lg"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="md:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Scheme Title *</label>
              <input
                type="text"
                required
                placeholder="e.g. Science Olympiad Medalist Scholarship"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Scheme Code *</label>
              <input
                type="text"
                required
                placeholder="e.g. SCH-OLYMPIAD-40"
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 font-mono text-xs uppercase"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as Scholarship["category"])}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              >
                <option value="Merit-based">Merit-based</option>
                <option value="Sibling Concession">Sibling Concession</option>
                <option value="Staff Child">Staff Child</option>
                <option value="Sports / Talent">Sports / Talent</option>
                <option value="EWS / RTE">EWS / RTE</option>
                <option value="Special Discretion">Special Discretion</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Discount Type</label>
              <select
                value={formDiscountType}
                onChange={(e) => setFormDiscountType(e.target.value as "Percentage" | "Fixed Amount")}
                className="w-full h-8 px-2 border border-slate-300 rounded text-slate-800 text-xs"
              >
                <option value="Percentage">Percentage (%)</option>
                <option value="Fixed Amount">Fixed Amount (₹ INR)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Discount Value ({formDiscountType === "Percentage" ? "%" : "₹"}) *
              </label>
              <input
                type="number"
                min="1"
                required
                value={formDiscountValue}
                onChange={(e) => setFormDiscountValue(Number(e.target.value))}
                className="w-full h-8 px-3 border border-slate-300 rounded text-slate-800 text-xs font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Applicable Fee Component Heads
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ALL_FEE_CATEGORIES.map((cat) => {
                const isSelected = selectedFeeCats.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCategory(cat)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-all ${
                      isSelected
                        ? "border-blue-600 bg-blue-50 text-blue-700 shadow-2xs"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Eligibility & Verification Criteria *
            </label>
            <textarea
              required
              rows={2}
              placeholder="Detailed statutory or merit condition required for sanction..."
              value={formCriteria}
              onChange={(e) => setFormCriteria(e.target.value)}
              className="w-full p-2 border border-slate-300 rounded text-slate-800 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              type="button"
              onClick={() => setShowCreateModal(false)}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Publish Scheme
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
