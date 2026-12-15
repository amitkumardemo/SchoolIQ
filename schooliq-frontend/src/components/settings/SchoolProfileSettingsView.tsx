"use client";

import React, { useEffect, useState } from "react";
import { Building2, CheckCircle2, Image as ImageIcon, Loader2, Save, Trash2, Upload } from "lucide-react";
import { resolveMediaSrc } from "@/lib/studentMappers";
import { syncAuthSessionFromServer } from "@/services/masterAdminStore";

interface SchoolProfileDto {
  id: string;
  schoolCode: string;
  name: string;
  campusAddress: string | null;
  city: string | null;
  state: string | null;
  affiliationBoard: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  logoUrl: string | null;
  crestUrl: string | null;
}

export default function SchoolProfileSettingsView() {
  const [profile, setProfile] = useState<SchoolProfileDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [campusAddress, setCampusAddress] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [board, setBoard] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [adminName, setAdminName] = useState("");
  const [adminImage, setAdminImage] = useState<string | null>(null);
  const [uploadingAdminImg, setUploadingAdminImg] = useState(false);
  const [cropSrc, setCropSrc] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [draggingCrop, setDraggingCrop] = useState<{ x: number; y: number } | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const resp = await fetch("/api/examinations/school-profile");
        const json = await resp.json();
        if (!active) return;
        if (resp.ok && json?.success && json?.profile) {
          const p: SchoolProfileDto = json.profile;
          setProfile(p);
          setName(p.name || "");
          setCampusAddress(p.campusAddress || "");
          setCity(p.city || "");
          setState(p.state || "");
          setBoard(p.affiliationBoard || "");
          setPhone(p.contactPhone || "");
          setEmail(p.contactEmail || "");
          setLogoUrl(p.logoUrl || null);
          if (json.adminProfile) {
            setAdminName(json.adminProfile.name || "");
            setAdminImage(json.adminProfile.image || null);
          }
        } else {
          setError(json?.message || json?.error || "Failed to load school profile.");
        }
      } catch (err: unknown) {
        if (active) setError(err instanceof Error ? err.message : "Network error");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleUploadLogo = async (file: File) => {
    setError(null);
    setSuccessMsg(null);
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("folder", "logos");
      if (profile?.schoolCode) formData.append("schoolCode", profile.schoolCode);
      const resp = await fetch("/api/upload", { method: "POST", body: formData });
      const json = await resp.json();
      if (!resp.ok || !json?.success || !json?.url) {
        throw new Error(json?.error || "Logo upload failed");
      }
      setLogoUrl(json.url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to upload logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSaving(true);
    try {
      const resp = await fetch("/api/examinations/school-profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          campusAddress,
          city,
          state,
          board,
          phone,
          email,
          logoUrl,
          adminName,
          adminImage,
        }),
      });
      const json = await resp.json();
      if (!resp.ok || !json?.success) {
        throw new Error(json?.message || json?.error || "Failed to save school profile.");
      }
      setProfile(json.profile);
      await syncAuthSessionFromServer();
      setSuccessMsg("School profile saved! OMR Sheets, Result Cards, and Dashboard will use these details.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save school profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <Building2 className="h-6 w-6 text-blue-600" />
          <h1 className="text-2xl font-bold text-slate-900">School Profile</h1>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-slate-900">Official School Logo</h2>
          <div className="flex flex-wrap items-center gap-5">
            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
              {logoUrl ? (
                <img src={resolveMediaSrc(logoUrl) || logoUrl} alt="School Logo" className="h-full w-full object-contain p-1.5" />
              ) : (
                <ImageIcon className="h-7 w-7 text-slate-400" />
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700">
                {uploadingLogo ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Upload School Logo
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUploadLogo(file);
                  }}
                />
              </label>
              {logoUrl && (
                <button
                  type="button"
                  onClick={() => setLogoUrl(null)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              School Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Campus Address
            </label>
            <input
              type="text"
              value={campusAddress}
              onChange={(e) => setCampusAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              City
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              State
            </label>
            <input
              type="text"
              value={state}
              onChange={(e) => setState(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Board (e.g. CBSE, ICSE)
            </label>
            <input
              type="text"
              value={board}
              onChange={(e) => setBoard(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Phone
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="md:col-span-2">
            <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Official Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="mb-3 font-semibold text-slate-900">Admin Profile (Topbar Name &amp; Photo)</h2>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100">
                {adminImage ? (
                  <img src={resolveMediaSrc(adminImage) || adminImage} alt="Admin" className="h-full w-full object-cover" />
                ) : (
                  <ImageIcon className="h-6 w-6 text-slate-400" />
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800">
                  {uploadingAdminImg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                  Upload Photo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUploadingAdminImg(true);
                      try {
                        const fd = new FormData();
                        fd.append("file", file);
                        fd.append("folder", "logos");
                        if (profile?.schoolCode) fd.append("schoolCode", profile.schoolCode);
                        const r = await fetch("/api/upload", { method: "POST", body: fd });
                        const j = await r.json();
                        if (r.ok && j?.url) setAdminImage(j.url);
                      } finally {
                        setUploadingAdminImg(false);
                      }
                    }}
                  />
                </label>
                {adminImage && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setCropSrc(resolveMediaSrc(adminImage) || adminImage);
                        setCropZoom(1);
                        setCropOffset({ x: 0, y: 0 });
                      }}
                      className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100"
                    >
                      Adjust / Crop
                    </button>
                    <button
                      type="button"
                      onClick={() => setAdminImage(null)}
                      className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-red-600 hover:bg-red-50"
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Admin Display Name
              </label>
              <input
                type="text"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="e.g. Amit Jhakhra"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save School Profile
          </button>
        </div>
      </form>

      {cropSrc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <h3 className="mb-1 text-base font-bold text-slate-900">Adjust Profile Photo</h3>
            <p className="mb-4 text-xs text-slate-500">Drag to reposition and use slider to zoom.</p>
            <div
              className="relative mx-auto mb-4 h-56 w-56 cursor-move overflow-hidden rounded-full border-4 border-blue-500 bg-slate-100 select-none"
              onMouseDown={(e) => setDraggingCrop({ x: e.clientX - cropOffset.x, y: e.clientY - cropOffset.y })}
              onMouseMove={(e) => {
                if (!draggingCrop) return;
                setCropOffset({ x: e.clientX - draggingCrop.x, y: e.clientY - draggingCrop.y });
              }}
              onMouseUp={() => setDraggingCrop(null)}
              onMouseLeave={() => setDraggingCrop(null)}
            >
              <img
                src={cropSrc}
                alt="Crop preview"
                draggable={false}
                style={{
                  transform: `translate(${cropOffset.x}px, ${cropOffset.y}px) scale(${cropZoom})`,
                  transformOrigin: "center",
                }}
                className="h-full w-full object-contain"
              />
            </div>
            <div className="mb-4 flex items-center gap-3">
              <span className="text-xs font-medium text-slate-600">Zoom</span>
              <input
                type="range"
                min={0.6}
                max={3}
                step={0.05}
                value={cropZoom}
                onChange={(e) => setCropZoom(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCropSrc(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={uploadingAdminImg}
                onClick={async () => {
                  const img = new Image();
                  img.src = cropSrc;
                  await new Promise((res) => { img.onload = res; });
                  const canvas = document.createElement("canvas");
                  canvas.width = 400;
                  canvas.height = 400;
                  const ctx = canvas.getContext("2d");
                  if (!ctx) return;
                  ctx.fillStyle = "#ffffff";
                  ctx.fillRect(0, 0, 400, 400);
                  const scale = Math.min(400 / img.width, 400 / img.height) * cropZoom;
                  const w = img.width * scale;
                  const h = img.height * scale;
                  const factor = 400 / 224;
                  const x = (400 - w) / 2 + cropOffset.x * factor;
                  const y = (400 - h) / 2 + cropOffset.y * factor;
                  ctx.drawImage(img, x, y, w, h);
                  canvas.toBlob(async (blob) => {
                    if (!blob) return;
                    setUploadingAdminImg(true);
                    try {
                      const fd = new FormData();
                      fd.append("file", new File([blob], `avatar_${Date.now()}.jpg`, { type: "image/jpeg" }));
                      fd.append("folder", "logos");
                      if (profile?.schoolCode) fd.append("schoolCode", profile.schoolCode);
                      const r = await fetch("/api/upload", { method: "POST", body: fd });
                      const j = await r.json();
                      if (r.ok && j?.url) {
                        setAdminImage(j.url);
                        setCropSrc(null);
                      }
                    } finally {
                      setUploadingAdminImg(false);
                    }
                  }, "image/jpeg", 0.92);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {uploadingAdminImg && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Crop &amp; Upload
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

