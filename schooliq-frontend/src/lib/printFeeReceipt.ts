"use client";

export interface FeeReceiptPrintData {
  receiptNo: string;
  date: string;
  mode: string;
  studentName: string;
  admissionNo?: string;
  className: string;
  rollNo?: string;
  mobile?: string;
  fatherName?: string;
  motherName?: string;
  months?: string;
  items?: Array<{ title: string; amount: number; discount?: number }>;
  totalApplied: number;
  discount: number;
  lateFine?: number;
  paidAmount: number;
  balance: number;
  collectedBy?: string;
  orientation?: "portrait" | "landscape";
}

function esc(s: string): string {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function numberToIndianWords(num: number): string {
  const n = Math.round(Math.max(0, num));
  if (n === 0) return "Zero Rupees Only";
  const ones = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "NineTeen",
  ];
  ones[19] = "Nineteen";
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  const twoDigits = (x: number): string => {
    if (x < 20) return ones[x];
    return `${tens[Math.floor(x / 10)]}${x % 10 ? " " + ones[x % 10] : ""}`;
  };

  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rem = n % 100;

  if (crore) parts.push(`${twoDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (hundred) parts.push(`${ones[hundred]} Hundred`);
  if (rem) parts.push(twoDigits(rem));

  return `${parts.join(" ")} Rupees Only`;
}

export async function openPrintableFeeReceipt(data: FeeReceiptPrintData): Promise<void> {
  let school = {
    name: "SchoolIQ Public School",
    logoUrl: "",
    address: "",
    phone: "",
    session: "2026-27",
  };

  try {
    const res = await fetch("/api/examinations/school-profile", { cache: "no-store" });
    const json = res.ok ? await res.json().catch(() => ({})) : {};
    const prof = json?.profile || json?.school || {};
    school = {
      name: prof.name || school.name,
      logoUrl: prof.logoUrl || "",
      address: [prof.campusAddress, prof.city, prof.state].filter(Boolean).join(", "),
      phone: prof.contactPhone || prof.phone || "",
      session: prof.academicSession || "2026-27",
    };
  } catch {
    // ignore
  }

  const lineItems =
    data.items && data.items.length > 0
      ? data.items
      : [{ title: "SCHOOL FEES", amount: data.totalApplied || data.paidAmount, discount: data.discount }];

  const rowsHtml = lineItems
    .map((it) => {
      const amt = Number(it.amount || 0);
      const disc = Number(it.discount || 0);
      const net = Math.max(0, amt - disc);
      return `
        <tr>
          <td>${esc(it.title)}</td>
          <td class="num">${amt.toFixed(2)}</td>
          <td class="num">${disc > 0 ? disc.toFixed(2) : "-"}</td>
          <td class="num bold">${net.toFixed(2)}</td>
        </tr>
      `;
    })
    .join("");

  const renderCopy = (copyLabel: string) => `
    <div class="copy-card">
      <div class="copy-top">
        <span class="copy-badge">${esc(copyLabel)}</span>
        <div class="year-txt">Academic Year <strong>${esc(school.session)}</strong></div>
        <div class="rcp-no">Receipt No.<br/><span>${esc(data.receiptNo)}</span></div>
      </div>

      <div class="school-head">
        ${
          school.logoUrl
            ? `<img src="${esc(school.logoUrl)}" alt="Logo" class="school-logo" />`
            : `<div class="school-logo-ph">LOGO</div>`
        }
        <div class="school-info">
          <div class="school-name">${esc(school.name)}</div>
          ${school.address ? `<div class="school-sub">${esc(school.address)}</div>` : ""}
          ${school.phone ? `<div class="school-sub">Ph: ${esc(school.phone)}</div>` : ""}
        </div>
      </div>

      <div class="bar-title">PAYMENT DETAILS</div>
      <div class="pay-grid">
        <div><span class="k">Receipt Date</span><span class="v">${esc(data.date)}</span></div>
        <div><span class="k">Payment Mode</span><span class="v">${esc(data.mode.toUpperCase())}</span></div>
        <div><span class="k">Amount Paid</span><span class="v bold">INR ${Number(data.paidAmount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
        <div><span class="k">Current Due</span><span class="v green">INR ${Number(data.balance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span></div>
      </div>

      <div class="split-title">
        <span>STUDENT DETAILS</span>
        <span>PARENTS DETAILS</span>
      </div>
      <div class="details-grid">
        <div>
          <p><b>Student Name:</b> ${esc(data.studentName)}</p>
          <p><b>Class:</b> ${esc(data.className)}</p>
          <p><b>Roll No.:</b> ${esc(data.rollNo || "-")}</p>
          <p><b>Mobile No.:</b> ${esc(data.mobile || "-")}</p>
          <p><b>Adm. No.:</b> ${esc(data.admissionNo || "-")}</p>
        </div>
        <div>
          <p><b>Father Name:</b> ${esc(data.fatherName || "-")}</p>
          <p><b>Mother Name:</b> ${esc(data.motherName || "-")}</p>
          <p><b>Months:</b> ${esc(data.months || "-")}</p>
        </div>
      </div>

      <div class="fee-section">
        <div class="inst-box">
          <div class="bar-title sm">INSTALLMENT DETAILS</div>
          <p class="inst-row"><span>Installment Date:</span> <b>${esc(data.date)}</b></p>
        </div>
        <table class="fee-table">
          <thead>
            <tr>
              <th>FEE TYPE</th>
              <th class="num">TOTAL (INR)</th>
              <th class="num">DISCOUNT</th>
              <th class="num">NET AMOUNT</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <th>TOTAL AMOUNT</th>
              <th class="num">${Number(data.totalApplied || data.paidAmount).toFixed(2)}</th>
              <th class="num">${Number(data.discount || 0) > 0 ? Number(data.discount).toFixed(2) : "-"}</th>
              <th class="num">${Number(data.paidAmount || 0).toFixed(2)}</th>
            </tr>
          </tfoot>
        </table>
      </div>

      <div class="words-box">
        Paid Amount (in Words): <strong>(${esc(numberToIndianWords(data.paidAmount))})</strong>
      </div>

      <div class="sum-label">FEE SUMMARY OVERVIEW</div>
      <div class="sum-cards">
        <div class="sum-c"><span>FEE APPLIED</span><b>INR ${Number(data.totalApplied || data.paidAmount).toFixed(2)}</b></div>
        <div class="sum-c"><span>TOTAL DISCOUNT</span><b>INR ${Number(data.discount || 0).toFixed(2)}</b></div>
        <div class="sum-c"><span>TOTAL PAID</span><b class="indigo">INR ${Number(data.paidAmount || 0).toFixed(2)}</b></div>
        <div class="sum-c"><span>TOTAL DUE</span><b class="rose">INR ${Number(data.balance || 0).toFixed(2)}</b></div>
      </div>

      <div class="footer-sigs">
        <div>
          <div class="sig-cap">Fee Collected By</div>
          <div class="sig-name">${esc(data.collectedBy || school.name)}</div>
        </div>
        <div class="right">
          <div class="sig-cap">Authorised Signatory</div>
          <div class="sig-name">${esc(school.name)}</div>
        </div>
      </div>

      <div class="footer-pill">This is a computer-generated receipt and does not require a signature.</div>
    </div>
  `;

  const isPortrait = data.orientation === "portrait";
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Fee Receipt - ${esc(data.receiptNo)}</title>
  <style>
    @page { size: A4 ${isPortrait ? "portrait" : "landscape"}; margin: 7mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { margin: 0; font-family: "Segoe UI", Arial, sans-serif; color: #0f172a; background: #fff; font-size: 9.5px; }
    .no-print { text-align: right; padding: 8px 12px; }
    .btn { background: #1d4ed8; color: #fff; border: none; padding: 7px 14px; border-radius: 6px; font-weight: 700; cursor: pointer; }
    .wrap { display: grid; grid-template-columns: ${isPortrait ? "1fr" : "1fr 1fr"}; gap: 14px; }
    .copy-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; position: relative; }
    .copy-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
    .copy-badge { background: #0f294a; color: #fff; font-size: 8.5px; font-weight: 800; padding: 2.5px 8px; border-radius: 3px; }
    .year-txt { font-size: 9px; text-align: center; color: #334155; }
    .rcp-no { text-align: right; font-size: 8.5px; color: #64748b; }
    .rcp-no span { font-size: 11px; font-weight: 800; color: #dc2626; font-family: monospace; }
    .school-head { display: flex; align-items: center; gap: 10px; border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 6px; padding: 6px 10px; margin-bottom: 7px; }
    .school-logo { width: 42px; height: 42px; object-fit: contain; flex-shrink: 0; }
    .school-logo-ph { width: 42px; height: 42px; border: 1px solid #cbd5e1; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-size: 8px; font-weight: 700; color: #64748b; }
    .school-name { font-size: 12.5px; font-weight: 800; color: #0b1437; text-transform: uppercase; }
    .school-sub { font-size: 8.5px; color: #475569; }
    .bar-title { background: #0f294a; color: #fff; font-weight: 800; font-size: 8.8px; text-align: center; padding: 3px 6px; border-radius: 3px; letter-spacing: 0.4px; margin-bottom: 5px; }
    .bar-title.sm { font-size: 8px; margin-bottom: 4px; }
    .pay-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; border: 1px solid #e2e8f0; border-radius: 5px; padding: 5px 7px; margin-bottom: 7px; }
    .pay-grid .k { display: block; font-size: 8px; color: #64748b; }
    .pay-grid .v { font-size: 9.5px; font-weight: 700; }
    .pay-grid .v.green { color: #059669; }
    .split-title { display: grid; grid-template-columns: 1fr 1fr; background: #0f294a; color: #fff; font-weight: 800; font-size: 8.8px; padding: 3px 8px; border-radius: 3px; text-align: center; margin-bottom: 4px; }
    .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; border: 1px solid #e2e8f0; border-radius: 5px; padding: 6px 8px; margin-bottom: 7px; }
    .details-grid p { margin: 1.5px 0; font-size: 9px; }
    .fee-section { display: grid; grid-template-columns: 0.9fr 1.6fr; gap: 8px; margin-bottom: 6px; }
    .inst-box { border: 1px solid #e2e8f0; border-radius: 5px; padding: 5px; }
    .inst-row { font-size: 8.5px; margin: 4px 2px; }
    .fee-table { width: 100%; border-collapse: collapse; font-size: 8.8px; }
    .fee-table th, .fee-table td { border: 1px solid #cbd5e1; padding: 3.5px 5px; }
    .fee-table thead th { background: #0f294a; color: #fff; font-size: 8px; }
    .fee-table tfoot th { background: #f1f5f9; font-weight: 800; }
    .num { text-align: right; }
    .bold { font-weight: 800; }
    .words-box { text-align: center; font-size: 9px; padding: 4px; border-bottom: 1px solid #e2e8f0; margin-bottom: 6px; }
    .sum-label { text-align: center; font-size: 8.5px; font-weight: 800; color: #475569; margin-bottom: 4px; }
    .sum-cards { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-bottom: 10px; }
    .sum-c { border: 1px solid #cbd5e1; border-radius: 5px; padding: 4px 6px; text-align: center; background: #f8fafc; }
    .sum-c span { display: block; font-size: 7.5px; color: #64748b; font-weight: 700; }
    .sum-c b { font-size: 9.5px; }
    .sum-c b.indigo { color: #2563eb; }
    .sum-c b.rose { color: #dc2626; }
    .footer-sigs { display: flex; justify-content: space-between; font-size: 8.5px; margin-bottom: 6px; }
    .footer-sigs .right { text-align: right; }
    .sig-cap { color: #64748b; }
    .sig-name { font-weight: 800; margin-top: 2px; }
    .footer-pill { background: #0f294a; color: #fff; text-align: center; font-size: 8px; font-weight: 600; padding: 3px 8px; border-radius: 99px; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="no-print"><button class="btn" onclick="window.print()">Print / Save PDF</button></div>
  <div class="wrap">
    ${renderCopy("INSTITUTE COPY")}
    ${isPortrait ? "" : renderCopy("STUDENT COPY")}
  </div>
</body>
</html>`;

  const win = window.open("", "_blank", "width=1120,height=780");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 300);
}
