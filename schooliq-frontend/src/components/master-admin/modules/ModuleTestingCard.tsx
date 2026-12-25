"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Layers,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  HelpCircle,
  Play,
  History,
  Settings,
  ArrowUpRight,
  Cpu,
  Shield,
  Database,
  Server,
  Layout,
  FileCode,
  Share2,
  Workflow,
  Loader2,
  Info,
} from "lucide-react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  ModuleDefinition,
  ModuleKey,
  ModuleTestReport,
  ModuleAvailabilityStatus,
} from "@/types/masterAdmin";
import {
  MODULE_DEPENDENCIES_MAP,
  MODULE_HARDWARE_MAP,
  MODULE_ROUTE_MAP,
  MODULE_VERSION_MAP,
} from "@/services/moduleTestingService";
import { CENTRAL_MODULES_CATALOG } from "@/data/subModulesCatalog";

interface ModuleTestingCardProps {
  module: ModuleDefinition;
  testReport: ModuleTestReport;
  isRunningTests: boolean;
  onRunTests: (modKey: ModuleKey) => void;
  onOpenConfig: (mod: ModuleDefinition) => void;
  onOpenHistory: (modKey: ModuleKey) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export const ModuleTestingCard: React.FC<ModuleTestingCardProps> = ({
  module,
  testReport,
  isRunningTests,
  onRunTests,
  onOpenConfig,
  onOpenHistory,
  isExpanded: externalIsExpanded,
  onToggleExpand,
}) => {
  const router = useRouter();
  const [internalIsExpanded, setInternalIsExpanded] = useState(false);
  const isExpanded = externalIsExpanded !== undefined ? externalIsExpanded : internalIsExpanded;
  const toggleExpanded = onToggleExpand || (() => setInternalIsExpanded((prev) => !prev));

  const [availabilityStatus, setAvailabilityStatus] =
    useState<ModuleAvailabilityStatus>("Active");

  const hardware = MODULE_HARDWARE_MAP[module.key];
  const dependencies = MODULE_DEPENDENCIES_MAP[module.key] || ["Platform Core"];
  const version = MODULE_VERSION_MAP[module.key] || "v2.0.0";
  const route = MODULE_ROUTE_MAP[module.key] || "/academics";
  const catalogEntry = CENTRAL_MODULES_CATALOG.find((c) => c.key === module.key);

  const handleOpenRoute = () => {
    router.push(route);
  };

  // Status badge styling helper
  const renderTestingStatusBadge = (status: ModuleTestReport["testingStatus"]) => {
    switch (status) {
      case "Passed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            Passed
          </span>
        );
      case "Partially Tested":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            Partially Tested
          </span>
        );
      case "Failed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3 h-3 text-rose-600" />
            Failed
          </span>
        );
      case "Running":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 text-blue-700 border border-blue-200 animate-pulse">
            <Loader2 className="w-3 h-3 text-blue-600 animate-spin" />
            Running Tests...
          </span>
        );
      case "Not Tested":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
            <HelpCircle className="w-3 h-3 text-slate-400" />
            Not Tested
          </span>
        );
    }
  };

  const getCategoryIcon = (cat: string) => {
    switch (cat) {
      case "frontend_ui":
        return Layout;
      case "backend_api":
        return Server;
      case "database":
        return Database;
      case "crud_operations":
        return FileCode;
      case "auth_rbac":
        return Shield;
      case "tenant_isolation":
        return Shield;
      case "integration":
        return Share2;
      case "functional_workflow":
        return Workflow;
      default:
        return Layers;
    }
  };

  return (
    <Card
      className={`border bg-white shadow-xs rounded-2xl transition-all duration-200 overflow-hidden ${
        isExpanded
          ? "border-blue-300 ring-2 ring-blue-500/10 shadow-md col-span-1 md:col-span-2 lg:col-span-3"
          : "border-slate-200/80 hover:shadow-md hover:border-slate-300"
      }`}
    >
      {/* 1. CRYSTAL-CLEAR CARD HEADER (HEADING + DESCRIPTION + ICON-ONLY HOVER PILL BUTTONS) */}
      <div className="p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white flex items-center justify-center shrink-0 shadow-sm shadow-blue-600/20">
                <Layers className="w-5 h-5" />
              </div>
              <h3 className="font-extrabold text-[15px] text-slate-900 tracking-tight leading-snug">
                {module.name}
              </h3>
            </div>

            <button
              type="button"
              onClick={toggleExpanded}
              className={`no-btn-anim w-8 h-8 rounded-xl flex items-center justify-center border transition-all cursor-pointer shrink-0 ${
                isExpanded
                  ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                  : "bg-slate-50 border-slate-200 text-slate-500 hover:bg-blue-50 hover:text-blue-600 hover:border-blue-200"
              }`}
              title={isExpanded ? "Hide Sub-Modules" : "View Sub-Modules"}
            >
              {isExpanded ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Clean Description Only */}
          <p className="text-xs text-slate-600 mt-3 leading-relaxed">
            {module.description}
          </p>

          {/* Hardware Requirement Badge (if any) */}
          {hardware && (
            <div className="mt-3 px-3 py-1.5 rounded-xl bg-amber-50/80 border border-amber-200 text-amber-900 text-[11px] font-semibold flex items-center gap-2">
              <Cpu className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>
                Hardware: <strong className="font-bold">{hardware.name}</strong>
              </span>
            </div>
          )}
        </div>

        {/* Icon-Only Expandable Pill Action Buttons (Logout-Style Hover Animation) */}
        <div className="mt-4 pt-3.5 border-t border-slate-100 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenConfig(module)}
              title="Configure"
              className="uiverse-pill-btn uiverse-pill-sm bg-slate-800 hover:bg-slate-900 text-white text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <Settings className="w-4 h-4" />
              </span>
              <span className="uiverse-pill-label text-[11px]">Configure</span>
            </button>

            <button
              type="button"
              onClick={handleOpenRoute}
              title="Open Module"
              className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 hover:bg-blue-700 text-white text-xs cursor-pointer"
            >
              <span className="uiverse-pill-icon">
                <ArrowUpRight className="w-4 h-4" />
              </span>
              <span className="uiverse-pill-label text-[11px]">Open</span>
            </button>

            <button
              type="button"
              onClick={() => onRunTests(module.key)}
              disabled={isRunningTests}
              title="Run Tests"
              className="uiverse-pill-btn uiverse-pill-sm bg-teal-600 hover:bg-teal-700 text-white text-xs cursor-pointer disabled:opacity-60"
            >
              <span className="uiverse-pill-icon">
                {isRunningTests ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
              </span>
              <span className="uiverse-pill-label text-[11px]">
                {isRunningTests ? "Testing..." : "Run Tests"}
              </span>
            </button>
          </div>

          <button
            type="button"
            onClick={toggleExpanded}
            title={isExpanded ? "Hide Sub-Modules" : "Sub-Modules"}
            className={`uiverse-pill-btn uiverse-pill-sm text-xs cursor-pointer ${
              isExpanded
                ? "bg-indigo-600 text-white"
                : "bg-indigo-50 text-indigo-700 hover:bg-indigo-600 hover:text-white border border-indigo-200"
            }`}
          >
            <span className="uiverse-pill-icon">
              <Layers className="w-4 h-4" />
            </span>
            <span className="uiverse-pill-label text-[11px]">
              {isExpanded
                ? "Hide"
                : `Sub-Modules (${catalogEntry?.subModules.length ?? 0})`}
            </span>
          </button>
        </div>

        {/* Hidden compatibility keep for unused helper lint safety */}
        <span className="sr-only">
          {availabilityStatus} {version} {renderTestingStatusBadge(testReport.testingStatus)}
        </span>
      </div>

      {/* 2. EXPANDED DROPDOWN / ACCORDION SECTION (REQUIREMENTS 1 & 2) */}
      {isExpanded && (
        <div className="bg-slate-50/70 border-t border-slate-200/80 p-5 space-y-6 animate-in slide-in-from-top-2 duration-200">
          {/* Metadata & Architecture Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {/* Version & Release */}
            <div className="p-3 bg-white rounded-xl border border-slate-200/70 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Platform Release
              </span>
              <p className="font-mono font-bold text-slate-900 mt-0.5">
                {version} (Production)
              </p>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                Multi-Tenant Isolated Engine
              </span>
            </div>

            {/* Availability Status Selector (Requirement 5A) */}
            <div className="p-3 bg-white rounded-xl border border-slate-200/70 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Availability Status
              </span>
              <select
                value={availabilityStatus}
                onChange={(e) =>
                  setAvailabilityStatus(e.target.value as ModuleAvailabilityStatus)
                }
                className="mt-1 w-full text-xs font-bold border border-slate-200 rounded-lg px-2 py-1 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="Active">Active (Ready for Schools)</option>
                <option value="Maintenance">Maintenance Mode</option>
                <option value="Inactive">Inactive / Suspended</option>
              </select>
            </div>

            {/* Testing Health Status (Requirement 5B) */}
            <div className="p-3 bg-white rounded-xl border border-slate-200/70 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Testing Status
              </span>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  {testReport.passCount} of {testReport.tests.length} Passed
                </span>
                {renderTestingStatusBadge(testReport.testingStatus)}
              </div>
              <span className="text-[10px] text-slate-400 block mt-0.5">
                {testReport.lastTestedAt
                  ? `Last tested: ${new Date(testReport.lastTestedAt).toLocaleTimeString()}`
                  : "Never executed"}
              </span>
            </div>

            {/* Readiness Score */}
            <div className="p-3 bg-white rounded-xl border border-slate-200/70 shadow-2xs">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Readiness Evaluation
              </span>
              <div className="mt-1 flex items-center justify-between">
                <span className="font-bold text-slate-900">
                  {testReport.readiness.readinessLevel}
                </span>
                <span className="font-bold font-mono text-xs text-blue-600">
                  {testReport.readiness.readinessScore}%
                </span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
                <div
                  className="bg-blue-600 h-1.5 rounded-full"
                  style={{ width: `${testReport.readiness.readinessScore}%` }}
                />
              </div>
            </div>
          </div>

          {/* Module Dependencies & Readiness Notes */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* Dependencies */}
            <div className="p-4 bg-white rounded-xl border border-slate-200/70 shadow-2xs">
              <h4 className="font-bold text-xs text-slate-900 flex items-center gap-1.5 mb-2">
                <Share2 className="w-3.5 h-3.5 text-blue-600" />
                Dependencies &amp; Integrations
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {dependencies.map((dep, dIdx) => (
                  <span
                    key={dIdx}
                    className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-medium"
                  >
                    {dep}
                  </span>
                ))}
              </div>
            </div>

            {/* Readiness Notes */}
            <div className="p-4 bg-white rounded-xl border border-slate-200/70 shadow-2xs">
              <h4 className="font-bold text-xs text-slate-900 flex items-center gap-1.5 mb-2">
                <Info className="w-3.5 h-3.5 text-teal-600" />
                Platform Readiness Checklist
              </h4>
              <div className="space-y-1">
                {testReport.readiness.readinessNotes.map((note, nIdx) => (
                  <p
                    key={nIdx}
                    className={`text-[11px] font-medium ${
                      note.startsWith("✓")
                        ? "text-emerald-700"
                        : note.startsWith("⚠")
                        ? "text-amber-700"
                        : "text-rose-700"
                    }`}
                  >
                    {note}
                  </p>
                ))}
              </div>
            </div>
          </div>

          {/* Granular Sub-Modules & Components Architecture (User Requirement) */}
          {catalogEntry && catalogEntry.subModules.length > 0 && (
            <div className="bg-white p-4.5 rounded-2xl border border-slate-200/80 shadow-2xs space-y-3">
              <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-blue-600" />
                  <h4 className="font-bold text-xs sm:text-sm text-slate-900">
                    Included Sub-Modules &amp; Feature Engines ({catalogEntry.subModules.length})
                  </h4>
                </div>
                <span className="text-[10px] font-bold text-teal-600 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full uppercase">
                  Included in Central Engine
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {catalogEntry.subModules.map((sub) => (
                  <div
                    key={sub.id}
                    className="p-3 rounded-xl bg-slate-50/80 border border-slate-200/70 text-xs flex flex-col justify-between hover:bg-slate-100/70 transition-colors"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-500 shrink-0" />
                          <h5 className="font-bold text-[11.5px] text-slate-900 truncate">
                            {sub.name}
                          </h5>
                        </div>
                        {sub.badge && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                            {sub.badge}
                          </span>
                        )}
                        {sub.hardwareRequired && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0 flex items-center gap-0.5">
                            <Cpu className="w-2.5 h-2.5" />
                            HW
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                        {sub.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* DEDICATED TESTING DASHBOARD: 8 CATEGORIES (REQUIREMENT 2 & 3) */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="text-teal-600 font-bold">⚙️</span>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">
                    Automated Test Suite ({testReport.tests.length} Categories)
                  </h4>
                  <p className="text-[11px] text-slate-500">
                    Real test probes across frontend hydration, API gateways, database isolation, RBAC and hardware.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenHistory(module.key)}
                  className="text-xs h-7.5 text-slate-600"
                >
                  <History className="w-3 h-3 mr-1 text-slate-400" />
                  View History
                </Button>

                <Button
                  size="sm"
                  onClick={() => onRunTests(module.key)}
                  disabled={isRunningTests}
                  className="text-xs h-7.5 bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs"
                >
                  {isRunningTests ? (
                    <>
                      <Loader2 className="w-3 h-3 mr-1.5 animate-spin" />
                      Executing...
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3 mr-1.5 fill-current" />
                      Run Module Tests
                    </>
                  )}
                </Button>
              </div>
            </div>

            {/* 8 Tests Grid */}
            <div className="space-y-2.5">
              {testReport.tests.map((test) => {
                const IconComponent = getCategoryIcon(test.category);

                return (
                  <div
                    key={test.id}
                    className={`p-3.5 rounded-xl border transition-all text-xs ${
                      test.status === "Passed"
                        ? "bg-emerald-50/30 border-emerald-200/70"
                        : test.status === "Failed"
                        ? "bg-rose-50/40 border-rose-200"
                        : test.status === "Running"
                        ? "bg-blue-50/50 border-blue-200 animate-pulse"
                        : "bg-slate-50/60 border-slate-200/70"
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                            test.status === "Passed"
                              ? "bg-emerald-100 text-emerald-700"
                              : test.status === "Failed"
                              ? "bg-rose-100 text-rose-700"
                              : test.status === "Running"
                              ? "bg-blue-100 text-blue-700"
                              : "bg-slate-200 text-slate-500"
                          }`}
                        >
                          <IconComponent className="w-3.5 h-3.5" />
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">
                              {test.categoryName}: {test.name}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            {test.description}
                          </p>
                        </div>
                      </div>

                      {/* Right: Status Pill & Duration */}
                      <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
                        {test.durationMs !== undefined && (
                          <span className="text-[10px] font-mono text-slate-400">
                            {test.durationMs}ms
                          </span>
                        )}

                        {test.status === "Passed" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Passed
                          </span>
                        )}

                        {test.status === "Failed" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                            <XCircle className="w-3 h-3 text-rose-600" />
                            Failed
                          </span>
                        )}

                        {test.status === "Running" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
                            <Loader2 className="w-3 h-3 text-blue-600 animate-spin" />
                            Running...
                          </span>
                        )}

                        {test.status === "Not Tested" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600 border border-slate-300">
                            <HelpCircle className="w-3 h-3 text-slate-400" />
                            Not Tested
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Detailed Error Message for Failed Tests (Requirement 3) */}
                    {test.status === "Failed" && test.errorMessage && (
                      <div className="mt-2.5 pt-2 border-t border-rose-200/70 text-[11px] font-mono text-rose-800 bg-rose-100/60 p-2 rounded-lg">
                        <strong>Error Log:</strong> {test.errorMessage}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
};
