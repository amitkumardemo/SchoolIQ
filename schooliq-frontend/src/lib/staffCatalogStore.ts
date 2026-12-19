"use client";

import { Department, Designation } from "@/types/staff";

const CUSTOM_DEPARTMENTS_KEY = "schooliq_custom_departments";
const CUSTOM_DESIGNATIONS_KEY = "schooliq_custom_designations";
const DESIGNATION_SALARIES_KEY = "schooliq_designation_salaries";
const ADVANCE_SALARY_KEY = "schooliq_advance_salaries";
const LEAVE_TYPES_KEY = "schooliq_leave_types";
const PAYROLL_STATUS_KEY = "schooliq_payroll_status";

export const DEFAULT_DEPARTMENTS = [
  "Academics",
  "STEM & Robotics",
  "Department of Science",
  "Mathematics",
  "Computer Science",
  "Languages & Humanities",
  "Sports & Physical Education",
  "Administration",
  "Accounts & Finance",
];

export const DEFAULT_DESIGNATIONS = [
  "Robotics & STEM Trainer",
  "Post Graduate Teacher (PGT)",
  "Trained Graduate Teacher (TGT)",
  "Primary Teacher (PRT)",
  "Principal",
  "Vice Principal",
  "Academic Coordinator",
  "Lab Instructor",
  "Sports Coach",
  "Accountant",
  "Administrative Officer",
];

export const DEFAULT_DESIGNATION_SALARIES: Record<string, number> = {
  "Robotics & STEM Trainer": 35000,
  "Post Graduate Teacher (PGT)": 42000,
  "Trained Graduate Teacher (TGT)": 32000,
  "Primary Teacher (PRT)": 25000,
  Principal: 75000,
  "Vice Principal": 58000,
  "Academic Coordinator": 40000,
  "Lab Instructor": 22000,
  "Sports Coach": 26000,
  Accountant: 30000,
  "Administrative Officer": 32000,
};

export interface AdvanceSalaryRecord {
  id: string;
  membershipId: string;
  employeeId: string;
  staffName: string;
  designation: string;
  amount: number;
  reason: string;
  issueDate: string;
  deductMonth: string; // YYYY-MM
  status: "Pending Recovery" | "Recovered";
}

export interface LeaveTypeConfig {
  id: string;
  code: string;
  name: string;
  annualQuota: number;
  isPaid: boolean;
  carryForward: boolean;
  description: string;
}

export const DEFAULT_LEAVE_TYPES: LeaveTypeConfig[] = [
  {
    id: "lt-cl",
    code: "CL",
    name: "Casual Leave",
    annualQuota: 12,
    isPaid: true,
    carryForward: false,
    description: "Short-term personal or urgent leave with full pay.",
  },
  {
    id: "lt-sl",
    code: "SL",
    name: "Sick / Medical Leave",
    annualQuota: 10,
    isPaid: true,
    carryForward: true,
    description: "Health & medical recovery leave with doctor note if > 2 days.",
  },
  {
    id: "lt-el",
    code: "EL",
    name: "Earned / Privilege Leave",
    annualQuota: 15,
    isPaid: true,
    carryForward: true,
    description: "Accrued annual leave for vacation or planned breaks.",
  },
  {
    id: "lt-lwp",
    code: "LWP",
    name: "Leave Without Pay",
    annualQuota: 30,
    isPaid: false,
    carryForward: false,
    description: "Unpaid leave deducted pro-rata from monthly salary.",
  },
];

export function getCustomDepartments(): Department[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_DEPARTMENTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Department[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomDepartments(list: Department[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUSTOM_DEPARTMENTS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function getCustomDesignations(): Designation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_DESIGNATIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as Designation[]) : [];
  } catch {
    return [];
  }
}

export function saveCustomDesignations(list: Designation[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CUSTOM_DESIGNATIONS_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function getDesignationSalaries(): Record<string, number> {
  if (typeof window === "undefined") return { ...DEFAULT_DESIGNATION_SALARIES };
  try {
    const raw = window.localStorage.getItem(DESIGNATION_SALARIES_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return { ...DEFAULT_DESIGNATION_SALARIES, ...(parsed || {}) };
  } catch {
    return { ...DEFAULT_DESIGNATION_SALARIES };
  }
}

export function setDesignationSalary(title: string, salary: number): void {
  if (typeof window === "undefined" || !title.trim()) return;
  try {
    const current = getDesignationSalaries();
    current[title.trim()] = Math.max(0, Number(salary) || 0);
    window.localStorage.setItem(DESIGNATION_SALARIES_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function getAdvanceSalaries(): AdvanceSalaryRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ADVANCE_SALARY_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? (parsed as AdvanceSalaryRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveAdvanceSalaries(list: AdvanceSalaryRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ADVANCE_SALARY_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function getLeaveTypes(): LeaveTypeConfig[] {
  if (typeof window === "undefined") return DEFAULT_LEAVE_TYPES;
  try {
    const raw = window.localStorage.getItem(LEAVE_TYPES_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) && parsed.length > 0
      ? (parsed as LeaveTypeConfig[])
      : DEFAULT_LEAVE_TYPES;
  } catch {
    return DEFAULT_LEAVE_TYPES;
  }
}

export function saveLeaveTypes(list: LeaveTypeConfig[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LEAVE_TYPES_KEY, JSON.stringify(list));
  } catch {
    // ignore
  }
}

export function getPayrollPaidMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PAYROLL_STATUS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function savePayrollPaidMap(map: Record<string, boolean>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(PAYROLL_STATUS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}
