"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import {
  Boxes,
  Plus,
  AlertTriangle,
  RefreshCw,
  ClipboardCheck,
  History,
  X,
  ArrowUpDown,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const MOVEMENT_TYPES = [
  { id: "in", label: "Stock In (+)" },
  { id: "out", label: "Stock Out (-)" },
  { id: "adjustment", label: "Stock Adjustment (+/-)" },
  { id: "wastage", label: "Wastage" },
  { id: "damaged", label: "Damaged Stock" },
  { id: "staff_consumption", label: "Staff Consumption" },
  { id: "transfer", label: "Stock Transfer" },
  { id: "physical_count", label: "Physical Verification" },
];

export default function InventoryManagementView() {
  const [subView, setSubView] = useState("stock"); // stock | audit
  const [items, setItems] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [form, setForm] = useState({
    name: "",
    unit: "kg",
    currentStock: "",
    minStock: "5",
    unitCost: "",
    batchNumber: "",
    expiryDate: "",
  });
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [iRes, aRes] = await Promise.allSettled([
        hotelApi.get("/inventory"),
        hotelApi.get("/audit"),
      ]);
      if (iRes.status === "fulfilled") setItems(iRes.value.data?.data?.items || []);
      if (aRes.status === "fulfilled") {
        const logs = aRes.value.data?.data?.logs || [];
        setAuditLogs(logs.filter((l) => String(l.action || "").startsWith("INVENTORY")));
      }
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) {
        load();
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [load]);

  const addItem = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      await hotelApi.post("/inventory", {
        ...form,
        currentStock: Number(form.currentStock || 0),
        minStock: Number(form.minStock || 5),
        unitCost: Number(form.unitCost || 0),
      });
      setForm({ name: "", unit: "kg", currentStock: "", minStock: "5", unitCost: "", batchNumber: "", expiryDate: "" });
      toast.success("Raw material added!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add item");
    } finally {
      setBusy(false);
    }
  };

  const submitMovement = async (e) => {
    e.preventDefault();
    if (!modal || busy) return;
    setBusy(true);
    try {
      await hotelApi.patch(`/inventory/${modal.item.id}`, {
        type: modal.type,
        quantity: Number(modal.quantity),
        reason: modal.reason,
        targetBranch: modal.targetBranch,
        batchNumber: modal.batchNumber,
        expiryDate: modal.expiryDate,
      });
      toast.success("Stock updated & logged in audit!");
      setModal(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update stock");
    } finally {
      setBusy(false);
    }
  };

  const kpis = useMemo(() => {
    const now = Date.now();
    const weekMs = 7 * 86400000;
    let valuation = 0;
    let lowCount = 0;
    let expiringCount = 0;
    let wastageCount = 0;

    items.forEach((i) => {
      valuation += Number(i.currentStock || 0) * Number(i.unitCost || 0);
      if (Number(i.currentStock || 0) <= Number(i.minStock || 0)) lowCount++;
      wastageCount += Number(i.wastageTotal || 0);
      if (i.expiryDate) {
        const expMs = new Date(i.expiryDate).getTime();
        if (expMs - now <= weekMs) expiringCount++;
      }
    });

    return { valuation, lowCount, expiringCount, wastageCount };
  }, [items]);

  const expiryBadge = (expiryDate) => {
    if (!expiryDate) return null;
    const days = Math.ceil((new Date(expiryDate).getTime() - Date.now()) / 86400000);
    if (days < 0) return <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-black">EXPIRED</span>;
    if (days <= 7) return <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-black">Exp {days}d</span>;
    return <span className="text-[10px] text-slate-400">Exp: {expiryDate}</span>;
  };

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Boxes className="w-5 h-5 text-orange-600" /> Inventory Management
          </h2>
          <p className="text-slate-500">Opening/closing stock, batches, expiry, wastage, transfer &amp; live valuation.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-1">
            <button onClick={() => setSubView("stock")} className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${subView === "stock" ? "bg-orange-600 text-white" : "text-slate-600"}`}>
              Stock &amp; Batches
            </button>
            <button onClick={() => setSubView("audit")} className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer inline-flex items-center gap-1 ${subView === "audit" ? "bg-orange-600 text-white" : "text-slate-600"}`}>
              <History className="w-3.5 h-3.5" /> Stock Audit
            </button>
          </div>
          <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
          <p className="text-[10px] font-bold uppercase opacity-85">Inventory Valuation</p>
          <p className="text-xl font-black mt-0.5">{inr(kpis.valuation)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Low Stock Alerts</p>
          <p className={`text-xl font-black mt-0.5 ${kpis.lowCount > 0 ? "text-amber-600" : "text-emerald-600"}`}>{kpis.lowCount}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Expiring (7d / Past)</p>
          <p className={`text-xl font-black mt-0.5 ${kpis.expiringCount > 0 ? "text-rose-600" : "text-emerald-600"}`}>{kpis.expiringCount}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total Wastage Units</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{Math.round(kpis.wastageCount * 100) / 100}</p>
        </div>
      </div>

      {subView === "stock" ? (
        <>
          {/* Add Raw Material Form */}
          <form onSubmit={addItem} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Material name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl col-span-2" />
            <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="kg">kg</option>
              <option value="ltr">ltr</option>
              <option value="pcs">pcs</option>
              <option value="pkt">pkt</option>
              <option value="g">g</option>
            </select>
            <input type="number" step="0.01" min="0" value={form.currentStock} onChange={(e) => setForm({ ...form, currentStock: e.target.value })} placeholder="Opening" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="number" step="0.01" min="0" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: e.target.value })} placeholder="Cost ₹/unit" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={form.batchNumber} onChange={(e) => setForm({ ...form, batchNumber: e.target.value })} placeholder="Batch #" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" disabled={busy} className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          {/* Stock Table */}
          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Raw Material &amp; Batch</th>
                    <th className="py-3 px-4">Open / Close</th>
                    <th className="py-3 px-4">Current Stock</th>
                    <th className="py-3 px-4">Valuation</th>
                    <th className="py-3 px-4">Expiry</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.length === 0 ? (
                    <tr><td colSpan={6} className="py-10 text-center text-slate-400">No raw materials added yet.</td></tr>
                  ) : (
                    items.map((i) => {
                      const isLow = Number(i.currentStock || 0) <= Number(i.minStock || 0);
                      const val = Number(i.currentStock || 0) * Number(i.unitCost || 0);
                      return (
                        <tr key={i.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <p className="font-black text-slate-900 flex items-center gap-1.5">
                              {i.name}
                              {isLow && <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono">
                              {i.batchNumber ? `Batch: ${i.batchNumber} • ` : ""}Min: {i.minStock} {i.unit}
                            </p>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-600">
                            {i.openingStock ?? 0} / {i.closingStock ?? i.currentStock ?? 0}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-lg font-mono font-black ${isLow ? "bg-amber-100 text-amber-800" : "bg-emerald-50 text-emerald-700"}`}>
                              {i.currentStock} {i.unit}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-bold">{inr(val)}</td>
                          <td className="py-3 px-4">{expiryBadge(i.expiryDate) || "—"}</td>
                          <td className="py-3 px-4 text-right space-x-1 whitespace-nowrap">
                            <button
                              onClick={() => setModal({ item: i, type: "in", quantity: "", reason: "", targetBranch: "", batchNumber: i.batchNumber || "", expiryDate: i.expiryDate || "" })}
                              className="px-2.5 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowUpDown className="w-3 h-3" /> Update Stock
                            </button>
                            <button
                              onClick={() => setModal({ item: i, type: "physical_count", quantity: String(i.currentStock || 0), reason: "", targetBranch: "", batchNumber: i.batchNumber || "", expiryDate: i.expiryDate || "" })}
                              className="px-2 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] cursor-pointer"
                              title="Physical Count"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* STOCK AUDIT LOG */
        <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
          {auditLogs.length === 0 ? (
            <p className="p-10 text-center text-slate-400">No inventory audit entries yet.</p>
          ) : (
            auditLogs.map((l) => (
              <div key={l.id} className="p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{l.action?.replace(/_/g, " ")}</p>
                  <p className="text-[11px] text-slate-600">{l.message}</p>
                </div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap">
                  {l.createdAt ? new Date(l.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" }) : ""}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Stock Movement Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <form onSubmit={submitMovement} className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900">{modal.item.name}</h4>
              <button type="button" onClick={() => setModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <select value={modal.type} onChange={(e) => setModal({ ...modal, type: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              {MOVEMENT_TYPES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
            </select>
            <input required type="number" step="0.01" value={modal.quantity} onChange={(e) => setModal({ ...modal, quantity: e.target.value })} placeholder={modal.type === "physical_count" ? "Actual counted qty" : "Quantity"} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            {modal.type === "transfer" && (
              <input value={modal.targetBranch} onChange={(e) => setModal({ ...modal, targetBranch: e.target.value })} placeholder="Destination branch / outlet" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            )}
            <div className="grid grid-cols-2 gap-2">
              <input value={modal.batchNumber} onChange={(e) => setModal({ ...modal, batchNumber: e.target.value })} placeholder="Batch #" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
              <input type="date" value={modal.expiryDate} onChange={(e) => setModal({ ...modal, expiryDate: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            </div>
            <input value={modal.reason} onChange={(e) => setModal({ ...modal, reason: e.target.value })} placeholder="Reason / note (optional)" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
              {busy ? "Updating..." : "Save Stock Movement"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
