"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  QrCode,
  Globe,
  MessageSquareText,
  Users2,
  Wallet,
  Gift,
  BarChart3,
  Sparkles,
  WifiOff,
  PlugZap,
  Plus,
  Save,
  RefreshCw,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// 1. STAFF MANAGEMENT
export function StaffManagementView() {
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState({ name: "", phone: "", role: "cashier", salary: "", shift: "morning" });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/staff");
      setStaff(res.data?.data?.staff || []);
    } catch {
      toast.error("Failed to load staff");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/staff", { ...form, salary: Number(form.salary || 0) });
      setForm({ name: "", phone: "", role: "cashier", salary: "", shift: "morning" });
      toast.success("Staff member added");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add staff");
    }
  };

  const toggleStatus = async (m) => {
    const next = m.status === "active" ? "inactive" : "active";
    try {
      await hotelApi.patch(`/staff/${m.id}`, { status: next });
      load();
    } catch {
      toast.error("Failed to update staff");
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-xl font-black text-slate-900 flex items-center gap-2"><Users2 className="w-5 h-5 text-orange-600" /> Staff Management</h2>
      <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-2.5">
        <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Mobile" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
        <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
          <option value="manager">Manager</option>
          <option value="cashier">Cashier</option>
          <option value="waiter">Waiter</option>
          <option value="chef">Chef / Kitchen</option>
          <option value="delivery">Delivery</option>
        </select>
        <input type="number" min="0" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="Salary ₹/mo" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
          <option value="morning">Morning</option>
          <option value="evening">Evening</option>
          <option value="full_day">Full Day</option>
        </select>
        <button type="submit" className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> Add
        </button>
      </form>
      <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
        {staff.length === 0 ? <p className="p-8 text-center text-slate-400">No staff members added yet.</p> : staff.map((m) => (
          <div key={m.id} className="p-4 flex items-center justify-between gap-2">
            <div>
              <p className="font-black text-slate-900">{m.name} <span className="text-[10px] font-bold uppercase text-orange-600 ml-1">{m.role}</span></p>
              <p className="text-slate-500">{m.phone || "—"} • {m.shift} shift • {inr(m.salary)}/mo</p>
            </div>
            <button onClick={() => toggleStatus(m)} className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${m.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
              {m.status === "active" ? "Active" : "Inactive"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

// 2. PAYROLL
export function PayrollView() {
  const [runs, setRuns] = useState([]);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/payroll");
      setRuns(res.data?.data?.runs || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const generate = async (status = "pending") => {
    try {
      await hotelApi.post("/payroll", { month, status });
      toast.success("Payroll run generated from active staff");
      load();
    } catch {
      toast.error("Failed to generate payroll");
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-xl font-black text-slate-900 flex items-center gap-2"><Wallet className="w-5 h-5 text-orange-600" /> Payroll</h2>
      <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center gap-3">
        <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
        <button onClick={() => generate("pending")} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">Generate Payroll Run</button>
        <button onClick={() => generate("paid")} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">Mark Paid Run</button>
      </div>
      <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
        {runs.length === 0 ? <p className="p-8 text-center text-slate-400">No payroll runs yet. Add staff with salaries first.</p> : runs.map((r) => (
          <div key={r.id} className="p-4 flex items-center justify-between">
            <div><p className="font-black text-slate-900">{r.month}</p><p className="text-slate-500">{r.staffCount} active staff</p></div>
            <div className="text-right"><p className="font-black text-slate-900">{inr(r.totalAmount)}</p><span className="text-[10px] font-black uppercase text-emerald-700">{r.status}</span></div>
          </div>
        ))}
      </div>
    </div>
  );
}

// 3. LOYALTY PROGRAM
export function LoyaltyView() {
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState({ title: "", type: "points", rewardValue: 10, minSpend: 100 });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/loyalty");
      setRules(res.data?.data?.rules || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/loyalty", form);
      setForm({ title: "", type: "points", rewardValue: 10, minSpend: 100 });
      toast.success("Loyalty offer created");
      load();
    } catch {
      toast.error("Failed to create offer");
    }
  };

  const toggle = async (id) => {
    try { await hotelApi.patch(`/loyalty/${id}/toggle`, {}); load(); } catch {}
  };

  return (
    <div className="space-y-4 text-xs">
      <h2 className="text-xl font-black text-slate-900 flex items-center gap-2"><Gift className="w-5 h-5 text-orange-600" /> Loyalty Program</h2>
      <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Offer (e.g. Buy 9 get 10th free)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl sm:col-span-2" />
        <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
          <option value="points">Reward Points</option>
          <option value="cashback">Cashback ₹</option>
          <option value="discount">Discount %</option>
          <option value="free_item">Free Item</option>
        </select>
        <input type="number" min="0" value={form.rewardValue} onChange={(e) => setForm({ ...form, rewardValue: e.target.value })} placeholder="Value" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <button type="submit" className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">+ Add Offer</button>
      </form>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {rules.map((r) => (
          <div key={r.id} className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center justify-between">
            <div><p className="font-black text-slate-900">{r.title}</p><p className="text-slate-500 uppercase text-[10px]">{r.type} • Value: {r.rewardValue}</p></div>
            <button onClick={() => toggle(r.id)} className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${r.isActive !== false ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{r.isActive !== false ? "Active" : "Paused"}</button>
          </div>
        ))}
      </div>
    </div>
  );
}

// 4. SHARED CONFIG VIEWS (QR Ordering, Online Ordering, WhatsApp Automation, Integrations)
export function ConfigSectionView({ section }) {
  const [cfg, setCfg] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/modules/configs");
      setCfg(res.data?.data?.[section] || {});
    } catch {
      toast.error("Failed to load config");
    }
  }, [section]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    setSaving(true);
    try {
      await hotelApi.patch("/modules/configs", { section, data: cfg });
      toast.success("Saved successfully!");
    } catch {
      toast.error("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (!cfg) return <p className="p-8 text-xs text-slate-400">Loading...</p>;

  const titles = {
    qrOrdering: { title: "QR Ordering", icon: QrCode },
    onlineOrdering: { title: "Online Ordering", icon: Globe },
    whatsappAutomation: { title: "WhatsApp Automation", icon: MessageSquareText },
    integrations: { title: "Third-Party Integrations", icon: PlugZap },
  };
  const Icon = titles[section].icon;

  return (
    <div className="max-w-2xl space-y-4 text-xs">
      <h2 className="text-xl font-black text-slate-900 flex items-center gap-2"><Icon className="w-5 h-5 text-orange-600" /> {titles[section].title}</h2>
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        {Object.entries(cfg).map(([k, v]) => (
          typeof v === "boolean" ? (
            <label key={k} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 cursor-pointer">
              <span className="font-bold text-slate-800 capitalize">{k.replace(/([A-Z])/g, " $1")}</span>
              <input type="checkbox" checked={v} onChange={(e) => setCfg({ ...cfg, [k]: e.target.checked })} className="accent-orange-600 w-4 h-4" />
            </label>
          ) : (
            <label key={k} className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">{k.replace(/([A-Z])/g, " $1")}</span>
              <input value={String(v ?? "")} onChange={(e) => setCfg({ ...cfg, [k]: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" placeholder={`Enter ${k}...`} />
            </label>
          )
        ))}
        <button onClick={save} disabled={saving} className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Configuration"}
        </button>
      </div>
    </div>
  );
}

// 5. ADVANCED REPORTS & AI INSIGHTS
export function ReportsAndAiView({ mode = "reports" }) {
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/advanced-reports");
      setData(res.data?.data || null);
    } catch {
      toast.error("Failed to load analytics");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!data) return <p className="p-8 text-xs text-slate-400">Loading analytics...</p>;
  const s = data.summary || {};

  return (
    <div className="space-y-4 text-xs">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
          {mode === "ai" ? <Sparkles className="w-5 h-5 text-orange-600" /> : <BarChart3 className="w-5 h-5 text-orange-600" />}
          {mode === "ai" ? "AI Business Insights" : "Advanced Reports"}
        </h2>
        <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold flex items-center gap-1 cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {mode === "ai" ? (
        <div className="space-y-2.5">
          {(data.insights || []).map((txt, idx) => (
            <div key={idx} className="p-4 rounded-2xl bg-white border border-orange-200/80 font-semibold text-slate-800 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-orange-500 flex-shrink-0 mt-0.5" />
              <span>{txt}</span>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Total Revenue</p><p className="text-xl font-black mt-1">{inr(s.revenue)}</p></div>
            <div className="p-4 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Expenses</p><p className="text-xl font-black text-rose-600 mt-1">{inr(s.expenses)}</p></div>
            <div className="p-4 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Est. GST (5%)</p><p className="text-xl font-black text-blue-600 mt-1">{inr(s.estimatedGst)}</p></div>
            <div className="p-4 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Peak Hour</p><p className="text-base font-black text-emerald-700 mt-1">{s.peakHour}</p></div>
          </div>
          <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2">
            <p className="font-black text-slate-900">Top Selling Items</p>
            {(data.topItems || []).length === 0 ? <p className="text-slate-400">No sales yet.</p> : data.topItems.map((i) => (
              <div key={i.name} className="flex justify-between py-1 border-b border-slate-50"><span>{i.name}</span><b>{i.qty} sold</b></div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// 6. OFFLINE BILLING
export function OfflineBillingView() {
  const [queue, setQueue] = useState([]);
  useEffect(() => {
    try {
      setQueue(JSON.parse(localStorage.getItem("hotel_offline_orders") || "[]"));
    } catch { setQueue([]); }
  }, []);

  return (
    <div className="max-w-2xl space-y-4 text-xs">
      <h2 className="text-xl font-black text-slate-900 flex items-center gap-2"><WifiOff className="w-5 h-5 text-orange-600" /> Offline Billing &amp; Sync</h2>
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <p className="font-semibold text-slate-700">
          Status: <b className={typeof navigator !== "undefined" && navigator.onLine ? "text-emerald-600" : "text-amber-600"}>{typeof navigator !== "undefined" && navigator.onLine ? "Online & Synced" : "Offline Mode"}</b>
        </p>
        <p className="text-slate-500">Pending local bills queued for sync: <b>{queue.length}</b></p>
      </div>
    </div>
  );
}
