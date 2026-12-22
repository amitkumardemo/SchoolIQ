import { NextRequest, NextResponse } from "next/server";
import { uploadImageToR2 } from "@/lib/r2Storage";
import { getBackendBaseUrl } from "@/lib/authCookie";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string) || "admissions/documents";
    const schoolIdentifier = String(
      formData.get("schoolCode") || formData.get("tenantId") || ""
    ).trim();

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided in request." },
        { status: 400 }
      );
    }

    if (!schoolIdentifier) {
      return NextResponse.json(
        { success: false, error: "School identifier is required." },
        { status: 400 }
      );
    }

    // Verify school exists via public backend endpoint
    const verifyRes = await fetch(
      `${getBackendBaseUrl()}/api/public/admissions/enquiries/school-info?tenantId=${encodeURIComponent(schoolIdentifier)}`,
      { cache: "no-store" }
    );
    const verifyJson = await verifyRes.json().catch(() => ({}));
    if (!verifyRes.ok || !verifyJson?.school?.code) {
      return NextResponse.json(
        { success: false, error: "Invalid school identifier." },
        { status: 404 }
      );
    }

    const safeFolder = folder.startsWith("admissions") ? folder : "admissions/documents";
    const result = await uploadImageToR2(file, {
      folder: safeFolder,
      schoolCode: verifyJson.school.code,
      privateTenantMedia: true,
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Upload error";
    console.error("API /api/public/upload error:", message);
    return NextResponse.json({ success: false, error: message }, { status: 400 });
  }
}
