"use client";

import React, { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  User,
  Users,
  Search,
  Plus,
  Camera,
  Trash2,
  Save,
  Printer,
  RotateCcw,
  CheckCircle2,
  FileText,
  School,
  Bus,
  MapPin,
  HeartPulse,
  Award,
  ScanLine,
  IdCard,
  Loader2,
  AlertCircle,
  UploadCloud,
  ExternalLink,
  X,
  ChevronDown,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  Mail,
  Check,
  FileDown,
} from "lucide-react";
import { openPrintableBlankAdmissionForm } from "@/lib/printBlankAdmissionForm";
import { launchFireworks } from "@/lib/celebrationFireworks";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { QRCodeImage } from "@/components/common/QRCodeImage";
import { useToast } from "@/components/ui/Toast";
import { Enquiry, ApplicationDocument, DocumentType } from "@/types/admissions";
import {
  StudentRegistrationMetaDto,
  SchoolStudentDto,
  apiCreateDirectAdmission,
  apiFetchApplicationById,
  apiFetchEnquiries,
  apiFetchEnquiryById,
  apiFetchSchoolStudents,
  apiFetchStudentRegistrationMeta,
  apiUploadAdmissionFile,
} from "@/services/admissionsApiService";

const ACADEMIC_MONTHS = [
  { key: "Apr", label: "Apr" },
  { key: "May", label: "May" },
  { key: "Jun", label: "Jun" },
  { key: "Jul", label: "Jul" },
  { key: "Aug", label: "Aug" },
  { key: "Sep", label: "Sep" },
  { key: "Oct", label: "Oct" },
  { key: "Nov", label: "Nov" },
  { key: "Dec", label: "Dec" },
  { key: "Jan", label: "Jan" },
  { key: "Feb", label: "Feb" },
  { key: "Mar", label: "Mar" },
];

const DEFAULT_TRANSPORT_MONTHS: Record<string, boolean> = {
  Apr: true,
  May: true,
  Jun: false,
  Jul: true,
  Aug: true,
  Sep: true,
  Oct: true,
  Nov: true,
  Dec: true,
  Jan: true,
  Feb: true,
  Mar: true,
};

interface StyledComboboxProps {
  value: string;
  onChange: (val: string) => void;
  options: string[];
  placeholder?: string;
  bold?: boolean;
  className?: string;
}

