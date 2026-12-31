"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Building2,
  Image as ImageIcon,
  MapPin,
  FileCheck2,
  Landmark,
  CalendarOff,
  Plus,
  Trash2,
  Save,
  Upload,
  Eye,
  FileText,
  X,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

function compressOrReadDoc(file) {
  return new Promise((resolve, reject) => {
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    const isImg = file.type.startsWith("image/");
    if (!isPdf && !isImg) {
      return reject(new Error("Only PDF, JPG, PNG, or WEBP files are allowed."));
    }
    if (isPdf) {
      if (file.size > 450 * 1024) {
        return reject(new Error("PDF size must be 450 KB or less. Please compress it or upload a clear photo."));
      }
      const reader = new FileReader();
      reader.onload = () => resolve({ dataUrl: reader.result, name: file.name, type: "pdf" });
      reader.onerror = () => reject(new Error("Failed to read PDF file."));
      reader.readAsDataURL(file);
      return;
    }
    // Compress image so Firestore doc stays lightweight
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image file."));
      img.onload = () => {
        const maxDim = 1200;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL("image/jpeg", 0.78);
        resolve({ dataUrl, name: file.name, type: "image" });
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openDocumentPreview(dataUrl) {
  if (!dataUrl) return;
  if (!dataUrl.startsWith("data:")) {
    window.open(dataUrl, "_blank", "noopener,noreferrer");
    return;
  }
  try {
    const [header, base64] = dataUrl.split(",");
    const mime = (header.match(/data:([^;]+)/) || [])[1] || "application/octet-stream";
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: mime });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    toast.error("Unable to preview document");
  }
}

function DocumentUploadBox({ label, value, fileName, onUpload, onClear }) {
  const isPdf = value?.startsWith("data:application/pdf") || (fileName || "").toLowerCase().endsWith(".pdf");
  const isImage = value && (value.startsWith("data:image/") || /\.(jpg|jpeg|png|webp)(\?|$)/i.test(value));

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase text-slate-500">{label}</span>
        {value && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openDocumentPreview(value)}
              className="px-2 py-0.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
            >
              <Eye className="w-3 h-3" /> View
            </button>
            <button
              type="button"
              onClick={onClear}
              className="p-0.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
              title="Remove document"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {value ? (
        <div className="p-2.5 rounded-xl bg-white border border-emerald-200 flex items-center gap-2.5">
          {isImage ? (
            <img src={value} alt={label} className="w-11 h-11 rounded-lg object-cover border border-slate-200 flex-shrink-0" />
          ) : (
            <div className="w-11 h-11 rounded-lg bg-orange-50 border border-orange-200 flex items-center justify-center flex-shrink-0 text-orange-600">
              <FileText className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-bold text-slate-800 truncate text-[11px]">
              {fileName || (isPdf ? "Uploaded PDF Document" : "Uploaded Document")}
            </p>
            <p className="text-[10px] text-emerald-600 font-semibold">Ready — click Save All Settings</p>
          </div>
          <label className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-orange-700 font-bold text-[10px] cursor-pointer whitespace-nowrap">
            Replace
            <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={onUpload} />
          </label>
        </div>
      ) : (
        <label className="w-full px-3 py-3 rounded-xl bg-white border-2 border-dashed border-orange-200 hover:border-orange-400 hover:bg-orange-50/40 flex items-center justify-center gap-2 cursor-pointer transition">
          <Upload className="w-4 h-4 text-orange-600 flex-shrink-0" />
          <div className="text-left">
            <p className="font-bold text-slate-700 text-[11px]">Upload {label}</p>
            <p className="text-[10px] text-slate-400">PDF (max 450 KB) or JPG/PNG/WEBP</p>
          </div>
          <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" className="hidden" onChange={onUpload} />
        </label>
      )}
    </div>
  );
}

export default function BusinessSettingsView({ hotel, onSaved }) {
  const isDirtyRef = useRef(false);
  const initializedHotelIdRef = useRef(null);
  const [hasUnsaved, setHasUnsaved] = useState(false);
  const [form, setFormState] = useState({
    name: "",
    slug: "",
    description: "",
    email: "",
    phone: "",
    logoUrl: "",
    bannerUrl: "",
    address: "",
    city: "",
    state: "",
    pincode: "",
    operatingHours: "9:00 AM - 11:00 PM",
    isOpen: true,
    gstNumber: "",
    gstDocUrl: "",
    cgstPercent: 2.5,
    sgstPercent: 2.5,
    fssaiNumber: "",
    fssaiDocUrl: "",
    bankDetails: {
      accountName: "",
      accountNumber: "",
      ifsc: "",
      bankName: "",
      upiId: "",
    },
    holidays: [],
  });
  const [holidayInput, setHolidayInput] = useState({ date: "", reason: "" });
  const [saving, setSaving] = useState(false);
  const [slugStatus, setSlugStatus] = useState(null);
  const [checkingSlug, setCheckingSlug] = useState(false);
  const [docNames, setDocNames] = useState({ gst: "", fssai: "" });

  const setForm = (updater) => {
    isDirtyRef.current = true;
    setHasUnsaved(true);
    setFormState(updater);
  };

  const handleDocUpload = async (field, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const { dataUrl, name } = await compressOrReadDoc(file);
      if (field === "gst") {
        setForm((prev) => ({ ...prev, gstDocUrl: dataUrl }));
        setDocNames((prev) => ({ ...prev, gst: name }));
        toast.success("GST document ready! Save All Settings par click karein.");
      } else {
        setForm((prev) => ({ ...prev, fssaiDocUrl: dataUrl }));
        setDocNames((prev) => ({ ...prev, fssai: name }));
        toast.success("FSSAI document ready! Save All Settings par click karein.");
      }
    } catch (err) {
      toast.error(err?.message || "Failed to process document");
    }
  };

  const handleImageUpload = async (field, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please select a JPG, PNG, or WEBP image.");
      return;
    }
    try {
      const { dataUrl } = await compressOrReadDoc(file);
      setForm((prev) => ({ ...prev, [field]: dataUrl }));
      toast.success(
        `${field === "logoUrl" ? "Logo" : "Banner"} ready! Save All Settings par click karein.`
      );
    } catch (err) {
      toast.error(err?.message || "Failed to process image");
    }
  };

  const checkSlug = async () => {
    const raw = form.slug.trim();
    if (!raw) return;
    setCheckingSlug(true);
    try {
      const res = await hotelApi.get(`/hotel/slug-check?slug=${encodeURIComponent(raw)}`);
      const d = res.data?.data;
      if (d) {
        setSlugStatus(d);
        setForm((prev) => ({ ...prev, slug: d.slug }));
      }
    } catch (err) {
      setSlugStatus({ available: false, reason: err?.response?.data?.message || "Check failed" });
    } finally {
      setCheckingSlug(false);
    }
  };

  useEffect(() => {
    if (!hotel) return;
    // Never overwrite user edits during live 8s polling
    const isNewHotel = initializedHotelIdRef.current !== hotel.id;
    if (!isNewHotel && isDirtyRef.current) return;
    initializedHotelIdRef.current = hotel.id;
    setFormState({
      name: hotel.name || "",
      slug: hotel.slug || "",
      description: hotel.description || "",
      email: hotel.email || "",
      phone: hotel.phone || "",
      logoUrl: hotel.logoUrl || "",
      bannerUrl: hotel.bannerUrl || "",
      address: hotel.address || "",
      city: hotel.city || "",
      state: hotel.state || "",
      pincode: hotel.pincode || "",
      operatingHours: hotel.operatingHours || "9:00 AM - 11:00 PM",
      isOpen: hotel.isOpen !== false,
      gstNumber: hotel.gstNumber || "",
      gstDocUrl: hotel.gstDocUrl || "",
      cgstPercent: hotel.cgstPercent ?? 2.5,
      sgstPercent: hotel.sgstPercent ?? 2.5,
      fssaiNumber: hotel.fssaiNumber || "",
      fssaiDocUrl: hotel.fssaiDocUrl || "",
      bankDetails: {
        accountName: hotel.bankDetails?.accountName || "",
        accountNumber: hotel.bankDetails?.accountNumber || "",
        ifsc: hotel.bankDetails?.ifsc || "",
        bankName: hotel.bankDetails?.bankName || "",
        upiId: hotel.bankDetails?.upiId || "",
      },
      holidays: Array.isArray(hotel.holidays) ? hotel.holidays : [],
    });
  }, [hotel]);

  const addHoliday = () => {
    if (!holidayInput.date) return;
    setForm((prev) => ({
      ...prev,
      holidays: [...prev.holidays, { date: holidayInput.date, reason: holidayInput.reason.trim() || "Closed" }],
    }));
    setHolidayInput({ date: "", reason: "" });
  };

  const removeHoliday = (idx) => {
    setForm((prev) => ({
      ...prev,
      holidays: prev.holidays.filter((_, i) => i !== idx),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await hotelApi.patch("/hotel", form);
      if (onSaved && res.data?.data?.hotel) onSaved(res.data.data.hotel);
      isDirtyRef.current = false;
      setHasUnsaved(false);
      toast.success("Business profile & settings saved!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="max-w-4xl space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Business Profile &amp; Settings</h2>
          <p className="text-slate-500">Branding, address, compliance docs, bank account, hours &amp; holidays.</p>
        </div>
        <div className="flex items-center gap-2">
          {hasUnsaved && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-black uppercase">
              Unsaved Changes
            </span>
          )}
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save All Settings"}
          </button>
        </div>
      </div>

      {/* Custom Unique Portal URL / Slug */}
      <div className="p-5 rounded-3xl bg-white border border-orange-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-orange-700">
          Custom Portal URL (Unique Slug)
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[220px] flex items-center bg-slate-50 border border-slate-200 rounded-xl overflow-hidden">
            <span className="px-3 py-2 text-slate-400 font-mono font-bold border-r border-slate-200 whitespace-nowrap">
              pos.collegecrave.in/
            </span>
            <input
              value={form.slug}
              onChange={(e) => {
                setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") });
                setSlugStatus(null);
              }}
              placeholder="my-cafe-name"
              className="flex-1 px-3 py-2 bg-transparent font-mono font-bold text-slate-900 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={checkSlug}
            disabled={checkingSlug || !form.slug.trim()}
            className="px-4 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-700 font-bold cursor-pointer disabled:opacity-50"
          >
            {checkingSlug ? "Checking..." : "Check Availability"}
          </button>
        </div>
        {slugStatus && (
          <p className={`text-[11px] font-bold ${slugStatus.available ? "text-emerald-700" : "text-rose-600"}`}>
            {slugStatus.available ? "✓ " : "✕ "}
            {slugStatus.reason}
          </p>
        )}
        {(form.slug || hotel?.id) && (
          <div className="flex flex-wrap gap-2 pt-1 text-[11px] font-bold">
            <a href={`/${form.slug || hotel.id}`} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700">
              POS: /{form.slug || hotel.id}
            </a>
            <a href={`/qr/${form.slug || hotel.id}?table=T1`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700">
              QR Menu: /qr/{form.slug || hotel.id}
            </a>
            <a href={`/order/${form.slug || hotel.id}`} target="_blank" rel="noreferrer" className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700">
              Online Store: /order/{form.slug || hotel.id}
            </a>
          </div>
        )}
      </div>

      {/* Branding: Logo & Banner */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
          <ImageIcon className="w-4 h-4 text-orange-600" /> Logo &amp; Banner
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {/* Logo Upload */}
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-slate-500">Business Logo</span>
              {form.logoUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoUrl: "" }))}
                  className="text-rose-500 hover:bg-rose-50 p-1 rounded-lg cursor-pointer"
                  title="Remove logo"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {form.logoUrl ? (
              <div className="flex items-center gap-3 p-2 rounded-xl bg-white border border-emerald-200">
                <img src={form.logoUrl} alt="Logo" className="w-14 h-14 rounded-xl object-cover border border-slate-200 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-bold text-slate-800 text-[11px]">Logo Uploaded</p>
                  <p className="text-[10px] text-slate-400">Shown on bills, POS &amp; QR menu</p>
                </div>
                <label className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-orange-700 font-bold text-[10px] cursor-pointer whitespace-nowrap">
                  Replace
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleImageUpload("logoUrl", e)} />
                </label>
              </div>
            ) : (
              <label className="w-full px-3 py-4 rounded-xl bg-white border-2 border-dashed border-orange-200 hover:border-orange-400 hover:bg-orange-50/40 flex items-center justify-center gap-2 cursor-pointer transition">
                <Upload className="w-4 h-4 text-orange-600 flex-shrink-0" />
                <div className="text-left">
                  <p className="font-bold text-slate-700 text-[11px]">Upload Logo Image</p>
                  <p className="text-[10px] text-slate-400">JPG / PNG / WEBP</p>
                </div>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleImageUpload("logoUrl", e)} />
              </label>
            )}
          </div>

          {/* Banner Upload */}
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase text-slate-500">Cover Banner</span>
              {form.bannerUrl && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, bannerUrl: "" }))}
                  className="text-rose-500 hover:bg-rose-50 p-1 rounded-lg cursor-pointer"
                  title="Remove banner"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            {form.bannerUrl ? (
              <div className="space-y-2">
                <img src={form.bannerUrl} alt="Banner preview" className="w-full h-24 object-cover rounded-xl border border-emerald-200" />
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-orange-50 text-slate-700 hover:text-orange-700 font-bold text-[10px] cursor-pointer">
                  <Upload className="w-3 h-3" /> Replace Banner
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleImageUpload("bannerUrl", e)} />
                </label>
              </div>
            ) : (
              <label className="w-full px-3 py-4 rounded-xl bg-white border-2 border-dashed border-orange-200 hover:border-orange-400 hover:bg-orange-50/40 flex items-center justify-center gap-2 cursor-pointer transition">
                <Upload className="w-4 h-4 text-orange-600 flex-shrink-0" />
                <div className="text-left">
                  <p className="font-bold text-slate-700 text-[11px]">Upload Banner Image</p>
                  <p className="text-[10px] text-slate-400">JPG / PNG / WEBP</p>
                </div>
                <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => handleImageUpload("bannerUrl", e)} />
              </label>
            )}
          </div>
        </div>
      </div>

      {/* Business Profile & Operating Hours */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-orange-600" /> Business Profile &amp; Operating Hours
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Restaurant / Hotel Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Contact Phone" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
          <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Business Email" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input value={form.operatingHours} onChange={(e) => setForm({ ...form, operatingHours: e.target.value })} placeholder="Operating Hours (e.g. 9 AM - 11 PM)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        </div>
        <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Short description about your restaurant / hotel..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl h-16" />
        <label className="inline-flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
          <input type="checkbox" checked={form.isOpen} onChange={(e) => setForm({ ...form, isOpen: e.target.checked })} className="accent-orange-600 w-4 h-4" />
          Currently Open for Orders
        </label>
      </div>

      {/* Business Address */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-orange-600" /> Business Address
        </h3>
        <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Full street address" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="City" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })} placeholder="State" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input value={form.pincode} onChange={(e) => setForm({ ...form, pincode: e.target.value })} placeholder="Pincode" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
        </div>
      </div>

      {/* GST & FSSAI Documents */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
          <FileCheck2 className="w-4 h-4 text-orange-600" /> GST &amp; FSSAI Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-800">GST</span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${hotel?.gstVerified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                {hotel?.gstVerified ? "Verified ✓" : "Pending"}
              </span>
            </div>
            <input value={form.gstNumber} onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })} placeholder="GSTIN" className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono" />
            <DocumentUploadBox
              label="GST Document"
              value={form.gstDocUrl}
              fileName={docNames.gst}
              onUpload={(e) => handleDocUpload("gst", e)}
              onClear={() => {
                setForm((prev) => ({ ...prev, gstDocUrl: "" }));
                setDocNames((prev) => ({ ...prev, gst: "" }));
              }}
            />
            {form.gstNumber.trim() && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-orange-700">CGST (%)</span>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    step="0.1"
                    value={form.cgstPercent}
                    onChange={(e) => setForm({ ...form, cgstPercent: Number(e.target.value) })}
                    className="mt-1 w-full px-2.5 py-1.5 bg-white border border-orange-200 rounded-xl font-bold"
                  />
                </label>
                <label className="block">
                  <span className="text-[10px] font-black uppercase text-orange-700">SGST (%)</span>
                  <input
                    type="number"
                    min="0"
                    max="28"
                    step="0.1"
                    value={form.sgstPercent}
                    onChange={(e) => setForm({ ...form, sgstPercent: Number(e.target.value) })}
                    className="mt-1 w-full px-2.5 py-1.5 bg-white border border-orange-200 rounded-xl font-bold"
                  />
                </label>
              </div>
            )}
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 space-y-2">
            <div className="flex justify-between items-center">
              <span className="font-bold text-slate-800">FSSAI</span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${hotel?.fssaiVerified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                {hotel?.fssaiVerified ? "Verified ✓" : "Pending"}
              </span>
            </div>
            <input value={form.fssaiNumber} onChange={(e) => setForm({ ...form, fssaiNumber: e.target.value })} placeholder="FSSAI License No." className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono" />
            <DocumentUploadBox
              label="FSSAI Document"
              value={form.fssaiDocUrl}
              fileName={docNames.fssai}
              onUpload={(e) => handleDocUpload("fssai", e)}
              onClear={() => {
                setForm((prev) => ({ ...prev, fssaiDocUrl: "" }));
                setDocNames((prev) => ({ ...prev, fssai: "" }));
              }}
            />
          </div>
        </div>
        <p className="text-[10px] text-slate-400">Editing GST/FSSAI resets verification to Pending until Admin approves.</p>
      </div>

      {/* Bank Account Details */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
          <Landmark className="w-4 h-4 text-orange-600" /> Bank Account &amp; Payout Details
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input value={form.bankDetails.accountName} onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, accountName: e.target.value } })} placeholder="Account Holder Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input value={form.bankDetails.accountNumber} onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, accountNumber: e.target.value } })} placeholder="Account Number" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
          <input value={form.bankDetails.ifsc} onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, ifsc: e.target.value.toUpperCase() } })} placeholder="IFSC Code" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase" />
          <input value={form.bankDetails.bankName} onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, bankName: e.target.value } })} placeholder="Bank Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input value={form.bankDetails.upiId} onChange={(e) => setForm({ ...form, bankDetails: { ...form.bankDetails, upiId: e.target.value } })} placeholder="UPI ID (e.g. hotel@okaxis)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl sm:col-span-2" />
        </div>
      </div>

      {/* Holiday Management */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
          <CalendarOff className="w-4 h-4 text-orange-600" /> Holiday Management
        </h3>
        <div className="flex flex-wrap gap-2">
          <input type="date" value={holidayInput.date} onChange={(e) => setHolidayInput({ ...holidayInput, date: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input value={holidayInput.reason} onChange={(e) => setHolidayInput({ ...holidayInput, reason: e.target.value })} placeholder="Reason (e.g. Diwali, Maintenance)" className="flex-1 min-w-[180px] px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <button type="button" onClick={addHoliday} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add Holiday
          </button>
        </div>
        <div className="space-y-1.5">
          {form.holidays.length === 0 ? (
            <p className="text-slate-400">No holidays scheduled.</p>
          ) : (
            form.holidays.map((h, idx) => (
              <div key={`${h.date}_${idx}`} className="p-2.5 rounded-xl bg-orange-50/60 border border-orange-100 flex items-center justify-between">
                <span><b className="font-mono text-orange-800">{h.date}</b> — {h.reason}</span>
                <button type="button" onClick={() => removeHoliday(idx)} className="p-1 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </form>
  );
}
