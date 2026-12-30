"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Bus, Lock, Phone, Building2, AlertCircle, Loader2 } from "lucide-react";

export default function DriverPinLoginPage() {
  const router = useRouter();
  const [schoolCode, setSchoolCode] = useState("SRPS-01");
  const [mobile, setMobile] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/driver-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolCode: schoolCode.trim(),
          mobile: mobile.trim(),
          pin: pin.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setError(data?.message || "Invalid mobile number or 4-digit PIN.");
        return;
      }
      router.replace(data.redirectTo || "/transport/boarding");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-[#061838] via-[#06345C] to-[#087E91] p-4">
      <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl">
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FACC15] text-[#06345C] shadow-md">
            <Bus className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-extrabold text-[#06345C]">Driver Portal</h1>
          <p className="mt-0.5 text-xs font-medium text-slate-500">
            Login with your Mobile Number &amp; 4-Digit PIN
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              School Code
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <Building2 className="h-4 w-4 text-slate-400" />
              <input
                required
                value={schoolCode}
                onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                placeholder="SRPS-01"
                className="w-full bg-transparent font-mono text-sm font-bold text-slate-900 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              Registered Mobile Number
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <Phone className="h-4 w-4 text-slate-400" />
              <input
                required
                type="tel"
                maxLength={10}
                value={mobile}
                onChange={(e) => setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="9876543210"
                className="w-full bg-transparent font-mono text-sm font-bold text-slate-900 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-bold uppercase text-slate-500">
              4-Digit PIN
            </label>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
              <Lock className="h-4 w-4 text-slate-400" />
              <input
                required
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 4))}
                placeholder="••••"
                className="w-full bg-transparent font-mono text-lg font-extrabold tracking-[0.5em] text-slate-900 outline-none"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || pin.length !== 4 || mobile.length !== 10}
            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#06345C] py-3 text-sm font-extrabold text-white shadow-md transition hover:bg-[#085A8C] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {loading ? "Signing In..." : "Enter Bus Attendance"}
          </button>
        </form>

        <p className="mt-5 text-center text-[10.5px] font-semibold text-slate-400">
          SchoolIQ Powered by AnvayRobo • Restricted Driver Access
        </p>
      </div>
    </div>
  );
}
