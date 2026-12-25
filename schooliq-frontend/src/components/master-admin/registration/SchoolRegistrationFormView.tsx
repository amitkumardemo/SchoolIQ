"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Building2,
  Save,
  RotateCcw,
  CheckCircle2,
  Copy,
  ExternalLink,
  Camera,
  Trash2,
  KeyRound,
  Eye,
  EyeOff,
  Sparkles,
  Layers,
  Cpu,
  MapPin,
  Landmark,
  User,
  ChevronDown,
  ChevronUp,
  Mail,
  RefreshCw,
  Loader2,
  ArrowRight,
  ArrowLeft,
  Check,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { QRCodeImage } from "@/components/common/QRCodeImage";
import {
  PLATFORM_MODULES,
  ModuleKey,
  BoardAffiliation,
  SubscriptionPlan,
  SchoolCategory,
  SchoolType,
  SchoolTenant,
} from "@/types/masterAdmin";
import {
  getMasterSchools,
  syncSchoolsFromDb,
} from "@/services/masterAdminStore";
import { getAppBaseUrl } from "@/lib/utils";
import { CENTRAL_MODULES_CATALOG } from "@/data/subModulesCatalog";
import { BirthdayAllocationPanel } from "@/components/master-admin/BirthdayAllocationPanel";
import { ALL_BIRTHDAY_SUBMODULE_KEYS } from "@/lib/rbac";

const DRAFT_STORAGE_KEY = "schooliq_onboarding_draft";

export type StepNumber = 1 | 2 | 3 | 4 | 5;

interface StepConfig {
  step: StepNumber;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ONBOARDING_STEPS: StepConfig[] = [
  {
    step: 1,
    title: "Institutional Identity & Board",
    shortTitle: "Identity",
    subtitle: "School name, code, board affiliation & emblem",
    icon: Building2,
  },
  {
    step: 2,
    title: "Campus, Capacity & Location",
    shortTitle: "Campus & Location",
    subtitle: "Address, GPS coordinates, classroom & fleet capacity",
    icon: MapPin,
  },
  {
    step: 3,
    title: "Key Stakeholders & Contacts",
    shortTitle: "Stakeholders",
    subtitle: "Principal, Chairman & Bursar official contacts",
    icon: User,
  },
  {
    step: 4,
    title: "Module Entitlements & Hardware IoT",
    shortTitle: "Modules & Hardware",
    subtitle: "Configurable ERP modules licensing & gate biometric terminals",
    icon: Layers,
  },
  {
    step: 5,
    title: "Bank, Branding & Admin Credentials",
    shortTitle: "Branding & Credentials",
    subtitle: "Fee bank account, white-label colors & Super Admin login",
    icon: KeyRound,
  },
];

function generateStrongPassword(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
  let pwd = "SIQ-";
  for (let i = 0; i < 8; i++) {
    pwd += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return pwd;
}

export const SchoolRegistrationFormView: React.FC = () => {
  const router = useRouter();
  const [activeStep, setActiveStep] = useState<StepNumber>(1);
  const [lastSavedTime, setLastSavedTime] = useState<string>("");
  const [showSaveToast, setShowSaveToast] = useState(false);
  const [hasRestoredDraft, setHasRestoredDraft] = useState(false);

  // Header Master Card Fields
  const [session, setSession] = useState("2026-2027");
  const [sessionStartMonth, setSessionStartMonth] = useState<"April" | "June">("April");
  const [regDate, setRegDate] = useState(() => new Date().toISOString().split("T")[0]);
  const [regType, setRegType] = useState("Enterprise Annual Contract");
  const [templateSchools, setTemplateSchools] = useState<SchoolTenant[]>(() =>
    typeof window !== "undefined" ? getMasterSchools() : []
  );
  const [selectedTemplateId, setSelectedTemplateId] = useState("");

  // Cloudflare R2 Logo Upload Integration
  const [logoUrl, setLogoUrl] = useState<string>("");
  const [logoPreviewUrl, setLogoPreviewUrl] = useState<string>("");
  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [logoUploadMsg, setLogoUploadMsg] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Birthday Submodules & Placeholder Templates for new school registration
  const [bdaySubmodules, setBdaySubmodules] = useState<string[]>([
    ...ALL_BIRTHDAY_SUBMODULE_KEYS,
  ]);
  const [bdayCustomUpload, setBdayCustomUpload] = useState(false);
  const [bdayTemplateIds, setBdayTemplateIds] = useState<string[]>([]);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingLogo(true);
    setLogoUploadMsg("Uploading to Cloudflare R2...");

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "logos");
      formData.append("schoolCode", schoolCode || "new-school");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (res.ok && data.success) {
        const persistedUrl =
          typeof data.url === "string" && !data.url.startsWith("data:")
            ? data.url
            : "";
        setLogoUrl(persistedUrl);
        setLogoPreviewUrl(data.previewUrl || data.url || "");
        setLogoUploadMsg(
          data.storageProvider === "cloudflare_r2"
            ? "Live on Cloudflare R2"
            : "Preview loaded (R2 keys required for cloud URL)"
        );
      } else {
        alert(`Upload error: ${data.error || "Failed to upload image."}`);
        setLogoUploadMsg("");
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload error";
      alert(msg);
      setLogoUploadMsg("");
    } finally {
      setIsUploadingLogo(false);
      if (e.target) e.target.value = "";
    }
  };

  // Step 1: Institutional Identity
  const [schoolName, setSchoolName] = useState("");
  const [schoolCode, setSchoolCode] = useState("");
  const [legalName, setLegalName] = useState("");
  const [trustSocietyName, setTrustSocietyName] = useState("");
  const [board, setBoard] = useState<BoardAffiliation>("CBSE");
  const [affiliationNo, setAffiliationNo] = useState("");
  const [udiseNumber, setUdiseNumber] = useState("");
  const [schoolCategory, setSchoolCategory] = useState<SchoolCategory>("Co-Educational");
  const [schoolType, setSchoolType] = useState<SchoolType>("Day School");
  const [mediumOfInstruction, setMediumOfInstruction] = useState<"English" | "Hindi" | "Bilingual">("English");

  // Step 2: Campus & Infrastructure
  const [campusAddress, setCampusAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [villageOrSector, setVillageOrSector] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [state, setState] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [totalClassrooms, setTotalClassrooms] = useState(30);
  const [studentCapacity, setStudentCapacity] = useState(1000);
  const [staffCapacity, setStaffCapacity] = useState(100);
  const [totalBusFleet, setTotalBusFleet] = useState(0);

  // Step 3: Key Stakeholders & Contacts
  const [principalName, setPrincipalName] = useState("");
  const [principalEmail, setPrincipalEmail] = useState("");
  const [principalPhone, setPrincipalPhone] = useState("");
  const [chairmanName, setChairmanName] = useState("");
  const [chairmanContact, setChairmanContact] = useState("");
  const [chiefAccountantName, setChiefAccountantName] = useState("");
  const [chiefAccountantContact, setChiefAccountantContact] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [schoolWebsite, setSchoolWebsite] = useState("");

  // Step 4: Platform Modules Entitlements & Hardware IoT
  const [selectedModules, setSelectedModules] = useState<ModuleKey[]>([
    "admissions",
    "academics",
    "examinations",
    "staff",
    "finance",
    "transport",
    "communication",
    "ai-intelligence",
  ]);
  const [expandedSubModules, setExpandedSubModules] = useState<Record<string, boolean>>({});
  const [expandAllSubModules, setExpandAllSubModules] = useState(false);

  // Hardware & Biometric IoT
  const [posiflowScanner, setPosiflowScanner] = useState(true);
  const [realtimeBiometrics, setRealtimeBiometrics] = useState(true);
  const [realtimeTerminalSerial, setRealtimeTerminalSerial] = useState("");
  const [rfidGate, setRfidGate] = useState(false);
  const [gpsTracking, setGpsTracking] = useState(true);

  // Step 5: Bank, Custom Branding & Admin Provisioning
  const [accountName, setAccountName] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [ifscCode, setIfscCode] = useState("");
  const [branch, setBranch] = useState("");
  const [upiVpa, setUpiVpa] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#081B4B");
  const [secondaryColor, setSecondaryColor] = useState("#00BFA6");
  const [tagline, setTagline] = useState("");
  const [subdomain, setSubdomain] = useState("");

  const [adminUsername, setAdminUsername] = useState("");
  const [adminPasswordPreview, setAdminPasswordPreview] = useState(() =>
    generateStrongPassword()
  );
  const [showPassword, setShowPassword] = useState(true);
  const [plan, setPlan] = useState<SubscriptionPlan>("Enterprise");
  const [contractValueInr, setContractValueInr] = useState(0);
  const [markContractPaid, setMarkContractPaid] = useState(false);

  // Resend Email Integration (Verified Domain: schooliqcrm.anvayrobo.com)
  const [sendEmailViaResend, setSendEmailViaResend] = useState(true);
  const [emailSendingStatus, setEmailSendingStatus] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [emailStatusMessage, setEmailStatusMessage] = useState("");

  // Status & Modal
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [registeredTenant, setRegisteredTenant] = useState<SchoolTenant | null>(null);
  const [isSuccessModalOpen, setIsSuccessModalOpen] = useState(false);
  const [copiedStatus, setCopiedStatus] = useState(false);

  // Auto-Save Draft to LocalStorage
  const saveDraft = (targetStep?: StepNumber) => {
    if (typeof window === "undefined") return;
    try {
      const draftData = {
        schoolName,
        schoolCode,
        legalName,
        trustSocietyName,
        board,
        affiliationNo,
        udiseNumber,
        schoolCategory,
        schoolType,
        mediumOfInstruction,
        session,
        sessionStartMonth,
        regDate,
        regType,
        logoUrl,
        campusAddress,
        landmark,
        villageOrSector,
        city,
        district,
        state,
        postalCode,
        latitude,
        longitude,
        totalClassrooms,
        studentCapacity,
        staffCapacity,
        totalBusFleet,
        principalName,
        principalEmail,
        principalPhone,
        chairmanName,
        chairmanContact,
        chiefAccountantName,
        chiefAccountantContact,
        contactEmail,
        contactPhone,
        schoolWebsite,
        selectedModules,
        posiflowScanner,
        realtimeBiometrics,
        realtimeTerminalSerial,
        rfidGate,
        gpsTracking,
        accountName,
        bankName,
        accountNumber,
        ifscCode,
        branch,
        upiVpa,
        primaryColor,
        secondaryColor,
        tagline,
        subdomain,
        adminUsername,
        adminPasswordPreview,
        plan,
        contractValueInr,
        currentStep: targetStep ?? activeStep,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draftData));
      const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      setLastSavedTime(`Auto-saved at ${nowStr}`);
      setShowSaveToast(true);
      setTimeout(() => setShowSaveToast(false), 2500);
    } catch (err) {
      console.error("Failed to auto-save draft:", err);
    }
  };