const StyledCombobox: React.FC<StyledComboboxProps> = ({
  value,
  onChange,
  options,
  placeholder,
  bold = true,
  className = "w-full",
}) => {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = value.trim().toLowerCase();
    if (!q || options.some((o) => o.toLowerCase() === q)) return options;
    const matches = options.filter((o) => o.toLowerCase().includes(q));
    return matches.length > 0 ? matches : options;
  }, [options, value]);

  return (
    <div className={`relative ${className}`} ref={boxRef}>
      <div className="relative flex items-center">
        <input
          type="text"
          value={value}
          placeholder={placeholder}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          className={`w-full h-8 pl-2.5 pr-7 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 ${
            bold ? "font-bold" : "font-medium"
          } focus:outline-hidden focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 transition-all`}
        />
        <button
          type="button"
          tabIndex={-1}
          onClick={() => setOpen((prev) => !prev)}
          className="cursor-pointer absolute right-1.5 p-0.5 text-slate-400 hover:text-indigo-600 transition-colors"
        >
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          />
        </button>
      </div>

      {open && filtered.length > 0 && (
        <div className="absolute left-0 right-0 z-40 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl py-1">
          {filtered.map((opt) => {
            const isSelected = value.trim().toLowerCase() === opt.toLowerCase();
            return (
              <button
                key={opt}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(opt);
                  setOpen(false);
                }}
                className={`cursor-pointer w-full px-3 py-1.5 text-left text-xs flex items-center justify-between transition-colors ${
                  isSelected
                    ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-bold"
                    : "text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                }`}
              >
                <span className="truncate">{opt}</span>
                {isSelected && <Check className="h-3.5 w-3.5 text-indigo-600 shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

const INTAKE_MODES: string[] = [
  "Direct Admission",
  "From Enquiry Conversion",
  "Admissions CRM Direct",
  "Transfer Admission",
  "Re-admission",
];

const ENQUIRY_SOURCES: string[] = [
  "Walk-in",
  "Website",
  "Phone Call",
  "Parent Referral",
  "Social Media",
  "Google Ads",
  "Education Fair",
  "Admissions CRM",
  "Enquiry",
  "Other",
];

const DOC_UPLOAD_SLOTS: Array<{ type: DocumentType; label: string }> = [
  { type: "birth_certificate", label: "Birth Certificate" },
  { type: "previous_school_records", label: "Previous Marksheet / Result" },
  { type: "transfer_certificate", label: "Transfer Certificate (TC)" },
  { type: "other", label: "Student Aadhaar / ID" },
  { type: "parent_id_proof", label: "Parent Photo / ID Proof" },
  { type: "address_proof", label: "Address Proof" },
];

export interface SiblingItem {
  id: string;
  admissionNo: string;
  name: string;
  fatherName: string;
  classSection: string;
}

interface StudentRegistrationFormViewProps {
  mode?: "registration" | "direct";
}

function createInitialFormState(
  prefillCandidate?: string | null,
  prefillParent?: string | null,
  prefillPhone?: string | null,
  prefillClass?: string | null,
  prefillAdmissionId?: string | null
) {
  const today = new Date().toISOString().split("T")[0];
  const yr = new Date().getFullYear();
  return {
    schoolCollege: "",
    session: `${yr}-${yr + 1}`,
    admissionNo: "",
    registrationType: prefillAdmissionId ? "Admissions CRM Direct" : "Direct Admission",
    regDate: today,
    enquiryType: prefillAdmissionId ? "Admissions CRM" : "Walk-in",

    name: prefillCandidate || "",
    fName: prefillParent || "",
    mName: "",
    gender: "Male" as "Male" | "Female" | "Other",
    dob: "",
    birthPlace: "",
    isCwsn: false,
    cwsnDisabilityType: "",
    bloodGroup: "",
    category: "General",
    familyId: "",
    religion: "",
    caste: "",
    aadhaarNo: "",
    apaarId: "",
    penNo: "",
    srnNo: "",
    guardianMob: prefillPhone || "",
    stuOtherMob: "",
    email: "",
    nationality: "Indian",

    classCourse: prefillClass || "",
    section: "A",
    stream: "",
    rollNo: "",
    board: "",
    house: "",
    houseRole: "Member",
    optionalSubject: "",
    secondLanguage: "",
    thirdLanguage: "",
    isMigration: false,
    isLateralEntry: false,
    isProvisional: false,

    isTransportRequired: false,
    transportArea: "",
    transportRoute: "",
    busNo: "",
    busStop: "",
    chargePerMonth: "",
    transportMonths: { ...DEFAULT_TRANSPORT_MONTHS } as Record<string, boolean>,

    presentAddress: "",
    presentVillageArea: "",
    presentPostOffice: "",
    presentCity: "",
    presentState: "",
    presentPinCode: "",
    presentPhoneNo: "",

    sameAsPresentAddress: true,
    permanentAddress: "",
    permanentVillageArea: "",
    permanentPostOffice: "",
    permanentCity: "",
    permanentState: "",
    permanentPinCode: "",
    permanentPhoneNo: "",

    referredByName: "",
    referredByRelation: "",
    referralNotes: "",

    fatherQualification: "",
    fatherOccupation: "",
    fatherOrg: "",
    fatherIncome: "",
    fatherOfficeAddress: "",
    motherQualification: "",
    motherOccupation: "",
    motherOrg: "",
    motherIncome: "",
    motherOfficeAddress: "",
    motherMobile: "",
    motherEmail: "",
    emergencyContactPerson: "",
    emergencyContactPhone: "",
    guardianRelation: "Father",

    previousSchool: "",
    previousBoard: "",
    previousClass: "",
    previousMarksPercentage: "",
    previousTcNo: "",
    previousTcDate: "",
    allergies: "",
    identificationMark: "",
  };
}

export const StudentRegistrationFormView: React.FC<StudentRegistrationFormViewProps> = ({
  mode = "registration",
}) => {
  const searchParams = useSearchParams();
  const toast = useToast();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const prefillAdmissionId = searchParams.get("admissionId");
  const prefillEnquiryId = searchParams.get("enquiryId");
  const prefillCandidate = searchParams.get("candidate");
  const prefillClass = searchParams.get("class");
  const prefillParent = searchParams.get("parent");
  const prefillPhone = searchParams.get("phone");

  const [activeTab, setActiveTab] = useState<"main" | "parent" | "other">("main");
  const [meta, setMeta] = useState<StudentRegistrationMetaDto | null>(null);
  const [metaError, setMetaError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [parentPortalEmail, setParentPortalEmail] = useState("");
  const [parentPassword, setParentPassword] = useState("");
  const [showParentPass, setShowParentPass] = useState(false);
  const [sendWelcomeEmail, setSendWelcomeEmail] = useState(true);

  // Linked enquiry & live enquiry search
  const [linkedEnquiryId, setLinkedEnquiryId] = useState<string | null>(prefillEnquiryId);
  const [linkedEnquiryNumber, setLinkedEnquiryNumber] = useState<string | null>(null);
  const [enquiryLookup, setEnquiryLookup] = useState("");
  const [enquiriesList, setEnquiriesList] = useState<Enquiry[]>([]);
  const [showEnquiryDropdown, setShowEnquiryDropdown] = useState(false);

  // R2 Photo & Documents state
  const [studentPhotoUrl, setStudentPhotoUrl] = useState<string>("");
  const [studentPhotoPreview, setStudentPhotoPreview] = useState<string>("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingDocType, setUploadingDocType] = useState<string | null>(null);
  const [uploadedDocs, setUploadedDocs] = useState<Record<string, ApplicationDocument>>({});

  // Siblings real DB lookup
  const [siblings, setSiblings] = useState<SiblingItem[]>([]);
  const [isAddSiblingModalOpen, setIsAddSiblingModalOpen] = useState(false);
  const [siblingSearchQuery, setSiblingSearchQuery] = useState("");
  const [siblingSearchResults, setSiblingSearchResults] = useState<SchoolStudentDto[]>([]);
  const [loadingSiblings, setLoadingSiblings] = useState(false);

  // Success Modal
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [generatedAdmissionNo, setGeneratedAdmissionNo] = useState("");
  const [createdStudentId, setCreatedStudentId] = useState("");
  const [createdClassSection, setCreatedClassSection] = useState("");

  const [form, setForm] = useState(() =>
    createInitialFormState(
      prefillCandidate,
      prefillParent,
      prefillPhone,
      prefillClass,
      prefillAdmissionId
    )
  );

  // Load real school metadata & active enquiries
  useEffect(() => {
    let active = true;
    const loadMetaAndEnquiries = async () => {
      const [metaRes, enqRes] = await Promise.all([
        apiFetchStudentRegistrationMeta(),
        apiFetchEnquiries(),
      ]);
      if (!active) return;

      if (metaRes.success && metaRes.data) {
        const m = metaRes.data;
        setMeta(m);
        setMetaError(null);
        setForm((prev) => ({
          ...prev,
          schoolCollege: prev.schoolCollege || m.school.name,
          session: prev.session || m.activeSessionName,
          board: prev.board || m.school.board || "",
        }));
      } else {
        setMetaError(metaRes.error || "Unable to load school profile.");
      }

      if (enqRes.success) {
        setEnquiriesList(
          enqRes.data.filter((e) => e.status !== "converted" && e.status !== "closed")
        );
      }
    };

    void loadMetaAndEnquiries();
    const onSessionChange = () => void loadMetaAndEnquiries();
    window.addEventListener("schooliq_session_updated", onSessionChange);
    return () => {
      active = false;
      window.removeEventListener("schooliq_session_updated", onSessionChange);
    };
  }, []);

  const applyEnquiryToForm = (enq: Enquiry) => {
    setLinkedEnquiryId(enq.id);
    setLinkedEnquiryNumber(enq.enquiryNumber);
    setEnquiryLookup(`${enq.enquiryNumber} — ${enq.studentName}`);
    setShowEnquiryDropdown(false);
    setForm((prev) => ({
      ...prev,
      registrationType: "From Enquiry Conversion",
      enquiryType: enq.source || "Enquiry",
      name: enq.studentName || prev.name,
      dob: enq.dateOfBirth || prev.dob,
      gender: (enq.gender as "Male" | "Female" | "Other") || prev.gender,
      fName: enq.parentName || prev.fName,
      guardianMob: enq.mobileNumber || prev.guardianMob,
      email: enq.email || prev.email,
      classCourse: enq.interestedClass || prev.classCourse,
      previousSchool: enq.previousSchool || prev.previousSchool,
      presentAddress: enq.address || prev.presentAddress,
      presentCity: enq.city || prev.presentCity,
    }));
    toast.success("Enquiry Linked", `Auto-filled details from ${enq.enquiryNumber}.`);
  };

  // Optional URL ?enquiryId=... or ?admissionId=... prefill from CRM
  useEffect(() => {
    let active = true;
    const loadUrlPrefill = async () => {
      if (prefillEnquiryId) {
        const res = await apiFetchEnquiryById(prefillEnquiryId);
        if (active && res.success && res.data?.enquiry) {
          applyEnquiryToForm(res.data.enquiry);
        }
      } else if (prefillAdmissionId) {
        const res = await apiFetchApplicationById(prefillAdmissionId);
        if (active && res.success && res.data) {
          const app = res.data;
          setLinkedEnquiryId(app.enquiryReferenceId || null);
          if (app.studentPhotoUrl) {
            setStudentPhotoUrl(app.studentPhotoUrl);
            setStudentPhotoPreview(app.studentPhotoUrl);
          }
          setForm((prev) => ({
            ...prev,
            name: app.studentName || prev.name,
            dob: app.dateOfBirth || prev.dob,
            gender: (app.gender as "Male" | "Female" | "Other") || prev.gender,
            bloodGroup: app.bloodGroup || prev.bloodGroup,
            classCourse: app.appliedClass || prev.classCourse,
            fName: app.fatherName || prev.fName,
            mName: app.motherName || prev.mName,
            guardianMob: app.guardianMobile || prev.guardianMob,
            email: app.email || prev.email,
            presentAddress: app.residentialAddress || prev.presentAddress,
            presentCity: app.city || prev.presentCity,
            presentPinCode: app.pincode || prev.presentPinCode,
            previousSchool: app.previousSchool || prev.previousSchool,
          }));
        }
      }
    };
    void loadUrlPrefill();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefillEnquiryId, prefillAdmissionId]);

  // Search existing students in DB when Sibling modal is open
  useEffect(() => {
    if (!isAddSiblingModalOpen) return;
    let active = true;
    const t = setTimeout(async () => {
      setLoadingSiblings(true);
      const res = await apiFetchSchoolStudents({
        search: siblingSearchQuery.trim() || undefined,
      });
      if (active) {
        if (res.success) {
          setSiblingSearchResults(res.data);
        }
        setLoadingSiblings(false);
      }
    }, 250);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [isAddSiblingModalOpen, siblingSearchQuery]);

  const calculatedAge = useMemo(() => {
    if (!form.dob) return "Enter DOB";
    const birthDate = new Date(form.dob);
    const refDate = new Date();
    if (isNaN(birthDate.getTime())) return "Invalid DOB";

    let years = refDate.getFullYear() - birthDate.getFullYear();
    let months = refDate.getMonth() - birthDate.getMonth();
    let days = refDate.getDate() - birthDate.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonth = new Date(refDate.getFullYear(), refDate.getMonth(), 0);
      days += prevMonth.getDate();
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }
    if (years < 0) return "Invalid Date";
    return `${years} Yrs, ${months} Mths, ${days} Days`;
  }, [form.dob]);

  const handleChange = (field: string, value: string | boolean) => {
    setForm((prev) => {
      const updated = { ...prev, [field]: value };
      if (updated.sameAsPresentAddress) {
        if (field === "presentAddress") updated.permanentAddress = value as string;
        if (field === "presentVillageArea") updated.permanentVillageArea = value as string;
        if (field === "presentPostOffice") updated.permanentPostOffice = value as string;
        if (field === "presentCity") updated.permanentCity = value as string;
        if (field === "presentState") updated.permanentState = value as string;
        if (field === "presentPinCode") updated.permanentPinCode = value as string;
        if (field === "presentPhoneNo") updated.permanentPhoneNo = value as string;
      }
      if (field === "sameAsPresentAddress" && value === true) {
        updated.permanentAddress = updated.presentAddress;
        updated.permanentVillageArea = updated.presentVillageArea;
        updated.permanentPostOffice = updated.presentPostOffice;
        updated.permanentCity = updated.presentCity;
        updated.permanentState = updated.presentState;
        updated.permanentPinCode = updated.presentPinCode;
        updated.permanentPhoneNo = updated.presentPhoneNo;
      }
      return updated;
    });
  };

  const handleToggleTransportMonth = (monthKey: string) => {
    setForm((prev) => ({
      ...prev,
      transportMonths: {
        ...prev.transportMonths,
        [monthKey]: !prev.transportMonths[monthKey],
      },
    }));
  };

  const handleSelectAllMonths = (select: boolean) => {
    const newMonths: Record<string, boolean> = {};
    ACADEMIC_MONTHS.forEach((m) => {
      newMonths[m.key] = select;
    });
    setForm((prev) => ({ ...prev, transportMonths: newMonths }));
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    const localPreview = URL.createObjectURL(file);
    setStudentPhotoPreview(localPreview);

    const res = await apiUploadAdmissionFile(file, "student_photo");
    setUploadingPhoto(false);

    if (!res.success || !res.url) {
      setStudentPhotoPreview(studentPhotoUrl || "");
      toast.error("Photo Upload Failed", res.error || "Unable to upload photo to storage.");
      return;
    }

    setStudentPhotoUrl(res.url);
    setStudentPhotoPreview(res.previewUrl || res.url);
    toast.success("Photo Uploaded", "Student photograph uploaded to cloud storage.");
  };

  const handleDocFileUpload = async (docType: DocumentType, label: string, file?: File) => {
    if (!file) return;
    setUploadingDocType(docType);
    const res = await apiUploadAdmissionFile(file, docType);
    setUploadingDocType(null);

    if (!res.success || !res.url) {
      toast.error("Upload Failed", res.error || `Failed to upload ${label}.`);
      return;
    }

    setUploadedDocs((prev) => ({
      ...prev,
      [docType]: {
        id: `${docType}-${Date.now()}`,
        type: docType,
        label,
        fileName: res.fileName || file.name,
        previewUrl: res.url,
        uploadDate: new Date().toISOString().split("T")[0],
        status: "verified",
      },
    }));
    toast.success("Document Attached", `${label} uploaded and linked cleanly.`);
  };

  const handleAddSibling = (stu: SchoolStudentDto) => {
    if (!siblings.some((s) => s.id === stu.id)) {
      setSiblings((prev) => [
        ...prev,
        {
          id: stu.id,
          admissionNo: stu.admissionNo,
          name: stu.name,
          fatherName: stu.guardianName || "",
          classSection: `${stu.className}${stu.sectionName ? `-${stu.sectionName}` : ""}`,
        },
      ]);
    }
    setIsAddSiblingModalOpen(false);
    setSiblingSearchQuery("");
  };

  const handleReset = () => {
    setLinkedEnquiryId(null);
    setLinkedEnquiryNumber(null);
    setEnquiryLookup("");
    setStudentPhotoUrl("");
    setStudentPhotoPreview("");
    setUploadedDocs({});
    setSiblings([]);
    const base = createInitialFormState(null, null, null, null, null);
    if (meta) {
      base.schoolCollege = meta.school.name;
      base.session = meta.activeSessionName;
      base.board = meta.school.board;
    }
    setForm(base);
  };

  const handleSave = async (actionType: "save" | "print" | "fee") => {
    if (!form.name.trim()) {
      toast.warning("Missing Name", "Please enter the Student Full Name.");
      return;
    }
    if (!form.fName.trim()) {
      toast.warning("Missing Father Name", "Please enter Father's / Primary Guardian Name.");
      return;
    }
    if (!form.guardianMob.trim()) {
      toast.warning("Missing Mobile", "Please enter Guardian Primary Mobile Number.");
      return;
    }
    if (!form.dob.trim()) {
      toast.warning("Missing DOB", "Date of Birth is required for the Student ID Card.");
      return;
    }
    if (!(studentPhotoUrl || studentPhotoPreview)) {
      toast.warning("Missing Student Photo", "Please upload Student Photo for the ID Card.");
      return;
    }
    if (!form.presentAddress.trim()) {
      toast.warning("Missing Address", "Present Address is required for the Student ID Card.");
      return;
    }
    if (!form.classCourse.trim()) {
      toast.warning("Missing Class", "Please enter the Class / Course name for your school.");
      return;
    }

    setSubmitting(true);
    const res = await apiCreateDirectAdmission({
      studentName: form.name.trim(),
      fatherName: form.fName.trim(),
      motherName: form.mName.trim() || undefined,
      gender: form.gender,
      dateOfBirth: form.dob || undefined,
      regDate: form.regDate || undefined,
      admissionNo: form.admissionNo.trim() || undefined,
      branchName: form.schoolCollege.trim() || undefined,
      sessionName: form.session.trim() || undefined,
      registrationType: form.registrationType,
      enquiryType: form.enquiryType,
      enquiryId: linkedEnquiryId || undefined,

      bloodGroup: form.bloodGroup.trim() || undefined,
      category: form.category.trim() || undefined,
      religion: form.religion.trim() || undefined,
      caste: form.caste.trim() || undefined,
      nationality: form.nationality.trim() || "Indian",
      birthPlace: form.birthPlace.trim() || undefined,
      isCwsn: form.isCwsn,
      cwsnDisabilityType: form.cwsnDisabilityType.trim() || undefined,
      familyId: form.familyId.trim() || undefined,
      aadhaarNo: form.aadhaarNo.trim() || undefined,
      apaarId: form.apaarId.trim() || undefined,
      penNo: form.penNo.trim() || undefined,
      srnNo: form.srnNo.trim() || undefined,

      guardianMobile: form.guardianMob.trim(),
      motherMobile: form.motherMobile.trim() || undefined,
      motherEmail: form.motherEmail.trim() || undefined,
      email: form.email.trim() || undefined,
      parentPortalEmail: (parentPortalEmail || form.email).trim() || undefined,
      parentPassword: parentPassword.trim() || undefined,
      sendWelcomeEmail,

      className: form.classCourse.trim(),
      sectionName: form.section.trim() || "A",
      stream: form.stream.trim() || undefined,
      rollNo: form.rollNo.trim() || undefined,
      board: form.board.trim() || undefined,
      houseName: form.house.trim() || undefined,
      houseRole: form.houseRole.trim() || undefined,
      optionalSubject: form.optionalSubject.trim() || undefined,
      secondLanguage: form.secondLanguage.trim() || undefined,
      thirdLanguage: form.thirdLanguage.trim() || undefined,
      isMigration: form.isMigration,
      isLateralEntry: form.isLateralEntry,
      isProvisional: form.isProvisional,

      photoUrl: studentPhotoUrl || undefined,

      isTransportRequired: form.isTransportRequired,
      transportArea: form.transportArea.trim(),
      transportRoute: form.transportRoute.trim(),
      busNo: form.busNo.trim(),
      busStop: form.busStop.trim(),
      chargePerMonth: form.chargePerMonth.trim(),
      transportMonths: form.transportMonths,

      presentAddress: {
        address: form.presentAddress,
        villageArea: form.presentVillageArea,
        postOffice: form.presentPostOffice,
        city: form.presentCity,
        state: form.presentState,
        pinCode: form.presentPinCode,
        phoneNo: form.presentPhoneNo,
      },
      permanentAddress: {
        address: form.permanentAddress,
        villageArea: form.permanentVillageArea,
        postOffice: form.permanentPostOffice,
        city: form.permanentCity,
        state: form.permanentState,
        pinCode: form.permanentPinCode,
        phoneNo: form.permanentPhoneNo,
      },
      parentDetails: {
        fatherQualification: form.fatherQualification,
        fatherOccupation: form.fatherOccupation,
        fatherOrg: form.fatherOrg,
        fatherIncome: form.fatherIncome,
        fatherOfficeAddress: form.fatherOfficeAddress,
        motherQualification: form.motherQualification,
        motherOccupation: form.motherOccupation,
        motherOrg: form.motherOrg,
        motherIncome: form.motherIncome,
        motherOfficeAddress: form.motherOfficeAddress,
        emergencyContactPerson: form.emergencyContactPerson,
        emergencyContactPhone: form.emergencyContactPhone,
        guardianRelation: form.guardianRelation,
      },
      previousAcademic: {
        previousSchool: form.previousSchool,
        previousBoard: form.previousBoard,
        previousClass: form.previousClass,
        previousMarksPercentage: form.previousMarksPercentage,
        previousTcNo: form.previousTcNo,
        previousTcDate: form.previousTcDate,
      },
      medical: {
        allergies: form.allergies,
        identificationMark: form.identificationMark,
      },
      siblingIds: siblings.map((s) => s.id),
      documents: Object.values(uploadedDocs),
      referredBy: form.referredByName
        ? {
            name: form.referredByName,
            relation: form.referredByRelation,
            notes: form.referralNotes,
          }
        : null,
    });
    setSubmitting(false);

    if (!res.success || !res.student) {
      toast.error("Admission Failed", res.error || "Could not create student record.");
      return;
    }

    setGeneratedAdmissionNo(res.student.admissionNo);
    const parentPortal = (res as { parentPortal?: { created?: boolean; email?: string; password?: string; emailSent?: boolean } }).parentPortal;
    if (parentPortal?.created && parentPortal.email) {
      toast.success(
        "Parent Portal Credentials Issued",
        `Login: ${parentPortal.email} | Password: ${parentPortal.password}${parentPortal.emailSent ? " (Welcome Email Sent)" : ""}`
      );
    }
    setCreatedStudentId(res.student.id);
    setCreatedClassSection(`${res.student.className} - ${res.student.sectionName}`);
    launchFireworks();
    toast.success("Student Admitted", res.message || `${res.student.name} enrolled cleanly.`);

    if (actionType === "print") {
      setTimeout(() => window.print(), 300);
    }
    setShowSuccessModal(true);

    // Refresh metadata counts cleanly
    void apiFetchStudentRegistrationMeta().then((m) => {
      if (m.success && m.data) setMeta(m.data);
    });
  };

  const filteredEnquiries = useMemo(() => {
    const q = enquiryLookup.trim().toLowerCase();
    if (!q) return enquiriesList.slice(0, 8);
    return enquiriesList
      .filter(
        (e) =>
          e.studentName.toLowerCase().includes(q) ||
          e.parentName.toLowerCase().includes(q) ||
          e.enquiryNumber.toLowerCase().includes(q) ||
          e.mobileNumber.includes(q)
      )
      .slice(0, 8);
  }, [enquiryLookup, enquiriesList]);

  const selectedTransportMonthCount = Object.values(form.transportMonths).filter(Boolean).length;

  return (
    <div className="space-y-4 pb-12">
      {metaError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{metaError}</span>
        </div>
      )}

      {/* 2. TOP REGISTRATION HEADER CARD */}
      <div className="bg-white rounded-xl border border-slate-200/80 shadow-xs p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-[#0288D1]" />
            <h2 className="text-base font-bold text-slate-800 tracking-tight uppercase">
              {mode === "direct"
                ? "Direct Walk-in Student Admission"
                : "Student Admission & Direct Enrolment"}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<FileDown className="h-3.5 w-3.5 text-indigo-600" />}
              onClick={() =>
                void openPrintableBlankAdmissionForm({
                  name: meta?.school?.name,
                  board: meta?.school?.board,
                  address: [meta?.school?.city, meta?.school?.state].filter(Boolean).join(", "),
                  session: form.session || meta?.academicSessions?.[0]?.name,
                  classes: meta?.suggestions?.classes,
                })
              }
            >
              Sample Form
            </Button>
            <span className="px-3 py-1 rounded-md bg-rose-50 text-rose-700 font-bold border border-rose-200">
              Total Enrolled: {meta?.totalStudents ?? 0}
            </span>
            <span className="px-3 py-1 rounded-md bg-blue-50 text-[#0288D1] font-bold border border-blue-200">
              Last Adm No: {meta?.lastAdmissionNo || "None yet"}
            </span>
          </div>
        </div>

        <div className="flex flex-col xl:flex-row gap-4 justify-between">
          <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                School / Campus
              </label>
              <StyledCombobox
                value={form.schoolCollege}
                onChange={(val) => handleChange("schoolCollege", val)}
                options={Array.from(
                  new Set([
                    ...(meta?.school?.name ? [meta.school.name] : []),
                    ...(meta?.branches?.map((b) => b.name) || []),
                  ])
                )}
                placeholder={meta?.school?.name || "Enter Campus Name"}
                bold={false}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                Academic Session
              </label>
              <StyledCombobox
                value={form.session}
                onChange={(val) => handleChange("session", val)}
                options={meta?.academicSessions?.map((s) => s.name) || []}
                placeholder="e.g. 2026-2027"
                bold={false}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                Admission No. (Optional Auto-Generate)
              </label>
              <input
                type="text"
                value={form.admissionNo}
                placeholder={meta?.nextSuggestedAdmissionNo || "Auto (e.g. ADM-2026-0001)"}
                onChange={(e) => handleChange("admissionNo", e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                Admission Date
              </label>
              <input
                type="date"
                value={form.regDate}
                onChange={(e) => handleChange("regDate", e.target.value)}
                className="w-full h-8 px-2.5 rounded-md border border-slate-300 text-slate-900 font-medium focus:outline-hidden focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                Intake Mode
              </label>
              <div className="relative">
                <select
                  value={form.registrationType}
                  onChange={(e) => handleChange("registrationType", e.target.value)}
                  className="w-full h-8 pl-2 pr-7 rounded-md border border-slate-300 bg-white text-slate-800 font-medium appearance-none focus:outline-hidden focus:border-blue-500"
                >
                  {INTAKE_MODES.map((mode) => (
                    <option key={mode} value={mode}>
                      {mode}
                    </option>
                  ))}
                  {form.registrationType &&
                    !INTAKE_MODES.includes(form.registrationType) && (
                      <option value={form.registrationType}>
                        {form.registrationType}
                      </option>
                    )}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            {/* Live Admissions CRM Enquiry Search */}
            <div className="lg:col-span-2 relative">
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                Link Existing CRM Enquiry (Optional Auto-Fill)
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="Search enquiry number, student name, or mobile..."
                  value={enquiryLookup}
                  onFocus={() => setShowEnquiryDropdown(true)}
                  onChange={(e) => {
                    setEnquiryLookup(e.target.value);
                    setShowEnquiryDropdown(true);
                    if (!e.target.value.trim()) {
                      setLinkedEnquiryId(null);
                      setLinkedEnquiryNumber(null);
                    }
                  }}
                  className="w-full h-8 pl-2.5 pr-14 rounded-md border border-slate-300 text-slate-800 text-xs focus:outline-hidden focus:border-blue-500"
                />
                {linkedEnquiryNumber ? (
                  <button
                    type="button"
                    onClick={() => {
                      setLinkedEnquiryId(null);
                      setLinkedEnquiryNumber(null);
                      setEnquiryLookup("");
                    }}
                    title="Unlink Enquiry"
                    className="absolute right-2 top-2 text-rose-500 hover:text-rose-700 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  <Search className="h-4 w-4 text-slate-400 absolute right-2.5 top-2 pointer-events-none" />
                )}
              </div>

              {showEnquiryDropdown && filteredEnquiries.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 max-h-56 overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl z-30 py-1">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase text-slate-400 flex items-center justify-between border-b border-slate-100">
                    <span>Open Admissions Enquiries ({filteredEnquiries.length})</span>
                    <button
                      type="button"
                      onClick={() => setShowEnquiryDropdown(false)}
                      className="text-slate-400 hover:text-slate-600"
                    >
                      Close
                    </button>
                  </div>
                  {filteredEnquiries.map((enq) => (
                    <button
                      key={enq.id}
                      type="button"
                      onClick={() => applyEnquiryToForm(enq)}
                      className="w-full text-left px-3 py-2 hover:bg-blue-50/70 flex items-center justify-between border-b border-slate-50 last:border-none cursor-pointer"
                    >
                      <div>
                        <p className="font-bold text-slate-800 text-xs">
                          {enq.studentName}{" "}
                          <span className="font-mono text-[10.5px] text-blue-600">
                            ({enq.enquiryNumber})
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Parent: {enq.parentName} &bull; {enq.mobileNumber} &bull; {enq.interestedClass}
                        </p>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-teal-700">
                        Use Lead
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                Enquiry Source
              </label>
              <div className="relative">
                <select
                  value={form.enquiryType}
                  onChange={(e) => handleChange("enquiryType", e.target.value)}
                  className="w-full h-8 pl-2 pr-7 rounded-md border border-slate-300 bg-white text-slate-800 font-medium appearance-none focus:outline-hidden focus:border-blue-500"
                >
                  {ENQUIRY_SOURCES.map((source) => (
                    <option key={source} value={source}>
                      {source}
                    </option>
                  ))}
                  {form.enquiryType &&
                    !ENQUIRY_SOURCES.includes(form.enquiryType) && (
                      <option value={form.enquiryType}>
                        {form.enquiryType}
                      </option>
                    )}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              </div>
            </div>
          </div>

          {/* Right: Real Student R2 Photo Upload */}
          <div className="shrink-0 flex items-center gap-3 pt-1 border-t xl:border-t-0 xl:border-l border-slate-200 xl:pl-4">
            <div className="text-center">
              <span className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                Student Photo <span className="text-rose-500">*</span>
              </span>
              <div className="h-24 w-20 rounded-lg border border-slate-300 bg-slate-50 flex flex-col items-center justify-center relative overflow-hidden shadow-2xs">
                {uploadingPhoto ? (
                  <Loader2 className="h-6 w-6 text-blue-600 animate-spin" />
                ) : studentPhotoPreview ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={studentPhotoPreview}
                    alt="Student preview"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-10 w-10 text-slate-300" />
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={uploadingPhoto}
                onClick={() => photoInputRef.current?.click()}
                title="Upload Student Photo to Cloud Storage"
                aria-label="Upload Student Photo"
                className="uiverse-pill-btn uiverse-pill-sm bg-[#0288D1] hover:bg-[#0277BD] text-white shadow-2xs"
              >
                <span className="uiverse-pill-icon"><Camera className="h-3.5 w-3.5" /></span>
                <span className="uiverse-pill-label">{studentPhotoUrl ? "Replace" : "Upload"}</span>
              </button>
              {studentPhotoUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setStudentPhotoUrl("");
                    setStudentPhotoPreview("");
                  }}
                  title="Remove Photo"
                  aria-label="Remove Photo"
                  className="uiverse-pill-btn uiverse-pill-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200"
                >
                  <span className="uiverse-pill-icon"><Trash2 className="h-3.5 w-3.5" /></span>
                  <span className="uiverse-pill-label">Remove</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 3. SUB-TAB NAVIGATION BAR */}
      <div className="flex items-center gap-1 border-b border-slate-200 bg-white px-3 pt-2 rounded-t-xl">
        <button
          type="button"
          onClick={() => setActiveTab("main")}
          className={`px-4 py-1.5 text-xs font-bold rounded-t-lg transition-all cursor-pointer flex items-center gap-1.5 border-t border-x ${
            activeTab === "main"
              ? "bg-[#0288D1] text-white border-[#0288D1] shadow-xs"
              : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/80"
          }`}
        >
          <User className="h-3.5 w-3.5" />
          <span>Main Info</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("parent")}
          className={`px-4 py-1.5 text-xs font-bold rounded-t-lg transition-all cursor-pointer flex items-center gap-1.5 border-t border-x ${
            activeTab === "parent"
              ? "bg-[#0288D1] text-white border-[#0288D1] shadow-xs"
              : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/80"
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Parent&apos;s Info</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("other")}
          className={`px-4 py-1.5 text-xs font-bold rounded-t-lg transition-all cursor-pointer flex items-center gap-1.5 border-t border-x ${
            activeTab === "other"
              ? "bg-[#0288D1] text-white border-[#0288D1] shadow-xs"
              : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200/80"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>Other Info &amp; Documents</span>
        </button>
      </div>

      {/* 4. MAIN FORM CONTAINER */}
      <div className="bg-white rounded-b-xl border border-t-0 border-slate-200 p-4 space-y-5 shadow-xs">
        {/* TAB 1: MAIN INFO */}
        {activeTab === "main" && (
          <div className="space-y-5">
            {/* PERSONAL DETAILS & GOVERNMENT MANDATES */}
            <div className="border border-slate-200 rounded-lg p-3 relative">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800 flex items-center gap-1">
                <User className="h-3 w-3 text-[#0288D1]" /> Personal Details &amp; Government Mandates
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-2.5 text-xs pt-1">
                <div className="space-y-2">
                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">
                      Name <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Student full name"
                      value={form.name}
                      onChange={(e) => handleChange("name", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">
                      F&apos;Name <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="text"
                      placeholder="Father's / Guardian full name"
                      value={form.fName}
                      onChange={(e) => handleChange("fName", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">
                      M&apos;Name
                    </label>
                    <input
                      type="text"
                      placeholder="Mother's full name"
                      value={form.mName}
                      onChange={(e) => handleChange("mName", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">Category</label>
                    <StyledCombobox
                      value={form.category}
                      onChange={(val) => handleChange("category", val)}
                      options={["General", "OBC", "SC", "ST", "EWS"]}
                      placeholder="General / OBC / SC / ST / EWS"
                      bold={false}
                      className="flex-1"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">Family ID</label>
                    <input
                      type="text"
                      placeholder="PPP / Ration / Family ID"
                      value={form.familyId}
                      onChange={(e) => handleChange("familyId", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">Birth Place</label>
                    <input
                      type="text"
                      placeholder="City / District"
                      value={form.birthPlace}
                      onChange={(e) => handleChange("birthPlace", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center">
                    <label className="w-24 shrink-0 text-slate-700 font-medium">Gender</label>
                    <div className="flex items-center gap-3 text-slate-800">
                      {(["Male", "Female", "Other"] as const).map((g) => (
                        <label key={g} className="flex items-center gap-1 cursor-pointer">
                          <input
                            type="radio"
                            name="gender"
                            value={g}
                            checked={form.gender === g}
                            onChange={() => handleChange("gender", g)}
                            className="text-blue-600 focus:ring-0"
                          />
                          <span>{g}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <label className="w-24 shrink-0 text-slate-700 font-medium">
                      DOB <span className="text-rose-500">*</span>
                    </label>
                    <div className="flex-1 flex items-center gap-1.5">
                      <input
                        type="date"
                        value={form.dob}
                        onChange={(e) => handleChange("dob", e.target.value)}
                        className="w-36 h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                      />
                      <span className="text-[10.5px] font-bold text-[#00897B] bg-teal-50 px-2 py-0.5 rounded-sm border border-teal-200 whitespace-nowrap">
                        {calculatedAge}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center">
                    <label className="w-24 shrink-0 text-slate-700 font-medium">Blood Group</label>
                    <StyledCombobox
                      value={form.bloodGroup}
                      onChange={(val) => handleChange("bloodGroup", val)}
                      options={["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"]}
                      placeholder="e.g. O+"
                      bold={false}
                      className="flex-1"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-24 shrink-0 text-slate-700 font-medium">Religion</label>
                    <StyledCombobox
                      value={form.religion}
                      onChange={(val) => handleChange("religion", val)}
                      options={["Hindu", "Muslim", "Sikh", "Christian", "Jain", "Buddhist", "Parsi", "Other"]}
                      placeholder="Select or type religion"
                      bold={false}
                      className="flex-1"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-24 shrink-0 text-slate-700 font-medium">Caste</label>
                    <StyledCombobox
                      value={form.caste}
                      onChange={(val) => handleChange("caste", val)}
                      options={["General", "OBC", "SC", "ST", "EWS", "BC-A", "BC-B", "Other"]}
                      placeholder="Select or type caste"
                      bold={false}
                      className="flex-1"
                    />
                  </div>

                  <div className="flex items-center">
                    <label
                      className="w-24 shrink-0 text-slate-700 font-medium"
                      title="Children With Special Needs (Divyang)"
                    >
                      CWSN
                    </label>
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="checkbox"
                        checked={form.isCwsn}
                        onChange={(e) => handleChange("isCwsn", e.target.checked)}
                        className="cursor-pointer rounded-xs text-blue-600 focus:ring-0"
                      />
                      {!form.isCwsn && (
                        <span className="text-[10.5px] text-slate-400">
                          Special Needs / Divyang
                        </span>
                      )}
                      {form.isCwsn && (
                        <input
                          type="text"
                          placeholder="Specify support needed"
                          value={form.cwsnDisabilityType}
                          onChange={(e) => handleChange("cwsnDisabilityType", e.target.value)}
                          className="flex-1 h-7 px-2 rounded-sm border border-slate-300 text-slate-800 text-[11px]"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">
                      Guardian Mob. <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <input
                      type="tel"
                      placeholder="Primary mobile number"
                      value={form.guardianMob}
                      onChange={(e) => handleChange("guardianMob", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-900 font-semibold focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">Aadhaar No.</label>
                    <input
                      type="text"
                      placeholder="Optional Aadhaar"
                      value={form.aadhaarNo}
                      onChange={(e) => handleChange("aadhaarNo", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">APAAR ID</label>
                    <input
                      type="text"
                      placeholder="12-digit One Nation ID"
                      value={form.apaarId}
                      onChange={(e) => handleChange("apaarId", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 font-mono text-[11px] focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">PEN Number</label>
                    <input
                      type="text"
                      placeholder="Permanent Education No."
                      value={form.penNo}
                      onChange={(e) => handleChange("penNo", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 font-mono text-[11px] focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">SRN Number</label>
                    <input
                      type="text"
                      placeholder="State Registration No."
                      value={form.srnNo}
                      onChange={(e) => handleChange("srnNo", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div className="flex items-center">
                    <label className="w-28 shrink-0 text-slate-700 font-medium">Email</label>
                    <input
                      type="email"
                      placeholder="Parent / Guardian email"
                      value={form.email}
                      onChange={(e) => handleChange("email", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 focus:outline-hidden focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* SIBLING LINKING */}
            <div className="border border-slate-200 rounded-lg p-3 relative bg-slate-50/40">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-blue-600" />
                  Sibling Details (Brothers / Sisters Currently Enrolled in School)
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setIsAddSiblingModalOpen(true)}
                  leftIcon={<Plus className="h-3 w-3" />}
                  className="text-xs py-1 h-7"
                >
                  Link Sibling
                </Button>
              </div>

              {siblings.length === 0 ? (
                <div className="text-[11px] text-slate-500 bg-white p-2.5 rounded-md border border-dashed border-slate-300">
                  No siblings linked. Click &quot;Link Sibling&quot; to attach an existing enrolled student.
                </div>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {siblings.map((sib) => (
                    <div
                      key={sib.id}
                      className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-lg border border-blue-200 shadow-2xs text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {sib.name} <span className="text-slate-400">({sib.admissionNo})</span>
                        </p>
                        <p className="text-[10.5px] text-slate-500">
                          Class: {sib.classSection}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSiblings((p) => p.filter((x) => x.id !== sib.id))}
                        className="text-slate-400 hover:text-rose-500 p-0.5 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ACADEMIC DETAILS / HOUSE ALLOTMENT / TRANSPORT (CUSTOM FREE-FORM INPUTS) */}
            <div className="border border-slate-200 rounded-lg p-3 relative">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800 flex items-center gap-1">
                <School className="h-3 w-3 text-[#0288D1]" /> Academic Details / House Allotment / Transport (Custom School Fields)
              </span>

              <div className="space-y-3 pt-1">
                {/* Row 1: Class, Section, Stream, Roll No, Board */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                      Class / Course <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <StyledCombobox
                      value={form.classCourse}
                      onChange={(val) => handleChange("classCourse", val)}
                      options={meta?.suggestions?.classes || []}
                      placeholder="e.g. Grade 4, Nursery, Class 10"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                      Section <span className="text-rose-500 font-bold">*</span>
                    </label>
                    <StyledCombobox
                      value={form.section}
                      onChange={(val) => handleChange("section", val)}
                      options={meta?.suggestions?.sections || []}
                      placeholder="e.g. A, Lotus, Alpha"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                      Stream (Optional)
                    </label>
                    <StyledCombobox
                      value={form.stream}
                      onChange={(val) => handleChange("stream", val)}
                      options={["General", "Science - PCM", "Science - PCB", "Commerce", "Humanities"]}
                      placeholder="e.g. Science, Commerce"
                      bold={false}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                      Class Roll No.
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 04"
                      value={form.rollNo}
                      onChange={(e) => handleChange("rollNo", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-900 font-bold focus:outline-hidden focus:border-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                      Affiliation Board
                    </label>
                    <StyledCombobox
                      value={form.board}
                      onChange={(val) => handleChange("board", val)}
                      options={["CBSE", "ICSE", "State Board", "IB / Cambridge"]}
                      placeholder="e.g. CBSE, ICSE, State Board"
                    />
                  </div>
                </div>

                {/* Row 2: Custom House Allotment, Optional Subject & Languages */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs bg-slate-50/70 p-2.5 rounded-lg border border-slate-200">
                  <div>
                    <label className="text-[11px] font-bold text-slate-800 flex items-center gap-1 mb-0.5">
                      <Award className="h-3 w-3 text-amber-600" /> House Name &amp; Role
                    </label>
                    <div className="flex items-center gap-1.5">
                      <StyledCombobox
                        value={form.house}
                        onChange={(val) => handleChange("house", val)}
                        options={meta?.suggestions?.houses || []}
                        placeholder="Type house name"
                        className="flex-1"
                      />
                      <StyledCombobox
                        value={form.houseRole}
                        onChange={(val) => handleChange("houseRole", val)}
                        options={["Member", "Captain", "Vice Captain", "Prefect"]}
                        placeholder="Role"
                        className="w-28"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                      Optional / 6th Subject
                    </label>
                    <StyledCombobox
                      value={form.optionalSubject}
                      onChange={(val) => handleChange("optionalSubject", val)}
                      options={[
                        "Computer Science",
                        "Information Technology",
                        "Physical Education",
                        "Music",
                        "Fine Arts",
                        "Home Science",
                        "Sanskrit",
                        "Economics",
                        "Psychology",
                      ]}
                      placeholder="e.g. Computer Science, Music"
                      bold={false}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                      2nd / 3rd Language
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <StyledCombobox
                        value={form.secondLanguage}
                        onChange={(val) => handleChange("secondLanguage", val)}
                        options={["Hindi", "English", "Sanskrit", "Punjabi", "Urdu", "French"]}
                        placeholder="2nd Lang"
                        bold={false}
                      />
                      <StyledCombobox
                        value={form.thirdLanguage}
                        onChange={(val) => handleChange("thirdLanguage", val)}
                        options={["Sanskrit", "Hindi", "Punjabi", "Urdu", "French", "German"]}
                        placeholder="3rd Lang"
                        bold={false}
                      />
                    </div>
                  </div>

                  <div className="flex flex-col justify-end">
                    <div className="flex flex-wrap gap-2.5 text-[11px] h-7.5 items-center">
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.isProvisional}
                          onChange={(e) => handleChange("isProvisional", e.target.checked)}
                          className="rounded-xs text-blue-600 focus:ring-0"
                        />
                        <span>Provisional</span>
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.isMigration}
                          onChange={(e) => handleChange("isMigration", e.target.checked)}
                          className="rounded-xs text-blue-600 focus:ring-0"
                        />
                        <span>Migration</span>
                      </label>
                      <label className="flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.isLateralEntry}
                          onChange={(e) => handleChange("isLateralEntry", e.target.checked)}
                          className="rounded-xs text-blue-600 focus:ring-0"
                        />
                        <span>Lateral</span>
                      </label>
                    </div>
                  </div>
                </div>

                {/* Row 3: Custom Transport */}
                <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50/50 space-y-2.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.isTransportRequired}
                        onChange={(e) => handleChange("isTransportRequired", e.target.checked)}
                        className="rounded-xs text-blue-600 focus:ring-0"
                      />
                      <Bus className="h-3.5 w-3.5 text-teal-600" />
                      <span>Transport Required</span>
                    </label>
                    {form.isTransportRequired && (
                      <span className="text-[11px] font-semibold text-teal-700">
                        {selectedTransportMonthCount} Month(s) Selected
                      </span>
                    )}
                  </div>

                  {form.isTransportRequired && (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                            Area / Zone
                          </label>
                          <StyledCombobox
                            value={form.transportArea}
                            onChange={(val) => handleChange("transportArea", val)}
                            options={meta?.suggestions?.transportAreas || []}
                            placeholder="Type area / sector"
                            bold={false}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                            Route Name / No.
                          </label>
                          <StyledCombobox
                            value={form.transportRoute}
                            onChange={(val) => handleChange("transportRoute", val)}
                            options={meta?.suggestions?.transportRoutes || []}
                            placeholder="Type route"
                            bold={false}
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                            Vehicle / Bus No.
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Bus 01"
                            value={form.busNo}
                            onChange={(e) => handleChange("busNo", e.target.value)}
                            className="w-full h-7.5 px-2 rounded-sm border border-slate-300 bg-white text-slate-800"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                            Pickup / Drop Stop
                          </label>
                          <input
                            type="text"
                            placeholder="Type stop name"
                            value={form.busStop}
                            onChange={(e) => handleChange("busStop", e.target.value)}
                            className="w-full h-7.5 px-2 rounded-sm border border-slate-300 bg-white text-slate-800"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-medium text-slate-700 mb-0.5">
                            Monthly Fee (INR)
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. 1500"
                            value={form.chargePerMonth}
                            onChange={(e) => handleChange("chargePerMonth", e.target.value)}
                            className="w-full h-7.5 px-2 rounded-sm border border-slate-300 bg-white font-semibold text-teal-800"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {ACADEMIC_MONTHS.map((m) => (
                            <label key={m.key} className="flex items-center gap-1 text-[11px] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={!!form.transportMonths[m.key]}
                                onChange={() => handleToggleTransportMonth(m.key)}
                                className="rounded-xs text-blue-600 focus:ring-0"
                              />
                              <span>{m.label}</span>
                            </label>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSelectAllMonths(true)}
                            className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                          >
                            All 12
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSelectAllMonths(false)}
                            className="text-[10px] font-bold text-slate-500 hover:underline cursor-pointer"
                          >
                            Clear
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* PARENT / STUDENT PORTAL LOGIN CREDENTIALS */}
            <div className="border border-sky-200 bg-sky-50/40 rounded-lg p-3 relative">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-sky-800 flex items-center gap-1">
                <KeyRound className="h-3 w-3 text-[#0284c7]" /> Parent &amp; Student Portal Login Credentials
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1 items-center">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Parent Login ID (Email)
                  </label>
                  <input
                    type="email"
                    placeholder="parent@gmail.com (auto-syncs with Guardian Email)"
                    value={parentPortalEmail || form.email}
                    onChange={(e) => setParentPortalEmail(e.target.value)}
                    className="w-full h-8 px-2.5 rounded-sm border border-slate-300 bg-white text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Portal Password
                  </label>
                  <div className="flex items-center gap-1">
                    <div className="relative flex-1">
                      <input
                        type={showParentPass ? "text" : "password"}
                        placeholder="Leave blank to auto-generate (Parent@XXXX)"
                        value={parentPassword}
                        onChange={(e) => setParentPassword(e.target.value)}
                        className="w-full h-8 px-2.5 pr-7 rounded-sm border border-slate-300 bg-white text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => setShowParentPass(!showParentPass)}
                        className="absolute right-2 top-2 text-slate-400"
                      >
                        {showParentPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const rand = `Parent@${Math.floor(1000 + Math.random() * 9000)}`;
                        setParentPassword(rand);
                        setShowParentPass(true);
                      }}
                      title="Generate Random Password"
                      aria-label="Generate Random Password"
                      className="uiverse-pill-btn uiverse-pill-sm border border-slate-300 bg-white hover:bg-slate-50 text-slate-700"
                    >
                      <span className="uiverse-pill-icon"><RefreshCw className="h-3.5 w-3.5" /></span>
                      <span className="uiverse-pill-label">Generate</span>
                    </button>
                  </div>
                </div>
                <div className="pt-4">
                  <label className="inline-flex items-center gap-2 text-[11px] font-semibold text-emerald-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendWelcomeEmail}
                      onChange={(e) => setSendWelcomeEmail(e.target.checked)}
                    />
                    <Mail className="h-3.5 w-3.5" />
                    Send Login ID, Password &amp; Parent Guide Email
                  </label>
                </div>
              </div>
            </div>

            {/* PRESENT & PERMANENT ADDRESS */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-lg p-3 relative">
                <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#0288D1]" /> Present Address <span className="text-rose-500">*</span>
                </span>
                <div className="space-y-2 text-xs pt-1">
                  <input
                    type="text"
                    placeholder="House No, Street, Locality"
                    value={form.presentAddress}
                    onChange={(e) => handleChange("presentAddress", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="City"
                      value={form.presentCity}
                      onChange={(e) => handleChange("presentCity", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800"
                    />
                    <input
                      type="text"
                      placeholder="State"
                      value={form.presentState}
                      onChange={(e) => handleChange("presentState", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Pin Code"
                      value={form.presentPinCode}
                      onChange={(e) => handleChange("presentPinCode", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800"
                    />
                    <input
                      type="text"
                      placeholder="Alternate Phone"
                      value={form.presentPhoneNo}
                      onChange={(e) => handleChange("presentPhoneNo", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg p-3 relative">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-teal-600" /> Permanent Address
                  </span>
                  <label className="flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.sameAsPresentAddress}
                      onChange={(e) => handleChange("sameAsPresentAddress", e.target.checked)}
                      className="rounded-xs text-blue-600 focus:ring-0"
                    />
                    <span>Same as Present</span>
                  </label>
                </div>
                <div className="space-y-2 text-xs">
                  <input
                    type="text"
                    placeholder="Permanent Address"
                    disabled={form.sameAsPresentAddress}
                    value={form.permanentAddress}
                    onChange={(e) => handleChange("permanentAddress", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 disabled:bg-slate-50"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="City"
                      disabled={form.sameAsPresentAddress}
                      value={form.permanentCity}
                      onChange={(e) => handleChange("permanentCity", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 disabled:bg-slate-50"
                    />
                    <input
                      type="text"
                      placeholder="State"
                      disabled={form.sameAsPresentAddress}
                      value={form.permanentState}
                      onChange={(e) => handleChange("permanentState", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 disabled:bg-slate-50"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      placeholder="Pin Code"
                      disabled={form.sameAsPresentAddress}
                      value={form.permanentPinCode}
                      onChange={(e) => handleChange("permanentPinCode", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 disabled:bg-slate-50"
                    />
                    <input
                      type="text"
                      placeholder="Alternate Phone"
                      disabled={form.sameAsPresentAddress}
                      value={form.permanentPhoneNo}
                      onChange={(e) => handleChange("permanentPhoneNo", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300 text-slate-800 disabled:bg-slate-50"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: PARENT'S INFO */}
        {activeTab === "parent" && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-lg p-3 relative">
                <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800">
                  Father Details
                </span>
                <div className="space-y-2 text-xs pt-1">
                  <input
                    type="text"
                    placeholder="Qualification"
                    value={form.fatherQualification}
                    onChange={(e) => handleChange("fatherQualification", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Occupation"
                    value={form.fatherOccupation}
                    onChange={(e) => handleChange("fatherOccupation", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Organization"
                    value={form.fatherOrg}
                    onChange={(e) => handleChange("fatherOrg", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Annual Income"
                    value={form.fatherIncome}
                    onChange={(e) => handleChange("fatherIncome", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Office Address"
                    value={form.fatherOfficeAddress}
                    onChange={(e) => handleChange("fatherOfficeAddress", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                </div>
              </div>

              <div className="border border-slate-200 rounded-lg p-3 relative">
                <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800">
                  Mother Details
                </span>
                <div className="space-y-2 text-xs pt-1">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="tel"
                      placeholder="Mother Mobile"
                      value={form.motherMobile}
                      onChange={(e) => handleChange("motherMobile", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                    />
                    <input
                      type="email"
                      placeholder="Mother Email"
                      value={form.motherEmail}
                      onChange={(e) => handleChange("motherEmail", e.target.value)}
                      className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Qualification"
                    value={form.motherQualification}
                    onChange={(e) => handleChange("motherQualification", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Occupation"
                    value={form.motherOccupation}
                    onChange={(e) => handleChange("motherOccupation", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Organization"
                    value={form.motherOrg}
                    onChange={(e) => handleChange("motherOrg", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                  <input
                    type="text"
                    placeholder="Office Address"
                    value={form.motherOfficeAddress}
                    onChange={(e) => handleChange("motherOfficeAddress", e.target.value)}
                    className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                  />
                </div>
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-3 relative">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800">
                Emergency Contact / Local Guardian
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1">
                <input
                  type="text"
                  placeholder="Emergency Contact Person"
                  value={form.emergencyContactPerson}
                  onChange={(e) => handleChange("emergencyContactPerson", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <input
                  type="tel"
                  placeholder="Emergency Contact Number"
                  value={form.emergencyContactPhone}
                  onChange={(e) => handleChange("emergencyContactPhone", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <StyledCombobox
                  value={form.guardianRelation}
                  onChange={(val) => handleChange("guardianRelation", val)}
                  options={["Father", "Mother", "Local Guardian", "Grandparent"]}
                  placeholder="Relationship (Father, Mother, Uncle...)"
                  bold={false}
                />
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: OTHER INFO & CLOUDFLARE R2 DOCUMENTS */}
        {activeTab === "other" && (
          <div className="space-y-4">
            <div className="border border-slate-200 rounded-lg p-3 relative">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800 flex items-center gap-1">
                <School className="h-3 w-3 text-amber-600" /> Previous Academic History &amp; TC
              </span>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1">
                <input
                  type="text"
                  placeholder="Previous School Name"
                  value={form.previousSchool}
                  onChange={(e) => handleChange("previousSchool", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <input
                  type="text"
                  placeholder="Previous Board (CBSE, ICSE, State...)"
                  value={form.previousBoard}
                  onChange={(e) => handleChange("previousBoard", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <input
                  type="text"
                  placeholder="Last Class Attended"
                  value={form.previousClass}
                  onChange={(e) => handleChange("previousClass", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <input
                  type="text"
                  placeholder="Marks / Percentage"
                  value={form.previousMarksPercentage}
                  onChange={(e) => handleChange("previousMarksPercentage", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <input
                  type="text"
                  placeholder="TC Number"
                  value={form.previousTcNo}
                  onChange={(e) => handleChange("previousTcNo", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <input
                  type="date"
                  value={form.previousTcDate}
                  onChange={(e) => handleChange("previousTcDate", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-3 relative">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800 flex items-center gap-1">
                <HeartPulse className="h-3 w-3 text-rose-600" /> Health &amp; Medical Details
              </span>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs pt-1">
                <input
                  type="text"
                  placeholder="Known Allergies"
                  value={form.allergies}
                  onChange={(e) => handleChange("allergies", e.target.value)}
                  className="w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
                <input
                  type="text"
                  placeholder="Identification Mark (Mole / Scar)"
                  value={form.identificationMark}
                  onChange={(e) => handleChange("identificationMark", e.target.value)}
                  className="md:col-span-2 w-full h-7.5 px-2 rounded-sm border border-slate-300"
                />
              </div>
            </div>

            <div className="border border-slate-200 rounded-lg p-3 relative">
              <span className="absolute -top-2.5 left-3 bg-white px-1.5 text-[11px] font-bold text-slate-800 flex items-center gap-1">
                <UploadCloud className="h-3 w-3 text-blue-600" /> Documents Upload (Cloud Storage)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                {DOC_UPLOAD_SLOTS.map((slot) => {
                  const uploaded = uploadedDocs[slot.type];
                  const isUploading = uploadingDocType === slot.type;
                  return (
                    <div
                      key={slot.type}
                      className="rounded-lg border border-slate-200 p-2.5 bg-slate-50/60 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{slot.label}</p>
                        {uploaded?.previewUrl ? (
                          <a
                            href={uploaded.previewUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] text-emerald-700 font-semibold inline-flex items-center gap-1 hover:underline"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span className="truncate max-w-[140px]">{uploaded.fileName}</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        ) : (
                          <p className="text-[11px] text-slate-400">PDF or image</p>
                        )}
                      </div>

                      <label className="shrink-0 cursor-pointer rounded-md bg-white border border-slate-300 hover:border-blue-400 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                        {isUploading ? "Uploading..." : uploaded ? "Replace" : "Choose File"}
                        <input
                          type="file"
                          accept="image/*,.pdf"
                          className="hidden"
                          disabled={isUploading}
                          onChange={(e) =>
                            void handleDocFileUpload(slot.type, slot.label, e.target.files?.[0])
                          }
                        />
                      </label>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 5. BOTTOM COMMAND BAR */}
      <div className="bg-white rounded-xl border border-slate-200/90 p-3 shadow-md flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReset}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            className="text-xs font-semibold"
          >
            Reset Form
          </Button>
          <Link href="/academics/students">
            <Button type="button" variant="outline" size="sm" className="text-xs font-semibold">
              View Student Master
            </Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={submitting}
            onClick={() => void handleSave("print")}
            leftIcon={<Printer className="h-3.5 w-3.5 text-slate-700" />}
            className="text-xs font-bold"
          >
            Save &amp; Print
          </Button>

          <Button
            type="button"
            variant="primary"
            size="sm"
            disabled={submitting}
            onClick={() => void handleSave("save")}
            leftIcon={
              submitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )
            }
            className="text-xs font-bold bg-[#00897B] hover:bg-[#00796B] text-white border-none"
          >
            {submitting ? "Admitting Student..." : "Admit & Enroll Student"}
          </Button>
        </div>
      </div>

      {/* LINK SIBLING MODAL (REAL DB LOOKUP) */}
      <Modal
        isOpen={isAddSiblingModalOpen}
        onClose={() => setIsAddSiblingModalOpen(false)}
        title="Link Enrolled Sibling from Student Master"
        size="md"
      >
        <div className="space-y-3 py-2 text-xs">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search student name, admission no., or parent..."
              value={siblingSearchQuery}
              onChange={(e) => setSiblingSearchQuery(e.target.value)}
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 focus:outline-hidden focus:border-blue-500"
            />
          </div>

          <div className="max-h-64 overflow-y-auto space-y-1.5 border border-slate-200 rounded-lg p-2">
            {loadingSiblings ? (
              <div className="py-6 text-center text-slate-400">Searching school students...</div>
            ) : siblingSearchResults.length === 0 ? (
              <div className="py-6 text-center text-slate-400">
                No matching enrolled students found in this school.
              </div>
            ) : (
              siblingSearchResults.map((stu) => (
                <button
                  key={stu.id}
                  type="button"
                  onClick={() => handleAddSibling(stu)}
                  className="w-full text-left flex items-center justify-between p-2 rounded-lg border border-slate-100 hover:bg-blue-50/70 transition-colors cursor-pointer"
                >
                  <div>
                    <p className="font-bold text-slate-800">{stu.name}</p>
                    <p className="text-[11px] text-slate-500">
                      Adm No: {stu.admissionNo} &bull; {stu.className}-{stu.sectionName} &bull; Father:{" "}
                      {stu.guardianName}
                    </p>
                  </div>
                  <span className="text-[10.5px] font-bold text-blue-600">+ Link</span>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* ADMISSION CONFIRMED MODAL */}
      <Modal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        title="Student Enrolled into Student Master"
        size="md"
      >
        <div className="py-3 text-xs space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0" />
            <div>
              <p className="font-bold text-sm">{form.name} Enrolled Successfully</p>
              <p className="text-emerald-700">
                Admission No: <strong className="font-mono">{generatedAdmissionNo}</strong> &bull;{" "}
                {createdClassSection}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex flex-col items-center gap-2">
              <QRCodeImage value={`SCHOOLIQ:${generatedAdmissionNo}`} size={108} />
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-600">
                <ScanLine className="h-3 w-3 text-teal-600" /> Active Gate QR Pass
              </span>
            </div>
            <div className="space-y-1.5 flex-1">
              <p className="font-bold text-slate-800 flex items-center gap-1.5">
                <IdCard className="h-4 w-4 text-blue-600" /> Smart Student Card Ready
              </p>
              <p className="text-slate-600">
                Same student photo, guardian details, and house/transport configuration are now live across Student Master &amp; Admissions CRM.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                setShowSuccessModal(false);
                handleReset();
              }}
            >
              Admit Another Student
            </Button>
            <Link href={createdStudentId ? `/academics/students/${createdStudentId}` : "/academics/students"}>
              <Button type="button" variant="primary" size="sm">
                View Student Profile
              </Button>
            </Link>
          </div>
        </div>
      </Modal>
    </div>
  );
};
