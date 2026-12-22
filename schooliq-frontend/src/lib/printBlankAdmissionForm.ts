"use client";

export interface BlankFormSchoolInfo {
  name?: string;
  logoUrl?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  board?: string;
  affiliationNo?: string;
  udiseNumber?: string;
  session?: string;
  classes?: string[];
}

function esc(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderCheckboxes(items: string[]): string {
  return items
    .map(
      (item) =>
        `<span class="cb-item"><span class="cb-box"></span><span>${esc(item)}</span></span>`
    )
    .join("");
}

export async function openPrintableBlankAdmissionForm(
  info: BlankFormSchoolInfo = {}
): Promise<void> {
  let merged = { ...info };
  try {
    const res = await fetch("/api/examinations/school-profile", { cache: "no-store" });
    const json = res.ok ? await res.json().catch(() => ({})) : {};
    const prof = json?.profile || json?.school || {};
    const parts = [prof.campusAddress, prof.city, prof.state, prof.postalCode].filter(Boolean);
    const deduped: string[] = [];
    for (const p of parts) {
      const clean = String(p).trim();
      if (!deduped.some((existing) => existing.toLowerCase().includes(clean.toLowerCase()))) {
        deduped.push(clean);
      }
    }
    const fullAddr = deduped.join(", ");
    merged = {
      ...merged,
      name: merged.name || prof.name,
      logoUrl: merged.logoUrl || prof.logoUrl,
      address: fullAddr || merged.address || prof.address,
      phone: merged.phone || prof.contactPhone || prof.phone,
      email: merged.email || prof.contactEmail || prof.email,
      website: merged.website || prof.schoolWebsite || prof.website,
      board: merged.board || prof.affiliationBoard || prof.board,
      affiliationNo: merged.affiliationNo || prof.affiliationNo,
      udiseNumber: merged.udiseNumber || prof.udiseNumber,
    };
  } catch {
    // ignore fallback fetch error
  }

  const schoolName = esc(merged.name || "SchoolIQ Public School");
  const schoolAddress = esc(merged.address || "School Campus Address");
  const schoolPhone = esc(merged.phone || "—");
  const schoolEmail = esc(merged.email || "—");
  const schoolWebsite = merged.website ? ` &nbsp;|&nbsp; Web: ${esc(merged.website)}` : "";
  const schoolBoard = esc(merged.board || "CBSE");
  const affiliationNo = merged.affiliationNo ? esc(merged.affiliationNo) : "—";
  const udiseNo = merged.udiseNumber ? ` &nbsp;|&nbsp; UDISE Code: ${esc(merged.udiseNumber)}` : "";
  const session = esc(merged.session || "2026–2027");

  const logoHtml = merged.logoUrl
    ? `<img src="${esc(merged.logoUrl)}" alt="${schoolName}" class="logo-img" />`
    : `<div class="logo-placeholder">LOGO</div>`;

  const classList: string[] =
    merged.classes && merged.classes.length > 0
      ? merged.classes
      : [
          "Nursery",
          "LKG",
          "UKG",
          "1st",
          "2nd",
          "3rd",
          "4th",
          "5th",
          "6th",
          "7th",
          "8th",
          "9th",
          "10th",
          "11th",
          "12th",
        ];

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Sample Admission Form - ${schoolName}</title>
  <style>
    @page { size: A4; margin: 8mm 10mm; }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      font-family: "Segoe UI", Arial, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 0;
      font-size: 9.8px;
      line-height: 1.35;
    }
    .sheet {
      max-width: 800px;
      margin: 0 auto;
      border: 1.5px solid #0f172a;
      padding: 10px 13px;
    }
    .header {
      border-bottom: 2px solid #0f172a;
      padding-bottom: 8px;
      margin-bottom: 8px;
    }
    .header-top {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .logo-wrap {
      width: 78px;
      height: 78px;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 4px;
      background: #f8fafc;
    }
    .logo-img {
      max-width: 70px;
      max-height: 70px;
      object-fit: contain;
    }
    .logo-placeholder {
      width: 64px;
      height: 64px;
      border: 1px solid #94a3b8;
      border-radius: 6px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-weight: 700;
      color: #64748b;
    }
    .school-meta {
      flex: 1;
      text-align: left;
    }
    .school-name {
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      color: #0b1437;
      margin: 0 0 2px 0;
    }
    .school-sub {
      font-size: 9.5px;
      color: #334155;
      margin-top: 2px;
    }
    .form-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-top: 7px;
      background: linear-gradient(90deg, #0f172a 0%, #1e3a8a 100%);
      color: #ffffff;
      font-weight: 800;
      font-size: 10.5px;
      letter-spacing: 1px;
      padding: 4.5px 12px;
      border-radius: 4px;
      text-transform: uppercase;
    }
    .photo-box {
      width: 76px;
      height: 90px;
      border: 1.5px dashed #334155;
      display: flex;
      align-items: center;
      justify-content: center;
      text-align: center;
      font-size: 8px;
      font-weight: 600;
      color: #475569;
      flex-shrink: 0;
      padding: 4px;
      border-radius: 4px;
      background: #f8fafc;
    }
    .meta-strip {
      display: grid;
      grid-template-columns: 1fr 1.3fr 0.9fr;
      gap: 8px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      padding: 4px 8px;
      margin-bottom: 6px;
      font-size: 9.5px;
      font-weight: 600;
    }
    .sec-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      margin-bottom: 9px;
      overflow: hidden;
      background: #ffffff;
    }
    .sec-title {
      background: #f1f5f9;
      color: #0f172a;
      font-weight: 800;
      font-size: 9.8px;
      text-transform: uppercase;
      letter-spacing: 0.45px;
      padding: 4.5px 10px;
      border-left: 4px solid #1d4ed8;
      border-bottom: 1px solid #cbd5e1;
      margin: 0;
    }
    .sec-body {
      padding: 8px 10px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 7px 14px;
    }
    .grid-3 {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 7px 12px;
    }
    .field-row {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .cb-row {
      display: grid;
      grid-template-columns: 132px 1fr;
      align-items: center;
      gap: 8px;
      padding-bottom: 5px;
      border-bottom: 1px dashed #e2e8f0;
    }
    .cb-row:last-child {
      padding-bottom: 0;
      border-bottom: none;
    }
    .lbl {
      font-weight: 700;
      color: #1e293b;
      white-space: nowrap;
      font-size: 9.3px;
    }
    .line {
      flex: 1;
      border: 1px solid #cbd5e1;
      border-radius: 3px;
      background: #f8fafc;
      min-height: 19px;
      padding: 1px 6px;
    }
    .digit-boxes {
      display: inline-flex;
      align-items: center;
      gap: 2.5px;
    }
    .d-box {
      display: inline-block;
      width: 15px;
      height: 18px;
      border: 1px solid #64748b;
      border-radius: 2.5px;
      background: #f8fafc;
    }
    .d-sep {
      font-weight: 700;
      padding: 0 2px;
      color: #334155;
    }
    .cb-group {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 7px;
      align-items: center;
    }
    .cb-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      font-size: 9.2px;
      white-space: nowrap;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      padding: 2px 6px;
      border-radius: 3px;
    }
    .cb-box {
      display: inline-block;
      width: 9.5px;
      height: 9.5px;
      border: 1.2px solid #0f172a;
      border-radius: 1.5px;
      flex-shrink: 0;
      background: #ffffff;
    }
    .decl {
      margin-top: 7px;
      padding: 5px 8px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      font-size: 9px;
    }
    .sigs {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 20px;
      padding-top: 4px;
      font-size: 9.5px;
      font-weight: 700;
    }
    .sig-line {
      border-top: 1px solid #0f172a;
      padding-top: 3px;
      min-width: 175px;
      text-align: center;
    }
    .no-print-bar {
      max-width: 800px;
      margin: 8px auto;
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .btn {
      padding: 7px 14px;
      border-radius: 6px;
      border: 1px solid #cbd5e1;
      background: #1d4ed8;
      color: #fff;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    @media print {
      .no-print-bar { display: none; }
      body { padding: 0; }
      .sheet { border-width: 1px; }
    }
  </style>
</head>
<body>
  <div class="no-print-bar">
    <button class="btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  <div class="sheet">
    <!-- School Header -->
    <div class="header">
      <div class="header-top">
        <div class="logo-wrap">${logoHtml}</div>
        <div class="school-meta">
          <h1 class="school-name">${schoolName}</h1>
          <div class="school-sub">${schoolAddress}</div>
          <div class="school-sub">Ph: <strong>${schoolPhone}</strong> &nbsp;|&nbsp; Email: <strong>${schoolEmail}</strong>${schoolWebsite}</div>
          <div class="school-sub">Affiliated to: <strong>${schoolBoard}</strong> &nbsp;|&nbsp; Affiliation No.: <strong>${affiliationNo}</strong>${udiseNo}</div>
        </div>
        <div class="photo-box">Affix Recent Passport Size Photo of Student</div>
      </div>
      <div class="form-banner">
        <span>Admission Application Form</span>
        <span>Academic Session: ${session}</span>
      </div>
    </div>

    <div class="meta-strip">
      <span>Form No.: _________________</span>
      <span>Admission No. (Office Use): ___________________</span>
      <span>Date: ____ / ____ / 20____</span>
    </div>

    <!-- Section 1: Class & Admission Details -->
    <div class="sec-box">
      <div class="sec-title">1. Class &amp; Admission Preferences</div>
      <div class="sec-body">
        <div class="cb-row">
          <span class="lbl">Applying for Class:</span>
          <div class="cb-group">${renderCheckboxes(classList)}</div>
        </div>
        <div class="cb-row">
          <span class="lbl">Stream (XI–XII):</span>
          <div class="cb-group">${renderCheckboxes(["General", "Science (PCM)", "Science (PCB)", "Commerce", "Humanities"])}</div>
        </div>
        <div class="cb-row">
          <span class="lbl">Intake / Admission Type:</span>
          <div class="cb-group">${renderCheckboxes(["Direct Admission", "From Enquiry", "Transfer Admission", "Re-admission", "Provisional", "Migration", "Lateral Entry"])}</div>
        </div>
        <div class="cb-row">
          <span class="lbl">Affiliation Board:</span>
          <div class="cb-group">${renderCheckboxes(["CBSE", "ICSE", "State Board", "IB / Cambridge"])}</div>
        </div>
        <div class="cb-row">
          <span class="lbl">Optional / 6th Subject:</span>
          <div class="cb-group">${renderCheckboxes(["Computer Science", "IT", "Physical Education", "Music", "Fine Arts", "Home Science", "Sanskrit", "Other: ________"])}</div>
        </div>
        <div class="grid-2">
          <div class="field-row">
            <span class="lbl">2nd Language:</span>
            <div class="cb-group">${renderCheckboxes(["Hindi", "English", "Sanskrit", "Punjabi", "Urdu"])}</div>
          </div>
          <div class="field-row">
            <span class="lbl">3rd Language:</span>
            <div class="cb-group">${renderCheckboxes(["Sanskrit", "Hindi", "Punjabi", "Urdu", "French"])}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Section 2: Student Details -->
    <div class="sec-box">
      <div class="sec-title">2. Student Basic Information</div>
      <div class="sec-body">
        <div class="grid-3">
          <div class="field-row"><span class="lbl">First Name:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Middle Name:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Last Name:</span><span class="line"></span></div>
        </div>
        <div class="grid-2">
          <div class="field-row">
            <span class="lbl">Date of Birth:</span>
            <span class="digit-boxes">
              <span class="d-box"></span><span class="d-box"></span><span class="d-sep">/</span>
              <span class="d-box"></span><span class="d-box"></span><span class="d-sep">/</span>
              <span class="d-box"></span><span class="d-box"></span><span class="d-box"></span><span class="d-box"></span>
            </span>
          </div>
          <div class="field-row">
            <span class="lbl">Gender:</span>
            <div class="cb-group">${renderCheckboxes(["Male", "Female", "Other"])}</div>
          </div>
        </div>
        <div class="cb-row">
          <span class="lbl">Blood Group:</span>
          <div class="cb-group">${renderCheckboxes(["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"])}</div>
        </div>
        <div class="cb-row">
          <span class="lbl">Category:</span>
          <div class="cb-group">${renderCheckboxes(["General", "OBC", "SC", "ST", "EWS"])}</div>
        </div>
        <div class="cb-row">
          <span class="lbl">Caste:</span>
          <div class="cb-group">${renderCheckboxes(["General", "OBC", "SC", "ST", "EWS", "BC-A", "BC-B", "Other: ________"])}</div>
        </div>
        <div class="cb-row">
          <span class="lbl">Religion:</span>
          <div class="cb-group">${renderCheckboxes(["Hindu", "Muslim", "Sikh", "Christian", "Jain", "Buddhist", "Parsi", "Other"])}</div>
        </div>
        <div class="grid-2">
          <div class="field-row">
            <span class="lbl">CWSN (Special Needs):</span>
            <div class="cb-group">${renderCheckboxes(["No", "Yes: ____________"])}</div>
          </div>
          <div class="field-row"><span class="lbl">Birth Place:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Aadhaar No.:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Family ID (PPP/Ration):</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">PEN / APAAR / SRN No.:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Nationality / Mother Tongue:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Previous School Name:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Last Class Passed &amp; %:</span><span class="line"></span></div>
        </div>
      </div>
    </div>

    <!-- Section 3: Parent / Guardian Information -->
    <div class="sec-box">
      <div class="sec-title">3. Parent / Guardian Information</div>
      <div class="sec-body">
        <div class="grid-2">
          <div class="field-row"><span class="lbl">Father&apos;s Name:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Father&apos;s Mobile:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Father&apos;s Occupation:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Father&apos;s Email:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Mother&apos;s Name:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Mother&apos;s Mobile:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Mother&apos;s Occupation:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Mother&apos;s Email:</span><span class="line"></span></div>
        </div>
        <div class="grid-2">
          <div class="field-row">
            <span class="lbl">Primary Guardian:</span>
            <div class="cb-group">${renderCheckboxes(["Father", "Mother", "Local Guardian", "Grandparent"])}</div>
          </div>
          <div class="field-row"><span class="lbl">Emergency Contact:</span><span class="line"></span></div>
        </div>
        <div class="field-row"><span class="lbl">Present Residential Address:</span><span class="line"></span></div>
        <div class="grid-3">
          <div class="field-row"><span class="lbl">City / Village:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">State:</span><span class="line"></span></div>
          <div class="field-row"><span class="lbl">Pin Code:</span><span class="line"></span></div>
        </div>
        <div class="field-row">
          <span class="lbl">Permanent Address:</span>
          <div class="cb-group" style="margin-right:6px;">${renderCheckboxes(["Same as Present"])}</div>
          <span class="line"></span>
        </div>
      </div>
    </div>

    <!-- Section 4: Transport, Hostel & Documents -->
    <div class="sec-box">
      <div class="sec-title">4. Transport, Hostel &amp; Documents Checklist</div>
      <div class="sec-body">
        <div class="grid-2">
          <div class="field-row">
            <span class="lbl">School Transport Required:</span>
            <div class="cb-group">${renderCheckboxes(["Yes", "No"])}</div>
          </div>
          <div class="field-row"><span class="lbl">Area / Route / Pickup Stop:</span><span class="line"></span></div>
          <div class="field-row">
            <span class="lbl">Hostel Facility Required:</span>
            <div class="cb-group">${renderCheckboxes(["Yes", "No"])}</div>
          </div>
          <div class="field-row"><span class="lbl">Hostel / Room Preference:</span><span class="line"></span></div>
        </div>
        <div class="cb-row">
          <span class="lbl">Documents Attached:</span>
          <div class="cb-group">${renderCheckboxes([
            "Birth Certificate",
            "Student Aadhaar",
            "Parent Aadhaar",
            "Transfer Certificate (TC)",
            "Previous Marksheet",
            "Passport Photos (2)",
            "Caste Certificate",
            "Income / Domicile",
          ])}</div>
        </div>
      </div>
    </div>

    <!-- Declaration -->
    <div class="decl">
      <strong>Declaration:</strong> I hereby declare that the particulars furnished above are true and correct to the best of my knowledge and belief. I agree to abide by the rules and regulations of <strong>${schoolName}</strong>.
    </div>

    <div class="sigs">
      <div class="sig-line">Signature of Father / Mother / Guardian</div>
      <div class="sig-line">Admission In-Charge / Principal (with Seal)</div>
    </div>
  </div>
</body>
</html>`;

  const win = window.open("", "_blank", "width=920,height=1100");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 350);
}