  // Load existing schools for optional branch template cloning
  useEffect(() => {
    if (typeof window === "undefined") return;
    let active = true;
    void syncSchoolsFromDb().then((rows) => {
      if (active) setTemplateSchools(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleApplySchoolTemplate = (templateId: string) => {
    setSelectedTemplateId(templateId);
    const tpl = templateSchools.find((s) => s.id === templateId);
    if (!tpl) return;
    setBoard(tpl.board);
    setSchoolCategory(tpl.schoolCategory);
    setSchoolType(tpl.schoolType);
    setMediumOfInstruction(tpl.mediumOfInstruction);
    if (tpl.trustSocietyName) setTrustSocietyName(tpl.trustSocietyName);
    if (tpl.state) setState(tpl.state);
    if (tpl.enabledModules?.length) setSelectedModules(tpl.enabledModules);
    if (tpl.branding?.primaryColor) setPrimaryColor(tpl.branding.primaryColor);
    if (tpl.branding?.secondaryColor) setSecondaryColor(tpl.branding.secondaryColor);
    setPosiflowScanner(Boolean(tpl.hardwareEntitlements?.posiflowScannerEnabled));
    setRealtimeBiometrics(Boolean(tpl.hardwareEntitlements?.realtimeBiometricsEnabled));
    setRfidGate(Boolean(tpl.hardwareEntitlements?.rfidGateBoomBarrier));
    setGpsTracking(Boolean(tpl.hardwareEntitlements?.gpsTrackingEnabled));
  };

  // Restore Draft on Initial Mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    const timer = setTimeout(() => {
      try {
        const rawDraft = localStorage.getItem(DRAFT_STORAGE_KEY);
        if (rawDraft) {
          const draft = JSON.parse(rawDraft);
          if (draft.schoolName) setSchoolName(draft.schoolName);
          if (draft.schoolCode) setSchoolCode(draft.schoolCode);
          if (draft.legalName) setLegalName(draft.legalName);
          if (draft.trustSocietyName) setTrustSocietyName(draft.trustSocietyName);
          if (draft.board) setBoard(draft.board);
          if (draft.affiliationNo) setAffiliationNo(draft.affiliationNo);
          if (draft.udiseNumber) setUdiseNumber(draft.udiseNumber);
          if (draft.schoolCategory) setSchoolCategory(draft.schoolCategory);
          if (draft.schoolType) setSchoolType(draft.schoolType);
          if (draft.mediumOfInstruction) setMediumOfInstruction(draft.mediumOfInstruction);
          if (draft.session) setSession(draft.session);
          if (draft.sessionStartMonth) setSessionStartMonth(draft.sessionStartMonth);
          if (draft.regDate) setRegDate(draft.regDate);
          if (draft.regType) setRegType(draft.regType);
          if (draft.logoUrl && typeof draft.logoUrl === "string" && !draft.logoUrl.startsWith("data:")) {
            setLogoUrl(draft.logoUrl);
            setLogoPreviewUrl(draft.logoUrl);
            setLogoUploadMsg("Restored from draft");
          }
          if (draft.campusAddress) setCampusAddress(draft.campusAddress);
          if (draft.landmark) setLandmark(draft.landmark);
          if (draft.villageOrSector) setVillageOrSector(draft.villageOrSector);
          if (draft.city) setCity(draft.city);
          if (draft.district) setDistrict(draft.district);
          if (draft.state) setState(draft.state);
          if (draft.postalCode) setPostalCode(draft.postalCode);
          if (draft.latitude) setLatitude(draft.latitude);
          if (draft.longitude) setLongitude(draft.longitude);
          if (draft.totalClassrooms) setTotalClassrooms(draft.totalClassrooms);
          if (draft.studentCapacity) setStudentCapacity(draft.studentCapacity);
          if (draft.staffCapacity) setStaffCapacity(draft.staffCapacity);
          if (draft.totalBusFleet) setTotalBusFleet(draft.totalBusFleet);
          if (draft.principalName) setPrincipalName(draft.principalName);
          if (draft.principalEmail) setPrincipalEmail(draft.principalEmail);
          if (draft.principalPhone) setPrincipalPhone(draft.principalPhone);
          if (draft.chairmanName) setChairmanName(draft.chairmanName);
          if (draft.chairmanContact) setChairmanContact(draft.chairmanContact);
          if (draft.chiefAccountantName) setChiefAccountantName(draft.chiefAccountantName);
          if (draft.chiefAccountantContact) setChiefAccountantContact(draft.chiefAccountantContact);
          if (draft.contactEmail) setContactEmail(draft.contactEmail);
          if (draft.contactPhone) setContactPhone(draft.contactPhone);
          if (draft.schoolWebsite) setSchoolWebsite(draft.schoolWebsite);
          if (Array.isArray(draft.selectedModules) && draft.selectedModules.length > 0) {
            setSelectedModules(draft.selectedModules);
          }
          if (typeof draft.posiflowScanner === "boolean") setPosiflowScanner(draft.posiflowScanner);
          if (typeof draft.realtimeBiometrics === "boolean") setRealtimeBiometrics(draft.realtimeBiometrics);
          if (draft.realtimeTerminalSerial) setRealtimeTerminalSerial(draft.realtimeTerminalSerial);
          if (typeof draft.rfidGate === "boolean") setRfidGate(draft.rfidGate);
          if (typeof draft.gpsTracking === "boolean") setGpsTracking(draft.gpsTracking);
          if (draft.accountName) setAccountName(draft.accountName);
          if (draft.bankName) setBankName(draft.bankName);
          if (draft.accountNumber) setAccountNumber(draft.accountNumber);
          if (draft.ifscCode) setIfscCode(draft.ifscCode);
          if (draft.branch) setBranch(draft.branch);
          if (draft.upiVpa) setUpiVpa(draft.upiVpa);
          if (draft.primaryColor) setPrimaryColor(draft.primaryColor);
          if (draft.secondaryColor) setSecondaryColor(draft.secondaryColor);
          if (draft.tagline) setTagline(draft.tagline);
          if (draft.subdomain) setSubdomain(draft.subdomain);
          if (draft.adminUsername) setAdminUsername(draft.adminUsername);
          if (draft.adminPasswordPreview) setAdminPasswordPreview(draft.adminPasswordPreview);
          if (draft.plan) setPlan(draft.plan);
          if (draft.contractValueInr) setContractValueInr(draft.contractValueInr);
          if (draft.currentStep && draft.currentStep >= 1 && draft.currentStep <= 5) {
            setActiveStep(draft.currentStep as StepNumber);
          }
          setHasRestoredDraft(true);
          setLastSavedTime(
            draft.savedAt
              ? `Draft restored (${new Date(draft.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`
              : "Draft restored"
          );
        }
      } catch (err) {
        console.error("Failed to restore onboarding draft:", err);
      }
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const clearDraft = () => {
    if (confirm("Clear saved onboarding draft and start fresh?")) {
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch { }
      setHasRestoredDraft(false);
      setLastSavedTime("");
      handleReset();
    }
  };

  // Step Validation & Progression
  const validateCurrentStep = (step: StepNumber): boolean => {
    if (step === 1) {
      if (!schoolName.trim()) {
        alert("Please enter the School / Institution Display Name.");
        return false;
      }
      if (!schoolCode.trim()) {
        alert("Please enter or generate a Unique School Tenant Code.");
        return false;
      }
    } else if (step === 2) {
      if (!campusAddress.trim()) {
        alert("Please enter the Complete Campus Address.");
        return false;
      }
      if (!city.trim()) {
        alert("Please enter the City.");
        return false;
      }
    } else if (step === 3) {
      if (!principalName.trim()) {
        alert("Please enter the Principal / Head of School Name.");
        return false;
      }
      if (!principalEmail.trim()) {
        alert("⚠️ Please enter the Principal / School Official Email. Login credentials will be dispatched to this address!");
        return false;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(principalEmail.trim())) {
        alert("⚠️ Invalid email format! Please enter a valid email address (e.g. principal@yourschool.edu.in). School login credentials will be sent to this email!");
        return false;
      }
    } else if (step === 4) {
      if (selectedModules.length === 0) {
        alert("Please select at least one module for this school tenant.");
        return false;
      }
    } else if (step === 5) {
      if (!adminUsername.trim()) {
        alert("⚠️ Please provide the Admin Official Login Username / Email. Credentials will be sent to this address!");
        return false;
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(adminUsername.trim())) {
        alert("⚠️ Invalid email format for Admin Login! Please enter a valid email address (e.g. principal@yourschool.edu.in).");
        return false;
      }
      if (!adminPasswordPreview.trim()) {
        alert("Please ensure the Admin Password is generated.");
        return false;
      }
    }
    return true;
  };

  const handleNextStep = () => {
    if (!validateCurrentStep(activeStep)) return;

    saveDraft(activeStep);
    if (activeStep < 5) {
      const next = (activeStep + 1) as StepNumber;
      setActiveStep(next);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handlePrevStep = () => {
    saveDraft(activeStep);
    if (activeStep > 1) {
      const prev = (activeStep - 1) as StepNumber;
      setActiveStep(prev);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleJumpToStep = (step: StepNumber) => {
    saveDraft(activeStep);
    setActiveStep(step);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Function to dispatch credentials email via Resend
  const dispatchResendEmail = async (tenant: SchoolTenant) => {
    setEmailSendingStatus("sending");
    setEmailStatusMessage("Dispatching credentials via Resend (schooliqcrm.anvayrobo.com)...");

    try {
      const recipient = tenant.principalEmail || tenant.contactEmail || tenant.adminUsername;
      const res = await fetch("/api/master/send-onboarding-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          schoolName: tenant.name,
          schoolCode: tenant.schoolCode,
          principalName: tenant.principalName,
          adminUsername: tenant.adminUsername,
          adminPasswordPreview: tenant.adminPasswordPreview,
          plan: tenant.plan,
          enabledModules: tenant.enabledModules,
          contactEmail: recipient,
          loginUrl: `${getAppBaseUrl()}/portal/${encodeURIComponent(tenant.schoolCode)}`,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setEmailSendingStatus("sent");
        setEmailStatusMessage(`Delivered to ${data.recipient} (Msg ID: ${data.messageId})`);
      } else {
        setEmailSendingStatus("error");
        setEmailStatusMessage(data.error || "Email delivery failed.");
      }
    } catch (err: unknown) {
      setEmailSendingStatus("error");
      const msg = err instanceof Error ? err.message : "Network error";
      setEmailStatusMessage(msg);
    }
  };

  // Auto-generate school code and username when school name changes
  const handleSchoolNameChange = (val: string) => {
    setSchoolName(val);
    if (!schoolCode) {
      const initials = val
        .replace(/[^a-zA-Z0-9\s]/g, "")
        .split(" ")
        .filter(Boolean)
        .map((w) => w[0])
        .join("")
        .toUpperCase()
        .slice(0, 6);
      if (initials.length >= 2) {
        const genCode = `${initials}-01`;
        setSchoolCode(genCode);
        if (!subdomain) {
          setSubdomain(`${initials.toLowerCase()}.schooliq.in`);
        }
      }
    }
  };

  const handlePrincipalEmailChange = (val: string) => {
    setPrincipalEmail(val);
    if (!adminUsername) {
      setAdminUsername(val);
    }
    if (!contactEmail) {
      setContactEmail(val);
    }
  };

  const toggleModule = (modKey: ModuleKey) => {
    setSelectedModules((prev) =>
      prev.includes(modKey) ? prev.filter((m) => m !== modKey) : [...prev, modKey]
    );
  };

  const handleSelectAllModules = () => {
    setSelectedModules(PLATFORM_MODULES.map((m) => m.key));
  };

  const handleDeselectAllModules = () => {
    setSelectedModules(["admissions", "academics", "finance", "settings"]);
  };

  const toggleSubModuleView = (key: string) => {
    setExpandedSubModules((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleToggleExpandAllSubModules = () => {
    const next = !expandAllSubModules;
    setExpandAllSubModules(next);
    const updated: Record<string, boolean> = {};
    PLATFORM_MODULES.forEach((m) => {
      updated[m.key] = next;
    });
    setExpandedSubModules(updated);
  };

  const handleRegeneratePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!@#$";
    let pwd = "SIQ-";
    for (let i = 0; i < 7; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    setAdminPasswordPreview(pwd);
  };

  // Final Submit Handler
  const handleCompleteOnboarding = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();

    if (!validateCurrentStep(1) || !validateCurrentStep(5)) {
      return;
    }

    setIsSubmitting(true);
    const today = new Date().toISOString().split("T")[0];
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);

    const hasBankInput =
      Boolean(bankName.trim()) &&
      (Boolean(accountNumber.trim()) ||
        Boolean(ifscCode.trim()) ||
        Boolean(upiVpa.trim()));

    const registrationPayload = {
      schoolCode: schoolCode.trim().toUpperCase(),
      name: schoolName.trim(),
      legalName: legalName.trim() || schoolName.trim(),
      trustSocietyName: trustSocietyName.trim() || undefined,
      board,
      affiliationNumber: affiliationNo.trim() || undefined,
      udiseNumber: udiseNumber.trim() || undefined,
      schoolCategory,
      schoolType,
      mediumOfInstruction,

      campusAddress: campusAddress.trim() || undefined,
      landmark: landmark.trim() || undefined,
      villageOrSector: villageOrSector.trim() || undefined,
      city: city.trim() || "New Delhi",
      district: district.trim() || undefined,
      state: state.trim() || "Delhi",
      postalCode: postalCode.trim() || "110001",
      latitude: latitude.trim() || undefined,
      longitude: longitude.trim() || undefined,

      totalClassrooms: Number(totalClassrooms) || 0,
      studentCapacity: Number(studentCapacity) || 0,
      currentStudentCount: 0,
      staffCapacity: Number(staffCapacity) || 0,
      currentStaffCount: 0,
      totalBusFleet: Number(totalBusFleet) || 0,

      principalName: principalName.trim() || "Principal",
      principalEmail: (principalEmail.trim() || adminUsername.trim()).toLowerCase(),
      principalPhone: principalPhone.trim() || undefined,
      chairmanName: chairmanName.trim() || undefined,
      chairmanContact: chairmanContact.trim() || undefined,
      chiefAccountantName: chiefAccountantName.trim() || undefined,
      chiefAccountantContact: chiefAccountantContact.trim() || undefined,
      contactEmail: (contactEmail.trim() || adminUsername.trim()).toLowerCase(),
      contactPhone: contactPhone.trim() || principalPhone.trim() || "",
      schoolWebsite: schoolWebsite.trim() || undefined,

      status: "Active" as const,
      plan,
      regType,
      academicSession: session,
      sessionStartMonth,
      subscriptionStartDate: today,
      subscriptionEndDate: nextYear.toISOString().split("T")[0],
      contractValueInr: Number(contractValueInr) || 0,
      paymentStatus: markContractPaid ? "PAID" : "PENDING",

      enabledModules: selectedModules,
      hardwareEntitlements: {
        posiflowScannerEnabled: posiflowScanner,
        realtimeBiometricsEnabled: realtimeBiometrics,
        realtimeTerminalSerial: realtimeTerminalSerial.trim() || undefined,
        rfidGateBoomBarrier: rfidGate,
        gpsTrackingEnabled: gpsTracking,
      },
      bankDetails: hasBankInput
        ? {
            accountName: accountName.trim() || `${schoolName.trim()} Fee Account`,
            bankName: bankName.trim(),
            accountNumber: accountNumber.trim(),
            ifscCode: ifscCode.trim().toUpperCase(),
            branch: branch.trim() || city.trim(),
            upiVpa: upiVpa.trim() || undefined,
          }
        : undefined,
      branding: {
        logoUrl: logoUrl && !logoUrl.startsWith("data:") ? logoUrl : undefined,
        primaryColor,
        secondaryColor,
        tagline: tagline.trim() || undefined,
        subdomain: subdomain.trim() || undefined,
      },
      adminUsername: adminUsername.trim().toLowerCase(),
      adminPasswordPreview: adminPasswordPreview.trim(),
    };

    try {
      // 1. Direct Persist to Neon PostgreSQL Database via API
      const dbRes = await fetch("/api/master/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...registrationPayload,
          logoUrl: logoUrl && !logoUrl.startsWith("data:") ? logoUrl : undefined,
          sendOnboardingEmail: false,
        }),
      });

      const dbData = await dbRes.json().catch(() => ({}));
      if (!dbRes.ok || !dbData.success) {
        const msg = Array.isArray(dbData.message)
          ? dbData.message.join(", ")
          : dbData.message || dbData.error || "Failed to persist school in database.";
        throw new Error(msg);
      }

      // 1b. If Birthday module selected during onboarding, also assign submodules & placeholder templates
      if (selectedModules.includes("birthday") && dbData.tenant?.id) {
        await fetch(
          `/api/master/birthday-control/schools/${encodeURIComponent(dbData.tenant.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              moduleEnabled: true,
              allowedSubmodules: bdaySubmodules,
              allowCustomArtworkUpload: bdayCustomUpload,
              allowedMasterTemplateIds: bdayTemplateIds,
            }),
          }
        ).catch(() => {});
      }

      // 2. Refresh live tenant cache from PostgreSQL
      await syncSchoolsFromDb();

      const newTenant: SchoolTenant = {
        ...registrationPayload,
        id: dbData.tenant?.id || `db-${Date.now()}`,
        campusAddress: registrationPayload.campusAddress || "",
        principalPhone: registrationPayload.principalPhone || "",
        dedicatedTableName: dbData.dedicatedTableName || dbData.tenant?.dedicatedTableName,
        enabledModules: (dbData.tenant?.enabledModules ||
          registrationPayload.enabledModules) as ModuleKey[],
        createdAt: new Date().toISOString().split("T")[0],
      };

      // Clear draft on successful creation
      try {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
      } catch { }

      setIsSubmitting(false);
      setRegisteredTenant(newTenant);
      setIsSuccessModalOpen(true);

      if (sendEmailViaResend) {
        dispatchResendEmail(newTenant);
      }
    } catch (err: unknown) {
      setIsSubmitting(false);
      const errMsg = err instanceof Error ? err.message : "Database onboarding error";
      alert(`⚠️ School Onboarding Error: ${errMsg}`);
    }
  };

  const copyCredentials = () => {
    if (!registeredTenant) return;
    const creds = `*Official SchoolIQ ERP Credentials:*\n🏫 School: ${registeredTenant.name}\n🔑 School Code: ${registeredTenant.schoolCode}\n🌐 Portal Login URL: ${getAppBaseUrl()}/portal/${encodeURIComponent(registeredTenant.schoolCode)}\n👤 Admin Username: ${registeredTenant.adminUsername}\n🔒 Password: ${registeredTenant.adminPasswordPreview}\n📦 Active Modules: ${registeredTenant.enabledModules.length} Modules`;
    navigator.clipboard.writeText(creds);
    setCopiedStatus(true);
    setTimeout(() => setCopiedStatus(false), 2000);
  };

  const handleReset = () => {
    if (confirm("Reset all form fields? Any unsaved entries will be cleared.")) {
      setSchoolName("");
      setSchoolCode("");
      setPrincipalName("");
      setPrincipalEmail("");
      setAdminUsername("");
      setLogoUrl("");
      setLogoPreviewUrl("");
      setLogoUploadMsg("");
      setActiveStep(1);
    }
  };

  const currentStepConfig = ONBOARDING_STEPS[activeStep - 1];

  return (
    <div className="space-y-4 pb-10">
      {/* 1. TOP HEADER WITH ACTION BUTTONS & DRAFT STATUS */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/master-admin"
              className="text-xs font-bold text-blue-600 hover:text-blue-800 transition-colors"
            >
              &larr; Back to Master Console
            </Link>
            <span className="text-slate-300">/</span>
            <span className="text-xs font-semibold text-slate-500">School Onboarding</span>
            {lastSavedTime && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <Check className="w-3 h-3 text-emerald-600" />
                {lastSavedTime}
              </span>
            )}
          </div>
          <h1 className="text-lg font-bold text-slate-900 mt-1 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-blue-600" />
            <span>School Tenant Onboarding &amp; Module Provisioning</span>
          </h1>
          <p className="text-xs text-slate-500">
            Multi-tenant ERP institutional registration, module licensing &amp; administrator credential generation.
          </p>
        </div>

        {/* Action Buttons Top Bar (Icons Only with Hover Tooltips) */}
        <div className="flex items-center gap-2">
          {hasRestoredDraft && (
            <button
              type="button"
              onClick={clearDraft}
              className="text-xs font-semibold text-slate-500 hover:text-rose-600 hover:underline px-2 cursor-pointer"
            >
              Discard Draft
            </button>
          )}

          {/* Reset Form - Icon Only with Hover Tooltip */}
          <div className="relative group flex items-center justify-center">
            <button
              type="button"
              onClick={handleReset}
              className="h-8.5 w-8.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-all shadow-2xs cursor-pointer"
              aria-label="Reset Form"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <div className="pointer-events-none absolute bottom-full mb-2 z-30 hidden group-hover:flex flex-col items-center opacity-0 group-hover:opacity-100 transition-all duration-150">
              <div className="bg-slate-900 text-white px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shadow-lg">
                Reset Form
              </div>
              <div className="w-1.5 h-1.5 bg-slate-900 rotate-45 -mt-1" />
            </div>
          </div>

          {/* Jump to Credentials - Icon Only with Hover Tooltip */}
          <div className="relative group flex items-center justify-center">
            <button
              type="button"
              onClick={() => handleJumpToStep(5)}
              className="h-8.5 w-8.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 flex items-center justify-center transition-all shadow-2xs cursor-pointer"
              aria-label="Jump to Credentials"
            >
              <KeyRound className="w-3.5 h-3.5" />
            </button>
            <div className="pointer-events-none absolute bottom-full mb-2 z-30 hidden group-hover:flex flex-col items-center opacity-0 group-hover:opacity-100 transition-all duration-150">
              <div className="bg-slate-900 text-white px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shadow-lg">
                Jump to Credentials
              </div>
              <div className="w-1.5 h-1.5 bg-slate-900 rotate-45 -mt-1" />
            </div>
          </div>

          {/* Save & Launch School - Icon Only with Hover Tooltip */}
          <div className="relative group flex items-center justify-center">
            <button
              type="button"
              onClick={() => handleCompleteOnboarding()}
              disabled={isSubmitting}
              className="h-8.5 w-8.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-all shadow-xs cursor-pointer disabled:opacity-50"
              aria-label="Save & Launch School"
            >
              {isSubmitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
            </button>
            <div className="pointer-events-none absolute bottom-full mb-2 z-30 hidden group-hover:flex flex-col items-center opacity-0 group-hover:opacity-100 transition-all duration-150">
              <div className="bg-slate-900 text-white px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shadow-lg">
                {isSubmitting ? "Provisioning..." : "Save & Launch School"}
              </div>
              <div className="w-1.5 h-1.5 bg-slate-900 rotate-45 -mt-1" />
            </div>
          </div>
        </div>
      </div>

      {/* 2. INSTITUTION MASTER CARD (SESSION, CODE, BOARD, CRM & LOGO) */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-col xl:flex-row items-start justify-between gap-4">
          <div className="flex-1 w-full space-y-3">
            {/* Row 1: Session, Code, Date, Board */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Academic Session <span className="text-rose-500">*</span>
                </label>
                <select
                  value={session}
                  onChange={(e) => setSession(e.target.value)}
                  className="w-full h-8 px-2 rounded-md bg-white border border-slate-300 text-slate-800 font-bold focus:outline-hidden focus:border-blue-500"
                >
                  <option>2026-2027</option>
                  <option>2025-2026</option>
                  <option>2027-2028</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Unique Tenant Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. SRPS or ANVAYROBO-02"
                  value={schoolCode}
                  onChange={(e) => setSchoolCode(e.target.value.toUpperCase())}
                  className="w-full h-8 px-2 rounded-md bg-white border border-slate-300 text-blue-700 font-mono font-bold tracking-wider uppercase focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Onboarding Date
                </label>
                <input
                  type="date"
                  value={regDate}
                  onChange={(e) => setRegDate(e.target.value)}
                  className="w-full h-8 px-2 rounded-md bg-white border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Affiliation Board
                </label>
                <select
                  value={board}
                  onChange={(e) => setBoard(e.target.value as BoardAffiliation)}
                  className="w-full h-8 px-2 rounded-md bg-white border border-slate-300 text-slate-800 font-medium focus:outline-hidden focus:border-blue-500"
                >
                  <option value="CBSE">CBSE (Central Board)</option>
                  <option value="ICSE">ICSE / ISC</option>
                  <option value="IB">IB (International Baccalaureate)</option>
                  <option value="Cambridge">Cambridge International</option>
                  <option value="State Board">State Board</option>
                </select>
              </div>
            </div>

            {/* Row 2: Contract Type, CRM Search, School Category */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5 text-xs">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Subscription &amp; Contract Tier
                </label>
                <select
                  value={regType}
                  onChange={(e) => setRegType(e.target.value)}
                  className="w-full h-8 px-2 rounded-md bg-white border border-slate-300 text-slate-800 font-medium focus:outline-hidden focus:border-blue-500"
                >
                  <option>Enterprise Annual Contract (Full Suite)</option>
                  <option>Standard Academic &amp; Attendance Tier</option>
                  <option>Starter CRM &amp; Student SIS Tier</option>
                  <option>60-Day Full Evaluation Trial</option>
                  <option>Custom Multi-Branch Educational Trust</option>
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Copy Settings from Existing School (Optional)
                </label>
                <select
                  value={selectedTemplateId}
                  onChange={(e) => handleApplySchoolTemplate(e.target.value)}
                  className="w-full h-8 px-2 rounded-md bg-slate-50 border border-slate-300 text-slate-800 font-medium focus:bg-white focus:outline-hidden focus:border-blue-500"
                >
                  <option value="">
                    {templateSchools.length > 0
                      ? "— Fresh Onboarding (No Template) —"
                      : "— Fresh Onboarding (No Registered Schools Yet) —"}
                  </option>
                  {templateSchools.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.schoolCode})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Gender Category
                </label>
                <select
                  value={schoolCategory}
                  onChange={(e) => setSchoolCategory(e.target.value as SchoolCategory)}
                  className="w-full h-8 px-2 rounded-md bg-white border border-slate-300 text-slate-800 font-medium focus:outline-hidden focus:border-blue-500"
                >
                  <option value="Co-Educational">Co-Educational</option>
                  <option value="Boys Only">Boys Only</option>
                  <option value="Girls Only">Girls Only</option>
                </select>
              </div>
            </div>
          </div>

          {/* Right Top: School Logo & Crest Card (Cloudflare R2 Bucket Upload) */}
          <div className="shrink-0 flex items-start gap-2 pt-1 border-t xl:border-t-0 xl:border-l border-slate-200 xl:pl-4">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleLogoUpload}
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
            />

            <div className="text-center">
              <span className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                School Emblem / Logo
              </span>
              <div
                onClick={() => fileInputRef.current?.click()}
                title="Click to upload logo to Cloudflare R2"
                className="h-24 w-22 rounded-md border border-slate-300 bg-slate-100 hover:border-blue-400 flex flex-col items-center justify-center overflow-hidden relative shadow-2xs cursor-pointer transition-colors"
              >
                {isUploadingLogo ? (
                  <div className="flex flex-col items-center justify-center p-2 text-blue-600">
                    <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
                    <span className="text-[8.5px] font-bold text-blue-700 mt-1">Uploading...</span>
                  </div>
                ) : logoPreviewUrl || logoUrl ? (
                  <div className="relative w-full h-full p-1 bg-white flex flex-col items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={logoPreviewUrl || logoUrl}
                      alt="School Emblem"
                      className="max-h-full max-w-full object-contain"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (target.src.includes("schooliqcrm.anvayrobo.com/")) {
                          const pathPart = target.src.split("schooliqcrm.anvayrobo.com/")[1];
                          if (pathPart) {
                            target.src = `/api/media?key=${encodeURIComponent(pathPart)}`;
                          }
                        }
                      }}
                    />
                    <span className="absolute bottom-0 inset-x-0 bg-blue-600/90 text-white text-[8px] font-bold py-0.5 text-center">
                      R2 Cloud
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-slate-400 p-2">
                    <Building2 className="h-8 w-8 text-slate-300" />
                    <span className="text-[9px] text-slate-400 font-semibold mt-1">Click to Upload</span>
                  </div>
                )}
              </div>
              {logoUploadMsg && (
                <span className="block text-[8.5px] text-emerald-600 font-semibold mt-0.5 truncate max-w-[88px]">
                  {logoUploadMsg}
                </span>
              )}
            </div>

            {/* Logo Actions */}
            <div className="flex flex-col gap-1.5 pt-4">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingLogo}
                title="Upload School Crest / Logo"
                aria-label="Upload Logo"
                className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 hover:bg-blue-700 text-white shadow-xs"
              >
                <span className="uiverse-pill-icon"><Camera className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Upload</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setLogoUrl("");
                  setLogoPreviewUrl("");
                  setLogoUploadMsg("");
                }}
                disabled={!logoPreviewUrl && !logoUrl}
                title="Remove Logo"
                aria-label="Remove Logo"
                className="uiverse-pill-btn uiverse-pill-sm bg-rose-600 hover:bg-rose-700 text-white shadow-xs"
              >
                <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">Remove</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 3. SLEEK STEPPER BAR (ICONS ONLY + HOVER TOOLTIP FOR CLEAN PROFESSIONAL UX) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Active Step Label & Progress Percentage */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm shrink-0 border border-blue-200/70">
              {activeStep}/5
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900">
                  Step {activeStep}: {currentStepConfig.title}
                </span>
                <span className="text-[10.5px] px-2 py-0.2 rounded-full font-semibold bg-blue-100 text-blue-700">
                  {activeStep * 20}% Completed
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {currentStepConfig.subtitle}
              </p>
            </div>
          </div>

          {/* Stepper Navigation Nodes: Icons + Hover Tooltip */}
          <div className="flex items-center gap-1.5 sm:gap-2 self-center md:self-auto">
            {ONBOARDING_STEPS.map((s, idx) => {
              const Icon = s.icon;
              const isActive = activeStep === s.step;
              const isPassed = activeStep > s.step;

              return (
                <React.Fragment key={s.step}>
                  {idx > 0 && (
                    <div
                      className={`h-0.5 w-4 sm:w-6 rounded-full transition-colors ${isPassed ? "bg-blue-600" : "bg-slate-200"
                        }`}
                    />
                  )}

                  <div className="relative group flex flex-col items-center">
                    <button
                      type="button"
                      onClick={() => handleJumpToStep(s.step)}
                      className={`h-9 w-9 rounded-xl flex items-center justify-center transition-all cursor-pointer shadow-2xs ${isActive
                          ? "bg-blue-600 text-white shadow-md ring-3 ring-blue-100 scale-105"
                          : isPassed
                            ? "bg-emerald-600 text-white hover:bg-emerald-700"
                            : "bg-slate-100 text-slate-500 hover:bg-slate-200 hover:text-slate-800"
                        }`}
                      aria-label={s.title}
                    >
                      {isPassed ? (
                        <Check className="h-4 w-4 stroke-[2.5]" />
                      ) : (
                        <Icon className="h-4 w-4" />
                      )}
                    </button>

                    {/* Hover Tooltip: Clean, Professional Floating Card */}
                    <div className="pointer-events-none absolute bottom-full mb-2 z-30 hidden group-hover:flex flex-col items-center opacity-0 group-hover:opacity-100 transition-all duration-200">
                      <div className="bg-slate-900 text-white px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shadow-xl flex flex-col items-center">
                        <span className="flex items-center gap-1">
                          <span className="text-blue-400 font-mono">Step {s.step}:</span>
                          <span>{s.title}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-normal mt-0.5">
                          {s.subtitle}
                        </span>
                      </div>
                      <div className="w-2 h-2 bg-slate-900 rotate-45 -mt-1" />
                    </div>
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* Subtle Horizontal Progress Line */}
        <div className="mt-3 w-full bg-slate-100 h-1 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-blue-600 via-indigo-600 to-teal-500 transition-all duration-300"
            style={{ width: `${activeStep * 20}%` }}
          />
        </div>
      </div>

      {/* 4. ACTIVE STEP CONTENTS CONTAINER */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
        {/* STEP 1: INSTITUTIONAL IDENTITY & BOARD */}
        {activeStep === 1 && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Institutional Legal Identity &amp; Statutory Affiliations
              </h3>
              <p className="text-[11px] text-slate-500">
                Official institution details registered with Education Department &amp; Examination Board.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  School / Institution Display Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Modern Cambridge International School"
                  value={schoolName}
                  onChange={(e) => handleSchoolNameChange(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  UDISE+ School Code
                </label>
                <input
                  type="text"
                  placeholder="e.g. 09100405201"
                  value={udiseNumber}
                  onChange={(e) => setUdiseNumber(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  School Legal / Registered Corporate Entity Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Modern Cambridge Education Private Limited / Society"
                  value={legalName}
                  onChange={(e) => setLegalName(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Registered Trust / Society Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Modern Cambridge Educational &amp; Welfare Trust"
                  value={trustSocietyName}
                  onChange={(e) => setTrustSocietyName(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Board Affiliation Registration No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. CBSE/AFF/2130849"
                  value={affiliationNo}
                  onChange={(e) => setAffiliationNo(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Institution Type
                </label>
                <select
                  value={schoolType}
                  onChange={(e) => setSchoolType(e.target.value as SchoolType)}
                  className="w-full h-8 px-2 rounded-md border border-slate-300 text-slate-800 font-medium focus:outline-hidden focus:border-blue-500"
                >
                  <option value="Day School">Day School</option>
                  <option value="Day-Boarding">Day-Boarding</option>
                  <option value="Boarding">Full Residential Boarding</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Primary Medium of Instruction
                </label>
                <select
                  value={mediumOfInstruction}
                  onChange={(e) => setMediumOfInstruction(e.target.value as "English" | "Hindi" | "Bilingual")}
                  className="w-full h-8 px-2 rounded-md border border-slate-300 text-slate-800 font-medium focus:outline-hidden focus:border-blue-500"
                >
                  <option value="English">English Medium</option>
                  <option value="Hindi">Hindi Medium</option>
                  <option value="Bilingual">Bilingual (English &amp; Regional)</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Academic Cycle Start Month
                </label>
                <select
                  value={sessionStartMonth}
                  onChange={(e) => setSessionStartMonth(e.target.value as "April" | "June")}
                  className="w-full h-8 px-2 rounded-md border border-slate-300 text-slate-800 font-medium focus:outline-hidden focus:border-blue-500"
                >
                  <option value="April">April (CBSE / ICSE standard)</option>
                  <option value="June">June (State Board standard)</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: CAMPUS, CAPACITY & LOCATION */}
        {activeStep === 2 && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Campus Location &amp; Licensed Operational Capacity
              </h3>
              <p className="text-[11px] text-slate-500">
                Physical campus address and maximum licensed capacity for server provisioning.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div className="md:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Complete Campus Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Plot No. 12, Institutional Area, Knowledge Park III"
                  value={campusAddress}
                  onChange={(e) => setCampusAddress(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Landmark / Sector
                </label>
                <input
                  type="text"
                  placeholder="e.g. Near Metro Station"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Village / Sector / Block
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sector 78"
                  value={villageOrSector}
                  onChange={(e) => setVillageOrSector(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  City / Town <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Noida / New Delhi"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  District
                </label>
                <input
                  type="text"
                  placeholder="e.g. Gautam Buddha Nagar"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  State / Province <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Uttar Pradesh / Delhi"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Postal PIN Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 201301"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Total Classrooms
                </label>
                <input
                  type="number"
                  min="5"
                  max="200"
                  value={totalClassrooms}
                  onChange={(e) => setTotalClassrooms(Number(e.target.value))}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Licensed Student Capacity
                </label>
                <input
                  type="number"
                  min="50"
                  max="10000"
                  value={studentCapacity}
                  onChange={(e) => setStudentCapacity(Number(e.target.value))}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono font-bold text-blue-700 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Licensed Faculty &amp; Staff Capacity
                </label>
                <input
                  type="number"
                  min="10"
                  max="1000"
                  value={staffCapacity}
                  onChange={(e) => setStaffCapacity(Number(e.target.value))}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono font-bold text-indigo-700 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Bus Fleet Size (GPS Vehicles)
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={totalBusFleet}
                  onChange={(e) => setTotalBusFleet(Number(e.target.value))}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Campus Geo-Latitude
                </label>
                <input
                  type="text"
                  placeholder="e.g. 28.5355"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Campus Geo-Longitude
                </label>
                <input
                  type="text"
                  placeholder="e.g. 77.3910"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: KEY STAKEHOLDERS & CONTACTS */}
        {activeStep === 3 && (
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                Principal &amp; Management Key Stakeholders
              </h3>
              <p className="text-[11px] text-slate-500">
                Primary points of contact for official school communications, login provisioning and urgent escalations.
              </p>
            </div>

            {/* PROMINENT ALERT BANNER: EMAIL ACCURACY WARNING */}
            <div className="p-3.5 rounded-xl bg-gradient-to-r from-amber-50 via-blue-50 to-indigo-50 border-2 border-amber-300/80 shadow-xs flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                <Mail className="w-4 h-4" />
              </div>
              <div className="flex-1 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 text-[12.5px]">
                    ⚠️ महत्वपूर्ण सूचना: सही और एक्टिव आधिकारिक ईमेल ही दर्ज करें!
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold tracking-wide uppercase">
                    Login Credentials Destination
                  </span>
                </div>
                <p className="text-[11.5px] text-slate-700 mt-1 leading-relaxed">
                  स्कूल रजिस्ट्रेशन कम्प्लीट होते ही <strong>School Tenant Code</strong>, <strong>User ID</strong>, <strong>Password</strong> और <strong>Portal Direct Login URL</strong> का ऑटोमेटेड ईमेल इसी ईमेल आईडी पर भेजा जाएगा। गलत ईमेल डालने पर क्रेडेंशियल्स रिसीव नहीं होंगे।
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Principal / Head of School Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Dr. Rameshwar Sharma"
                  value={principalName}
                  onChange={(e) => setPrincipalName(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-900 font-medium focus:outline-hidden focus:border-blue-500"
                />
              </div>

              {/* HIGHLIGHTED PRINCIPAL OFFICIAL EMAIL CARD */}
              <div className="md:col-span-2 p-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50/70 border-2 border-blue-400/90 shadow-2xs">
                <div className="flex items-center justify-between mb-1">
                  <label className="flex items-center gap-1.5 text-[11px] font-bold text-blue-950">
                    <Mail className="w-3.5 h-3.5 text-blue-600" />
                    <span>Principal / School Official Email</span>
                    <span className="text-rose-500 font-bold">*</span>
                  </label>
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-blue-600 text-white text-[9px] font-bold uppercase">
                    <KeyRound className="w-2.5 h-2.5" /> Credentials Sent Here
                  </span>
                </div>
                <input
                  type="email"
                  required
                  placeholder="e.g. principal@yourschool.edu.in"
                  value={principalEmail}
                  onChange={(e) => handlePrincipalEmailChange(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border-2 border-blue-300 bg-white font-mono font-bold text-slate-900 focus:border-blue-600 focus:outline-hidden"
                />
                <span className="block text-[10px] text-blue-800 font-medium mt-1">
                  ✓ क्रेडेंशियल डिलीवरी: यह ईमेल सुपर एडमिन लॉगिन और पासवर्ड रीसेट के लिए अधिकृत रहेगा।
                </span>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Principal Direct Mobile No. <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  placeholder="+91 98112 44331"
                  value={principalPhone}
                  onChange={(e) => setPrincipalPhone(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Chairman / Trustee Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Er. Amitav Roy"
                  value={chairmanName}
                  onChange={(e) => setChairmanName(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Chairman Phone / Contact
                </label>
                <input
                  type="tel"
                  placeholder="+91 98110 00111"
                  value={chairmanContact}
                  onChange={(e) => setChairmanContact(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Chief Accountant / Bursar Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sanjay Singhal"
                  value={chiefAccountantName}
                  onChange={(e) => setChiefAccountantName(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Accountant Phone / Contact
                </label>
                <input
                  type="tel"
                  placeholder="+91 98112 77889"
                  value={chiefAccountantContact}
                  onChange={(e) => setChiefAccountantContact(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Official School Landline / Helpdesk
                </label>
                <input
                  type="tel"
                  placeholder="+91 11 26001122"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                  Official School Website URL
                </label>
                <input
                  type="url"
                  placeholder="https://yourschool.edu.in"
                  value={schoolWebsite}
                  onChange={(e) => setSchoolWebsite(e.target.value)}
                  className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                />
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: MODULE ENTITLEMENTS & HARDWARE IOT */}
        {activeStep === 4 && (
          <div className="space-y-6">
            {/* PART A: 11 PLATFORM MODULES */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                    SchoolIQ Platform Module Entitlements ({selectedModules.length} of {PLATFORM_MODULES.length} Permitted)
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Selectively activate modules for this school tenant. Disabled modules will stay hidden from navigation.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleExpandAllSubModules}
                    className="px-2.5 py-1 text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg cursor-pointer flex items-center gap-1"
                  >
                    <Layers className="w-3.5 h-3.5 text-blue-600" />
                    {expandAllSubModules ? "Collapse All Sub-Modules" : "Expand All Sub-Modules"}
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAllModules}
                    className="text-xs font-bold text-blue-600 hover:underline cursor-pointer"
                  >
                    Select All ({PLATFORM_MODULES.length})
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={handleDeselectAllModules}
                    className="text-xs font-medium text-slate-500 hover:underline cursor-pointer"
                  >
                    Core Only
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                {PLATFORM_MODULES.map((mod) => {
                  const isSelected = selectedModules.includes(mod.key);
                  const catalogEntry = CENTRAL_MODULES_CATALOG.find(
                    (c) => c.key === mod.key
                  );
                  const isSubExpanded = expandedSubModules[mod.key] ?? false;

                  return (
                    <div
                      key={mod.key}
                      onClick={() => toggleModule(mod.key)}
                      className={`p-3 rounded-xl border transition-all cursor-pointer select-none flex flex-col justify-between gap-2 ${isSelected
                          ? "bg-blue-50/70 border-blue-400 shadow-2xs"
                          : "bg-slate-50/50 border-slate-200 hover:border-slate-300 opacity-60"
                        }`}
                    >
                      <div>
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => { }}
                            className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-1">
                              <span className="text-xs font-bold text-slate-900 truncate">
                                {mod.name}
                              </span>
                              <span
                                className={`text-[9px] font-mono px-1 py-0.2 rounded font-bold shrink-0 ${isSelected
                                    ? "bg-blue-100 text-blue-800"
                                    : "bg-slate-200 text-slate-600"
                                  }`}
                              >
                                {mod.shortCode}
                              </span>
                            </div>
                            <p className="text-[10.5px] text-slate-500 line-clamp-2 mt-0.5">
                              {mod.description}
                            </p>
                          </div>
                        </div>

                        {/* View Sub-Modules Toggle Button */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSubModuleView(mod.key);
                          }}
                          className="mt-2 w-full flex items-center justify-between px-2 py-1 rounded-lg bg-white/80 hover:bg-white border border-slate-200 text-[10.5px] font-bold text-blue-600 transition-colors"
                        >
                          <span className="flex items-center gap-1">
                            <Layers className="w-3 h-3 text-blue-500" />
                            Sub-Modules ({catalogEntry?.subModules.length || 0})
                          </span>
                          {isSubExpanded ? (
                            <ChevronUp className="w-3 h-3 text-slate-400" />
                          ) : (
                            <ChevronDown className="w-3 h-3 text-slate-400" />
                          )}
                        </button>

                        {/* Expanded Sub-Modules List */}
                        {isSubExpanded && catalogEntry && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2 pt-2 border-t border-slate-200/80 space-y-1 animate-in fade-in"
                          >
                            {catalogEntry.subModules.map((sub) => (
                              <div
                                key={sub.id}
                                className="p-1.5 rounded-md bg-white border border-slate-100 text-[10.5px]"
                              >
                                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-teal-500" : "bg-slate-300"
                                      }`}
                                  />
                                  <span className="truncate">{sub.name}</span>
                                </div>
                                <p className="text-[9.5px] text-slate-500 line-clamp-1 pl-3 mt-0.5">
                                  {sub.description}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {selectedModules.includes("birthday") && (
                <div className="pt-2">
                  <BirthdayAllocationPanel
                    allowedSubmodules={bdaySubmodules}
                    onChangeSubmodules={setBdaySubmodules}
                    allowCustomArtworkUpload={bdayCustomUpload}
                    onChangeCustomArtworkUpload={setBdayCustomUpload}
                    allowedMasterTemplateIds={bdayTemplateIds}
                    onChangeMasterTemplateIds={setBdayTemplateIds}
                  />
                </div>
              )}
            </div>

            {/* PART B: GATE SCANNER HARDWARE & BIOMETRIC IOT */}
            <div className="space-y-3 pt-4 border-t border-slate-200">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <Cpu className="w-4 h-4 text-blue-600" />
                  <span>Gate Scanner Hardware &amp; Biometric IoT Provisioning</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure physical device integration: Posiflow USB barcode scanners, Realtime Pro 304 face terminal &amp; GPS bus trackers.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                <div
                  onClick={() => setPosiflowScanner((p) => !p)}
                  className={`p-3 rounded-xl border cursor-pointer select-none transition-all ${posiflowScanner ? "bg-blue-50 border-blue-400 shadow-2xs" : "bg-slate-50 border-slate-200 opacity-70"
                    }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-slate-900">Posiflow T-6900 USB</span>
                    <input
                      type="checkbox"
                      checked={posiflowScanner}
                      onChange={() => { }}
                      className="rounded text-blue-600"
                    />
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    Instant QR scan on Student ID Cards at Gate Kiosks via keystroke HID emulation.
                  </p>
                </div>

                <div
                  onClick={() => setRealtimeBiometrics((p) => !p)}
                  className={`p-3 rounded-xl border cursor-pointer select-none transition-all ${realtimeBiometrics ? "bg-blue-50 border-blue-400 shadow-2xs" : "bg-slate-50 border-slate-200 opacity-70"
                    }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-slate-900">Realtime Pro 304 Mini</span>
                    <input
                      type="checkbox"
                      checked={realtimeBiometrics}
                      onChange={() => { }}
                      className="rounded text-blue-600"
                    />
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    Live facial recognition punch stream with automated push protocol (Model RSS20240475119).
                  </p>
                </div>

                <div
                  onClick={() => setGpsTracking((p) => !p)}
                  className={`p-3 rounded-xl border cursor-pointer select-none transition-all ${gpsTracking ? "bg-blue-50 border-blue-400 shadow-2xs" : "bg-slate-50 border-slate-200 opacity-70"
                    }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-slate-900">Transport GPS Bus Fleet</span>
                    <input
                      type="checkbox"
                      checked={gpsTracking}
                      onChange={() => { }}
                      className="rounded text-blue-600"
                    />
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    Real-time vehicle telematics, route stoppage alarms, and live parent bus tracking.
                  </p>
                </div>

                <div
                  onClick={() => setRfidGate((p) => !p)}
                  className={`p-3 rounded-xl border cursor-pointer select-none transition-all ${rfidGate ? "bg-blue-50 border-blue-400 shadow-2xs" : "bg-slate-50 border-slate-200 opacity-70"
                    }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-slate-900">RFID Turnstile Gate</span>
                    <input
                      type="checkbox"
                      checked={rfidGate}
                      onChange={() => { }}
                      className="rounded text-blue-600"
                    />
                  </div>
                  <p className="text-[10.5px] text-slate-500">
                    Automated gate opening relay on verified RFID student card / teacher punch.
                  </p>
                </div>
              </div>

              {realtimeBiometrics && (
                <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs flex flex-col sm:flex-row items-center gap-3">
                  <span className="font-bold text-slate-700 whitespace-nowrap">
                    Realtime Biometric Terminal Serial:
                  </span>
                  <input
                    type="text"
                    value={realtimeTerminalSerial}
                    onChange={(e) => setRealtimeTerminalSerial(e.target.value)}
                    placeholder="e.g. RSS20240475119"
                    className="h-8 px-2.5 rounded-md border border-slate-300 font-mono font-bold text-slate-800 bg-white w-full sm:w-64"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 5: BANK, BRANDING & ADMIN CREDENTIALS */}
        {activeStep === 5 && (
          <div className="space-y-6">
            {/* PART A: BANK ACCOUNT DETAILS (FOR FEES) */}
            <div className="space-y-3">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <Landmark className="w-4 h-4 text-blue-600" />
                  <span>School Bank Account (For Fees Settlement)</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Bank account for fee counter settlement and direct online collection reconciliation.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Fee Account Beneficiary Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Modern Cambridge School Operational A/C"
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Fee Settlement Bank Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HDFC Bank / State Bank of India"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    School Account Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 50200034981122"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Bank IFSC Code
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. HDFC0001205"
                    value={ifscCode}
                    onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono font-bold uppercase text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Bank Branch Name
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Knowledge Park Branch"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    UPI VPA Handle
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. yourschool@hdfcbank"
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* PART B: WHITE-LABEL BRANDING & PORTAL IDENTITY */}
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                  White-Label Branding &amp; Portal Subdomain
                </h3>
                <p className="text-[11px] text-slate-500">
                  Configure custom portal subdomain and school brand colors.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Custom Subdomain
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. yourschool.schooliq.in"
                    value={subdomain}
                    onChange={(e) => setSubdomain(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 font-mono text-blue-700 font-semibold focus:outline-hidden focus:border-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Primary Brand Color (HEX)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-8 h-8 rounded border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={primaryColor}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                      className="w-full h-8 px-2 rounded-md border border-slate-300 font-mono text-slate-800 uppercase"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Secondary Accent Color (HEX)
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-8 h-8 rounded border border-slate-300 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={secondaryColor}
                      onChange={(e) => setSecondaryColor(e.target.value)}
                      className="w-full h-8 px-2 rounded-md border border-slate-300 font-mono text-slate-800 uppercase"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2 md:col-span-3">
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    School Tagline / Motto
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Inspiring Future Leaders"
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* PART C: PRIMARY SCHOOL ADMINISTRATOR LOGIN CREDENTIAL ACCOUNT */}
            <div className="space-y-3 pt-3 border-t border-slate-200">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Primary School Administrator Login Credential Account</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  These credentials will be permanently created in the platform login vault so the Principal can log in immediately.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      School Tenant Code
                    </label>
                    <div className="h-8 px-2.5 rounded-md border border-slate-200 bg-white font-mono font-bold text-blue-700 flex items-center">
                      {schoolCode || "AUTO-GENERATED"}
                    </div>
                  </div>

                  <div className="md:col-span-2 p-2.5 rounded-xl bg-gradient-to-r from-blue-50 to-indigo-50/70 border-2 border-blue-400/90 shadow-2xs">
                    <div className="flex items-center justify-between mb-1">
                      <label className="flex items-center gap-1.5 text-[11px] font-bold text-blue-950">
                        <Mail className="w-3.5 h-3.5 text-blue-600" />
                        <span>Admin Official Login Username / Email</span>
                        <span className="text-rose-500 font-bold">*</span>
                      </label>
                      <span className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-md bg-blue-600 text-white text-[9px] font-bold uppercase">
                        <KeyRound className="w-2.5 h-2.5" /> Portal Login &amp; Delivery Destination
                      </span>
                    </div>
                    <input
                      type="email"
                      required
                      placeholder="principal@yourschool.edu.in"
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      className="w-full h-8 px-2.5 rounded-md border-2 border-blue-300 bg-white font-mono font-bold text-slate-900 focus:border-blue-600 focus:outline-hidden"
                    />
                    <span className="block text-[10px] text-blue-900 font-semibold mt-1">
                      ⚠️ कृपया सही ईमेल दर्ज करें — स्कूल के लॉगिन क्रेडेंशियल्स और वेलकम लेटर इसी ईमेल पर भेजे जाएंगे।
                    </span>
                  </div>

                  <div className="md:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      Auto-Generated Secure Password
                    </label>
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type={showPassword ? "text" : "password"}
                          required
                          value={adminPasswordPreview}
                          onChange={(e) => setAdminPasswordPreview(e.target.value)}
                          className="w-full h-8 pl-2.5 pr-8 rounded-md border border-slate-300 bg-white font-mono font-bold text-amber-700"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((p) => !p)}
                          className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRegeneratePassword}
                        className="h-8 text-xs shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-500" />
                        Regenerate
                      </Button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      Assigned Platform Role
                    </label>
                    <div className="h-8 px-2.5 rounded-md border border-slate-200 bg-white font-semibold text-slate-800 flex items-center">
                      School Super Admin / Principal
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      SaaS Subscription Plan
                    </label>
                    <select
                      value={plan}
                      onChange={(e) => setPlan(e.target.value as SubscriptionPlan)}
                      className="w-full h-8 px-2 rounded-md border border-slate-300 bg-white font-medium text-slate-800"
                    >
                      <option value="Enterprise">Enterprise (Full Platform + Priority SLA)</option>
                      <option value="Standard">Standard Tier</option>
                      <option value="Starter">Starter Tier</option>
                      <option value="Custom">Custom Enterprise Contract</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-0.5">
                      Annual Contract Value (INR ₹)
                    </label>
                    <input
                      type="number"
                      value={contractValueInr}
                      onChange={(e) => setContractValueInr(Number(e.target.value))}
                      className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white font-mono font-bold text-emerald-700"
                    />
                  </div>
                </div>

                {/* Automated Resend Email Dispatch Toggle */}
                <div className="p-3.5 rounded-xl bg-gradient-to-r from-blue-50/90 to-indigo-50/70 border border-blue-200/90 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                      <Mail className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900">
                          Send Official Welcome Email with Credentials via Resend
                        </span>
                        <span className="px-1.5 py-0.2 rounded-full bg-emerald-100 text-[9.5px] font-bold text-emerald-700 border border-emerald-300">
                          Domain Verified: schooliqcrm.anvayrobo.com
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Sends branded HTML onboarding letter with school code, username, password &amp; direct login button to {principalEmail || adminUsername || "Principal's Email"}.
                      </p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    id="send_email_resend"
                    checked={sendEmailViaResend}
                    onChange={(e) => setSendEmailViaResend(e.target.checked)}
                    className="h-4.5 w-4.5 rounded text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center gap-2 text-xs">
                  <input
                    type="checkbox"
                    id="mark_contract_paid"
                    checked={markContractPaid}
                    onChange={(e) => setMarkContractPaid(e.target.checked)}
                    className="rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <label htmlFor="mark_contract_paid" className="font-semibold text-slate-700 cursor-pointer">
                    Payment already received for initial annual contract (records subscription status as PAID in Master Ledger)
                  </label>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 5. STEP ACTIONS & NAVIGATION BAR (DIRECTLY BELOW FORM) */}
      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 shadow-xs flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="text-xs text-slate-500 hidden sm:block">
            School: <span className="font-bold text-slate-800">{schoolName || "New School"}</span> (
            <span className="font-mono text-blue-700 font-bold">{schoolCode || "No Code"}</span>)
          </div>

          {/* Live Auto-Save Pill */}
          {lastSavedTime && (
            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200 font-medium">
              <Check className="w-3 h-3 text-emerald-600" />
              {lastSavedTime}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button
            type="button"
            onClick={handlePrevStep}
            disabled={activeStep === 1}
            title="Previous Step"
            aria-label="Previous Step"
            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 shadow-2xs"
          >
            <span className="uiverse-pill-icon"><ArrowLeft className="w-4 h-4 stroke-[2.5]" /></span>
            <span className="uiverse-pill-label">Previous</span>
          </button>

          <button
            type="button"
            onClick={() => saveDraft(activeStep)}
            title="Save Draft"
            aria-label="Save Draft"
            className="uiverse-pill-btn uiverse-pill-sm border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 shadow-2xs"
          >
            <span className="uiverse-pill-icon"><Save className="w-4 h-4 text-slate-600" /></span>
            <span className="uiverse-pill-label">Save Draft</span>
          </button>

          {activeStep < 5 ? (
            <button
              type="button"
              onClick={handleNextStep}
              title={`Next: ${ONBOARDING_STEPS[activeStep]?.shortTitle || "Next Step"}`}
              aria-label="Next Step"
              className="uiverse-pill-btn uiverse-pill-sm bg-blue-600 hover:bg-blue-700 text-white shadow-md"
            >
              <span className="uiverse-pill-icon"><ArrowRight className="w-4 h-4 stroke-[2.5]" /></span>
              <span className="uiverse-pill-label">
                Next: {ONBOARDING_STEPS[activeStep]?.shortTitle || "Step"}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleCompleteOnboarding()}
              disabled={isSubmitting}
              title="Complete Onboarding & Launch School"
              aria-label="Complete Onboarding & Launch School"
              className="uiverse-pill-btn uiverse-pill-sm bg-emerald-600 hover:bg-emerald-700 text-white shadow-md"
            >
              <span className="uiverse-pill-icon">
                {isSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 stroke-[2.5]" />
                )}
              </span>
              <span className="uiverse-pill-label">
                {isSubmitting ? "Launching..." : "Launch School"}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Floating Auto-Save Toast Feedback */}
      {showSaveToast && (
        <div className="fixed bottom-20 right-6 z-40 bg-slate-900 text-white px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>Progress auto-saved successfully!</span>
        </div>
      )}

      {/* 6. SUCCESS CONFIRMATION MODAL WITH SCANNABLE QR & CREDENTIALS */}
      {registeredTenant && (
        <Modal
          isOpen={isSuccessModalOpen}
          onClose={() => {
            setIsSuccessModalOpen(false);
            router.push("/master-admin");
          }}
          title="School Tenant Successfully Provisioned!"
          size="lg"
        >
          <div className="p-6 text-center space-y-6">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-lg font-bold text-slate-900">
                {registeredTenant.name} is Live on SchoolIQ!
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Multi-tenant workspace provisioned with {registeredTenant.enabledModules.length} active modules.
              </p>
            </div>

            {/* Official Credentials Slip */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 text-left max-w-lg mx-auto shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-600 uppercase tracking-wider">
                  Official School Credentials
                </span>
                <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
                  Tenant Active
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-slate-400 block font-medium">Tenant School Code</span>
                  <span className="font-mono font-bold text-blue-700 text-sm">
                    {registeredTenant.schoolCode}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block font-medium">Regulatory Board</span>
                  <span className="font-semibold text-slate-800">{registeredTenant.board}</span>
                </div>

                <div>
                  <span className="text-slate-400 block font-medium">Admin Login Username</span>
                  <span className="font-mono text-slate-900 font-medium truncate block">
                    {registeredTenant.adminUsername}
                  </span>
                </div>

                <div>
                  <span className="text-slate-400 block font-medium">Initial Password</span>
                  <span className="font-mono font-bold text-amber-700 text-sm">
                    {registeredTenant.adminPasswordPreview}
                  </span>
                </div>
              </div>

              {registeredTenant.dedicatedTableName && (
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
                  <span className="text-slate-500 font-semibold">
                    Isolated DB Table (RLS Locked):
                  </span>
                  <span className="font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                    {registeredTenant.dedicatedTableName}
                  </span>
                </div>
              )}

              {/* Dedicated School Portal URL Box */}
              <div className="pt-3 border-t border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-700">
                    Dedicated Customized School Login Link (Principal, Teachers &amp; Staff)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(
                        `${getAppBaseUrl()}/portal/${encodeURIComponent(registeredTenant.schoolCode)}`
                      );
                      setCopiedStatus(true);
                      setTimeout(() => setCopiedStatus(false), 2000);
                    }}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-800 cursor-pointer"
                  >
                    Copy Link
                  </button>
                </div>
                <div className="font-mono text-[11px] text-blue-700 bg-white border border-blue-200 px-3 py-2 rounded-lg break-all select-all">
                  {`${getAppBaseUrl()}/portal/${encodeURIComponent(registeredTenant.schoolCode)}`}
                </div>
              </div>

              {/* Scannable Login QR Code */}
              <div className="pt-3 border-t border-slate-200 flex items-center gap-4">
                <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                  <QRCodeImage
                    value={`${getAppBaseUrl()}/portal/${encodeURIComponent(registeredTenant.schoolCode)}`}
                    size={80}
                  />
                </div>
                <div className="text-xs text-slate-600 space-y-1">
                  <div className="font-bold text-slate-800">Scannable Tenant Login QR</div>
                  <p className="text-[11px] text-slate-500">
                    Scan with any smartphone or POS terminal to directly open the login page with pre-filled school code.
                  </p>
                </div>
              </div>
            </div>

            {/* Automated Resend Email Delivery Status Box */}
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-left max-w-lg mx-auto shadow-2xs">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-white shrink-0 ${emailSendingStatus === "sent"
                        ? "bg-emerald-600"
                        : emailSendingStatus === "error"
                          ? "bg-amber-600"
                          : emailSendingStatus === "sending"
                            ? "bg-blue-600 animate-pulse"
                            : "bg-slate-400"
                      }`}
                  >
                    <Mail className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <span className="text-xs font-bold text-slate-800">
                      {emailSendingStatus === "sent"
                        ? "Credentials Email Successfully Dispatched!"
                        : emailSendingStatus === "sending"
                          ? "Dispatching Credentials Email via Resend..."
                          : emailSendingStatus === "error"
                            ? "Email Dispatch Warning"
                            : "Credentials Email Notification"}
                    </span>
                    <p className="text-[10.5px] text-slate-500 font-mono truncate max-w-xs">
                      {emailStatusMessage ||
                        `Recipient: ${registeredTenant.principalEmail || registeredTenant.adminUsername
                        }`}
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => dispatchResendEmail(registeredTenant)}
                  disabled={emailSendingStatus === "sending"}
                  className="h-7 text-[11px] px-2.5 text-blue-600 border-blue-200 hover:bg-blue-50 font-semibold"
                >
                  <RefreshCw
                    className={`w-3 h-3 mr-1 ${emailSendingStatus === "sending" ? "animate-spin" : ""
                      }`}
                  />
                  Resend Email
                </Button>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Button variant="outline" size="sm" onClick={copyCredentials} className="text-xs">
                <Copy className="w-3.5 h-3.5 mr-1" />
                {copiedStatus ? "Copied to Clipboard!" : "Copy Full Credentials"}
              </Button>

              <a
                href={`https://wa.me/${(registeredTenant.principalPhone || registeredTenant.contactPhone || "").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                  `Official SchoolIQ ERP Credentials:\nSchool: ${registeredTenant.name}\nSchool Code: ${registeredTenant.schoolCode}\nPortal Login URL: ${getAppBaseUrl()}/portal/${encodeURIComponent(registeredTenant.schoolCode)}\nAdmin Username: ${registeredTenant.adminUsername}\nInitial Password: ${registeredTenant.adminPasswordPreview}\nActive Modules: ${registeredTenant.enabledModules.length}`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                Share on WhatsApp
              </a>

              <Link
                href={`/portal/${encodeURIComponent(registeredTenant.schoolCode)}`}
                target="_blank"
              >
                <Button size="sm" className="text-xs bg-blue-600 hover:bg-blue-700 text-white font-bold">
                  <ExternalLink className="w-3.5 h-3.5 mr-1" />
                  Test Login as School
                </Button>
              </Link>

              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setIsSuccessModalOpen(false);
                  router.push("/master-admin");
                }}
                className="text-xs text-slate-600"
              >
                Return to Directory
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
