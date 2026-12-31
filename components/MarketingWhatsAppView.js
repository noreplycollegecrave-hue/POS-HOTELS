"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  MessageSquareText,
  Tag,
  Megaphone,
  Zap,
  RefreshCw,
  Save,
  Star,
  Users,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

export default function MarketingWhatsAppView() {
  const [subView, setSubView] = useState("campaigns"); // campaigns | coupons | automation | segments
  const [data, setData] = useState({ creditBalance: 0, monthlyLimit: 1000, kpis: {}, segments: {}, coupons: [], campaigns: [], automation: {} });
  const [coupForm, setCoupForm] = useState({ code: "", discountType: "percent", discountValue: 15, minOrder: 200, validUntil: "" });
  const [campForm, setCampForm] = useState({ title: "", type: "whatsapp", segment: "all", message: "" });
  const [autoForm, setAutoForm] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/marketing/overview");
      const d = res.data?.data || {};
      setData(d);
      if (d.automation) setAutoForm(d.automation);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const addCoupon = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await hotelApi.post("/marketing/coupons", coupForm);
      setCoupForm({ code: "", discountType: "percent", discountValue: 15, minOrder: 200, validUntil: "" });
      toast.success("Coupon created!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create coupon");
    } finally {
      setBusy(false);
    }
  };

  const toggleCoupon = async (id) => {
    try { await hotelApi.patch(`/marketing/coupons/${id}/toggle`, {}); load(); } catch {}
  };

  const addCampaign = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await hotelApi.post("/marketing/campaigns", campForm);
      setCampForm({ title: "", type: "whatsapp", segment: "all", message: "" });
      toast.success("Campaign launched!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create campaign");
    } finally {
      setBusy(false);
    }
  };

  const saveAuto = async () => {
    setBusy(true);
    try {
      await hotelApi.patch("/marketing/automation", { automation: autoForm });
      toast.success("Automation & review link saved!");
      load();
    } catch {
      toast.error("Failed to save automation");
    } finally {
      setBusy(false);
    }
  };

  const requestRecharge = async () => {
    const credits = Number(window.prompt("How many WhatsApp credits to request?", "1000") || 0);
    if (credits <= 0) return;
    try {
      await hotelApi.post("/marketing/recharge-request", { credits });
      toast.success("Recharge request sent to College Crave Admin!");
    } catch {
      toast.error("Request failed");
    }
  };

  const k = data.kpis || {};
  const seg = data.segments || {};

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-orange-600" /> Marketing &amp; WhatsApp
          </h2>
          <p className="text-slate-500">Coupons, campaigns, birthday/festival offers, Google reviews &amp; WA credits.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 gap-1">
            {[
              { id: "campaigns", label: "Campaigns", icon: Megaphone },
              { id: "coupons", label: "Coupons", icon: Tag },
              { id: "segments", label: "Segments", icon: Users },
              { id: "automation", label: "Automation", icon: Zap },
            ].map((t) => {
              const Icon = t.icon;
              return (
                <button key={t.id} onClick={() => setSubView(t.id)} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${subView === t.id ? "bg-orange-600 text-white" : "text-slate-600"}`}>
                  <Icon className="w-3.5 h-3.5" /> {t.label}
                </button>
              );
            })}
          </div>
          <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip + WA Credit Balance */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white flex flex-col justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase opacity-85">WA Credit Balance</p>
            <p className="text-2xl font-black mt-0.5">{data.creditBalance ?? 0}</p>
          </div>
          <button onClick={requestRecharge} className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-[10px] font-black w-fit cursor-pointer">
            + Request Recharge
          </button>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Active Coupons</p><p className="text-2xl font-black text-slate-900 mt-0.5">{k.activeCoupons || 0}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Campaigns</p><p className="text-2xl font-black text-slate-900 mt-0.5">{k.totalCampaigns || 0}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Messages Sent</p><p className="text-2xl font-black text-emerald-700 mt-0.5">{k.totalSent || 0}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Monthly Limit</p><p className="text-2xl font-black text-slate-900 mt-0.5">{data.monthlyLimit ?? 1000}</p></div>
      </div>

      {/* CAMPAIGNS */}
      {subView === "campaigns" && (
        <div className="space-y-4">
          <form onSubmit={addCampaign} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input required value={campForm.title} onChange={(e) => setCampForm({ ...campForm, title: e.target.value })} placeholder="Campaign Title (e.g. Weekend 20% Off)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
              <select value={campForm.type} onChange={(e) => setCampForm({ ...campForm, type: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                <option value="whatsapp">WhatsApp Campaign</option>
                <option value="promo">Promotional Offer</option>
                <option value="birthday">Birthday Offer</option>
                <option value="festival">Festival Offer</option>
                <option value="repeat">Repeat Customer Offer</option>
              </select>
              <select value={campForm.segment} onChange={(e) => setCampForm({ ...campForm, segment: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                <option value="all">All Customers ({seg.all || 0})</option>
                <option value="vip">VIP Customers ({seg.vip || 0})</option>
                <option value="birthday">Birthday Month ({seg.birthdayMonth || 0})</option>
                <option value="due">Pending Credit ({seg.withDue || 0})</option>
              </select>
            </div>
            <textarea required value={campForm.message} onChange={(e) => setCampForm({ ...campForm, message: e.target.value })} placeholder="WhatsApp offer message..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl h-20" />
            <button type="submit" disabled={busy} className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">Launch Campaign</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(data.campaigns || []).map((c) => (
              <div key={c.id} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="font-black text-slate-900">{c.title}</p>
                  <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 text-[9px] font-black uppercase">{c.type}</span>
                </div>
                <p className="text-slate-600 text-[11px]">{c.message}</p>
                <p className="text-[10px] text-slate-400 font-bold">Segment: {c.segment} • Sent: {c.sentCount || 0} • Delivered: {c.deliveredCount || 0}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* COUPONS */}
      {subView === "coupons" && (
        <div className="space-y-4">
          <form onSubmit={addCoupon} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-2 sm:grid-cols-6 gap-2">
            <input required value={coupForm.code} onChange={(e) => setCoupForm({ ...coupForm, code: e.target.value.toUpperCase() })} placeholder="CODE" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase" />
            <select value={coupForm.discountType} onChange={(e) => setCoupForm({ ...coupForm, discountType: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="percent">% Off</option>
              <option value="flat">Flat ₹</option>
            </select>
            <input type="number" min="1" value={coupForm.discountValue} onChange={(e) => setCoupForm({ ...coupForm, discountValue: e.target.value })} placeholder="Value" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="number" min="0" value={coupForm.minOrder} onChange={(e) => setCoupForm({ ...coupForm, minOrder: e.target.value })} placeholder="Min Order ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="date" value={coupForm.validUntil} onChange={(e) => setCoupForm({ ...coupForm, validUntil: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" disabled={busy} className="px-3 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">+ Add</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(data.coupons || []).map((c) => (
              <div key={c.id} className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="font-mono font-black text-slate-900">{c.code}</p>
                  <p className="text-[10px] text-slate-500">{c.discountType === "percent" ? `${c.discountValue}% off` : `₹${c.discountValue} off`} • Min ₹{c.minOrder}</p>
                </div>
                <button onClick={() => toggleCoupon(c.id)} className={`px-3 py-1 rounded-xl font-bold cursor-pointer ${c.isActive !== false ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                  {c.isActive !== false ? "Active" : "Paused"}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOMER SEGMENTS */}
      {subView === "segments" && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[
            { l: "All Customers", v: seg.all || 0 },
            { l: "VIP / Repeat Buyers", v: seg.vip || 0 },
            { l: "Birthday This Month", v: seg.birthdayMonth || 0 },
            { l: "Pending Credit Due", v: seg.withDue || 0 },
          ].map((s) => (
            <div key={s.l} className="p-5 rounded-3xl bg-white border border-slate-200">
              <p className="text-[10px] font-bold uppercase text-slate-400">{s.l}</p>
              <p className="text-3xl font-black text-orange-600 mt-1">{s.v}</p>
            </div>
          ))}
        </div>
      )}

      {/* AUTOMATED MESSAGES & GOOGLE REVIEW REQUESTS */}
      {subView === "automation" && (
        <div className="max-w-2xl p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          {[
            ["orderConfirm", "Order Confirmation WhatsApp"],
            ["dailyReport", "Daily Sales Report to Owner"],
            ["lowStockAlert", "Low Stock WhatsApp Alert"],
            ["fraudAlert", "Anti-Theft / Cancelled Bill Alert"],
            ["birthdayWish", "Automated Birthday Offer Wish"],
            ["googleReview", "Auto Google Review Request"],
          ].map(([k, label]) => (
            <label key={k} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 cursor-pointer">
              <span className="font-bold text-slate-800">{label}</span>
              <input type="checkbox" checked={Boolean(autoForm[k])} onChange={(e) => setAutoForm({ ...autoForm, [k]: e.target.checked })} className="accent-orange-600 w-4 h-4" />
            </label>
          ))}
          <label className="block space-y-1 pt-2">
            <span className="text-[10px] font-bold uppercase text-slate-400 flex items-center gap-1"><Star className="w-3 h-3 text-amber-500" /> Google Review Link</span>
            <input value={autoForm.googleReviewUrl || ""} onChange={(e) => setAutoForm({ ...autoForm, googleReviewUrl: e.target.value })} placeholder="https://g.page/r/your-restaurant/review" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          </label>
          <button onClick={saveAuto} disabled={busy} className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> Save Automation Settings
          </button>
        </div>
      )}
    </div>
  );
}
