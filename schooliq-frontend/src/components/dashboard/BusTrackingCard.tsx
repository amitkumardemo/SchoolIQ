"use client";

import React from "react";
import { Bus, MapPin, Navigation } from "lucide-react";
import { BusTrackingItem } from "@/types/dashboard";

interface BusTrackingCardProps {
  buses: BusTrackingItem[];
}

export const BusTrackingCard: React.FC<BusTrackingCardProps> = ({ buses }) => {
  const getStatusBadge = (status: BusTrackingItem["status"]) => {
    switch (status) {
      case "on-time":
        return { label: "On Route", bg: "bg-[#ECFDF5] dark:bg-emerald-500/15 text-[#059669] dark:text-[#34D399]" };
      case "at-stop":
        return { label: "At School", bg: "bg-[#EFF6FF] dark:bg-blue-500/15 text-[#2563EB] dark:text-[#60A5FA]" };
      case "delayed":
        return { label: "Delayed", bg: "bg-[#FEE2E2] dark:bg-rose-500/15 text-[#DC2626] dark:text-[#FB7185]" };
      default:
        return { label: "In Depot", bg: "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300" };
    }
  };

  const hasBuses = buses && buses.length > 0;

  return (
    <div className="relative flex flex-col justify-between rounded-2xl bg-white dark:bg-[#111B30] p-5 border border-slate-100 dark:border-[#253456] shadow-[0_4px_16px_rgba(15,23,42,0.03)] h-full">
      {/* Header */}
      <div className="flex items-center justify-between pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-[#60A5FA]">
            <Bus className="h-4 w-4" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
            Bus Tracking (Live)
          </h3>
        </div>

        {/* Dynamic Active Buses Badge */}
        <span className="flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              hasBuses ? "bg-[#10B981] animate-pulse" : "bg-slate-400"
            }`}
          />
          {hasBuses ? `${buses.length} Active Buses` : "0 Active Buses"}
        </span>
      </div>

      {/* Split Content OR Proper Empty State */}
      {!hasBuses ? (
        <div className="flex flex-col items-center justify-center text-center p-6 my-auto min-h-[190px]">
          <div className="w-12 h-12 rounded-2xl bg-slate-50 dark:bg-slate-800 border border-slate-200/80 dark:border-[#253456] text-slate-400 flex items-center justify-center mb-2.5 shadow-2xs">
            <Navigation className="h-6 w-6 text-slate-400" />
          </div>
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">No Active Transport Fleet Configured</p>
          <p className="text-[11px] text-slate-400 max-w-xs mt-1 leading-normal">
            Assign school buses, GPS telematics hardware, and driver routes in the Transport Module to monitor live campus fleets.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 flex-1 items-center">
          {/* Map Simulation Visual (8 Cols) */}
          <div className="md:col-span-8 relative h-48 w-full rounded-2xl bg-[#EBF2F7] dark:bg-[#0B162C] overflow-hidden border border-slate-200/60 dark:border-[#253456] shadow-inner">
            <svg className="absolute inset-0 w-full h-full" xmlns="http://www.w3.org/2000/svg">
              <path d="M -10 40 L 400 40" stroke="#FFFFFF" strokeWidth="8" />
              <path d="M -10 110 L 400 110" stroke="#FFFFFF" strokeWidth="12" />
              <path d="M -10 160 L 400 160" stroke="#FFFFFF" strokeWidth="6" />
              <path d="M 60 -10 L 60 220" stroke="#FFFFFF" strokeWidth="10" />
              <path d="M 180 -10 L 180 220" stroke="#FFFFFF" strokeWidth="14" />
              <path d="M 280 -10 L 280 220" stroke="#FFFFFF" strokeWidth="8" />
              <path
                d="M 60 110 L 180 110 L 180 40 L 280 40"
                stroke="#00BFA6"
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray="6 4"
                fill="none"
              />
            </svg>

            {/* School Campus Landmark Pin */}
            <div className="absolute top-7 left-12 flex items-center gap-1.5 rounded-lg bg-white/95 dark:bg-[#111B30]/95 px-2 py-1 shadow-md border border-slate-200/50 dark:border-[#253456] text-[10px] font-bold text-slate-800 dark:text-slate-100 z-10">
              <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
              <span>Campus Gate</span>
            </div>

            {/* Moving Bus 04 Simulation Marker */}
            <div className="absolute top-24 left-36 z-20 flex flex-col items-center -translate-x-1/2 -translate-y-1/2">
              <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-[#00BFA6] text-white shadow-lg ring-4 ring-[#00BFA6]/20">
                <Bus className="h-4 w-4" />
              </div>
              <span className="mt-1 rounded-md bg-slate-900/90 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm">
                Bus 04 (On Route)
              </span>
            </div>
          </div>

          {/* Compact Bus List (4 Cols) */}
          <div className="md:col-span-4 flex flex-col justify-center space-y-2.5">
            {buses.slice(0, 3).map((bus) => {
              const badge = getStatusBadge(bus.status);
              return (
                <div
                  key={bus.id}
                  className="rounded-xl border border-slate-100 dark:border-[#253456] bg-slate-50/70 dark:bg-[#182542]/80 p-2.5 transition-all hover:bg-slate-50 dark:hover:bg-[#182542]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900 dark:text-slate-100">{bus.vehicleNo}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[9.5px] font-bold ${badge.bg}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[10.5px] font-medium text-slate-500 truncate">
                    {bus.routeName}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="flex items-center gap-0.5">
                      <MapPin className="h-2.5 w-2.5 text-[#00BFA6]" />
                      <span>{bus.currentStop}</span>
                    </span>
                    <span>{bus.speedKmH} km/h</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
