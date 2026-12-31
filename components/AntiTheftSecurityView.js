"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  ShieldAlert,
  RefreshCw,
  Check,
  X,
  LogOut,
  MonitorSmartphone,
  AlertTriangle,
  History,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const fmt = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : "—");

export default function AntiTheftSecurityView() {
  const [subView, setSubView] = useState("alerts"); // alerts | bills | cash | approvals | devices
  const [data, setData] = useState({
    kpis: {},
    cancelledBills: [],
    refundedBills: [],
    discountedBills: [],
    complimentaryItems: [],
    deletedItemLogs: [],
    reprintLogs: [],
    employeeLogs: [],
    suspiciousAlerts: [],
    cashDrawerLogs: [],
    cashShortages: [],
    stockMismatches: [],
    approvals: [],
    loginHistory: [],
    devices: [],
  });
  const [appForm, setAppForm] = useState({ type: "discount", description: "", amount: "" });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/security/overview");
      setData(res.data?.data || {});
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const addApproval = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/security/approvals", { ...appForm, amount: Number(appForm.amount || 0) });
      setAppForm({ type: "discount", description: "", amount: "" });
      toast.success("Approval request logged");
      load();
    } catch { toast.error("Failed to log request"); }
  };

  const decide = async (id, decision) => {
    try {
      await hotelApi.patch(`/security/approvals/${id}`, { decision });
      toast.success(`Request ${decision}`);
      load();
    } catch { toast.error("Failed to update"); }
  };

  const revokeDevice = async (id) => {
    try {
      await hotelApi.post(`/security/devices/${id}/revoke`, {});
      toast.success("Device logged out!");
      load();
    } catch { toast.error("Failed to revoke device"); }
  };

  const k = data.kpis || {};

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-orange-600" /> Anti-Theft &amp; Security
          </h2>
          <p className="text-slate-500">Cancellations, discounts, refunds, shortages, stock mismatches &amp; device control.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 gap-1">
            {[
              { id: "alerts", label: `Alerts (${k.suspiciousCount || 0})` },
              { id: "bills", label: "Bill Audits" },
              { id: "cash", label: "Cash & Stock" },
              { id: "approvals", label: `Approvals (${k.pendingApprovals || 0})` },
              { id: "devices", label: "Logins & Devices" },
            ].map((t) => (
              <button key={t.id} onClick={() => setSubView(t.id)} className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${subView === t.id ? "bg-orange-600 text-white" : "text-slate-600"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white"><p className="text-[10px] font-bold uppercase opacity-85">Suspicious Alerts</p><p className="text-2xl font-black mt-0.5">{k.suspiciousCount || 0}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Cancelled Bills</p><p className="text-2xl font-black text-rose-600 mt-0.5">{k.cancelledCount || 0}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Refunds / Disc</p><p className="text-2xl font-black text-slate-900 mt-0.5">{k.refundCount || 0} / {k.discountCount || 0}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Cash Shortages</p><p className="text-xl font-black text-rose-600 mt-0.5">{inr(k.cashShortageTotal)}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Active Devices</p><p className="text-2xl font-black text-emerald-600 mt-0.5">{k.activeDevices || 0}</p></div>
      </div>

      {/* SUSPICIOUS ALERTS & EMPLOYEE ACTIVITY */}
      {subView === "alerts" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-slate-900 flex items-center gap-1.5"><AlertTriangle className="w-4 h-4 text-rose-600" /> Suspicious Activity Alerts</h4>
            {(data.suspiciousAlerts || []).length === 0 ? <p className="text-emerald-600 py-4 font-semibold">No suspicious alerts!</p> : data.suspiciousAlerts.map((a) => (
              <div key={a.id} className="p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-900">
                <p className="font-black uppercase text-[10px]">{a.action?.replace(/_/g, " ")}</p>
                <p className="text-[11px]">{a.message}</p>
                <p className="text-[9px] opacity-75 mt-0.5">{fmt(a.createdAt)}</p>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-slate-900 flex items-center gap-1.5"><History className="w-4 h-4 text-orange-600" /> Employee Activity Logs</h4>
            {(data.employeeLogs || []).length === 0 ? <p className="text-slate-400 py-4">No activity logs yet.</p> : data.employeeLogs.slice(0, 15).map((l) => (
              <div key={l.id} className="py-2 border-b border-slate-50 flex justify-between gap-2">
                <div><p className="font-bold text-slate-900">{l.actorName || "Staff"} — {l.action}</p><p className="text-[10px] text-slate-500">{l.message}</p></div>
                <span className="text-[9px] text-slate-400 whitespace-nowrap">{fmt(l.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* BILL AUDITS: Cancellations, Refunds, Discounts, Complimentary, Reprints, Deleted */}
      {subView === "bills" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-rose-700">Bill Cancellation History ({data.cancelledBills?.length || 0})</h4>
            {(data.cancelledBills || []).map((o) => (
              <div key={o.id} className="flex justify-between py-1.5 border-b border-slate-50"><span className="font-mono font-bold">#{o.orderNumber} ({o.guestName})</span><span className="font-black text-rose-600">{inr(o.totalAmount)}</span></div>
            ))}
          </div>
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-purple-700">Refund History ({data.refundedBills?.length || 0})</h4>
            {(data.refundedBills || []).map((o) => (
              <div key={o.id} className="flex justify-between py-1.5 border-b border-slate-50"><span className="font-mono font-bold">#{o.orderNumber}</span><span className="font-black text-purple-700">{inr(o.totalAmount)}</span></div>
            ))}
          </div>
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-amber-700">Discount History ({data.discountedBills?.length || 0})</h4>
            {(data.discountedBills || []).map((o) => (
              <div key={o.id} className="flex justify-between py-1.5 border-b border-slate-50"><span className="font-mono font-bold">#{o.orderNumber}</span><span className="font-black text-amber-700">-{inr(o.discountAmount)}</span></div>
            ))}
          </div>
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-slate-900">Complimentary Items ({data.complimentaryItems?.length || 0})</h4>
            {(data.complimentaryItems || []).map((c, idx) => (
              <div key={idx} className="flex justify-between py-1.5 border-b border-slate-50"><span>{c.quantity}x {c.itemName} (#{c.orderNumber})</span><span className="text-[10px] font-bold text-slate-500">{c.staffName}</span></div>
            ))}
          </div>
        </div>
      )}

      {/* CASH SHORTAGE & STOCK MISMATCH */}
      {subView === "cash" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-rose-700">Cash Shortage Reports ({data.cashShortages?.length || 0})</h4>
            {(data.cashShortages || []).length === 0 ? <p className="text-emerald-600 py-4 font-semibold">No cash shortages detected.</p> : data.cashShortages.map((c) => (
              <div key={c.id} className="flex justify-between py-2 border-b border-slate-50">
                <span>Expected {inr(c.expectedCash)} vs Actual {inr(c.actualCash)}</span>
                <span className="font-black text-rose-600">-{inr(c.shortage)}</span>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-amber-700">Stock Mismatch Reports ({data.stockMismatches?.length || 0})</h4>
            {(data.stockMismatches || []).length === 0 ? <p className="text-emerald-600 py-4 font-semibold">All inventory matches expected usage.</p> : data.stockMismatches.map((s) => (
              <div key={s.id} className="flex justify-between py-2 border-b border-slate-50">
                <span className="font-bold">{s.name}</span>
                <span className={`font-mono font-black ${s.variance > 0 ? "text-rose-600" : "text-emerald-600"}`}>{s.variance > 0 ? "+" : ""}{s.variance} {s.unit}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* APPROVAL REQUESTS */}
      {subView === "approvals" && (
        <div className="space-y-4">
          <form onSubmit={addApproval} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select value={appForm.type} onChange={(e) => setAppForm({ ...appForm, type: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="discount">Discount Override</option>
              <option value="cancel">Bill Cancellation</option>
              <option value="refund">Refund Approval</option>
              <option value="complimentary">Complimentary Item</option>
            </select>
            <input required value={appForm.description} onChange={(e) => setAppForm({ ...appForm, description: e.target.value })} placeholder="Reason / bill details" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="number" min="0" value={appForm.amount} onChange={(e) => setAppForm({ ...appForm, amount: e.target.value })} placeholder="Amount ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">+ Log Request</button>
          </form>
          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
            {(data.approvals || []).map((a) => (
              <div key={a.id} className="p-3.5 flex items-center justify-between gap-2">
                <div><p className="font-bold text-slate-900 uppercase text-[10px]">{a.type} • {inr(a.amount)}</p><p className="text-[11px] text-slate-600">{a.description}</p></div>
                {a.status === "pending" ? (
                  <div className="flex gap-1.5">
                    <button onClick={() => decide(a.id, "approved")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"><Check className="w-3 h-3" /> Approve</button>
                    <button onClick={() => decide(a.id, "rejected")} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"><X className="w-3 h-3" /> Reject</button>
                  </div>
                ) : <span className="text-[10px] font-black uppercase text-slate-400">{a.status}</span>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LOGINS & DEVICE MANAGEMENT */}
      {subView === "devices" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-slate-900 flex items-center gap-1.5"><MonitorSmartphone className="w-4 h-4 text-orange-600" /> Connected Devices</h4>
            {(data.devices || []).map((d) => (
              <div key={d.id} className="py-2 border-b border-slate-50 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{d.device || "Browser"}</p>
                  <p className="text-[10px] text-slate-500">{d.ip} • {d.method} • {d.status}</p>
                </div>
                {d.status === "active" && (
                  <button onClick={() => revokeDevice(d.id)} className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer">
                    <LogOut className="w-3 h-3" /> Logout
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-slate-900">Login History</h4>
            {(data.loginHistory || []).slice(0, 15).map((l) => (
              <div key={l.id} className="py-2 border-b border-slate-50 flex justify-between gap-2">
                <div><p className="font-bold">{l.device || "Device"} • {l.method}</p><p className="text-[10px] text-slate-400">{l.ip}</p></div>
                <span className={`text-[9px] font-black uppercase ${l.status === "success" ? "text-emerald-600" : "text-rose-600"}`}>{l.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
