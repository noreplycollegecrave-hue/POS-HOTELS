"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  Truck,
  Plus,
  RefreshCw,
  CheckCircle2,
  PackageCheck,
  RotateCcw,
  IndianRupee,
  X,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function PurchaseSuppliersView() {
  const [subView, setSubView] = useState("orders"); // suppliers | orders | payments
  const [data, setData] = useState({ kpis: {}, suppliers: [], orders: [], payments: [] });
  const [supForm, setSupForm] = useState({ name: "", phone: "", gstNumber: "", category: "Groceries", address: "" });
  const [poForm, setPoForm] = useState({ supplierId: "", billNumber: "", itemsSummary: "", totalAmount: "" });
  const [payModal, setPayModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/purchases/overview");
      setData(res.data?.data || { kpis: {}, suppliers: [], orders: [], payments: [] });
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

  const addSupplier = async (e) => {
    e.preventDefault();
    if (!supForm.name.trim() || busy) return;
    setBusy(true);
    try {
      await hotelApi.post("/suppliers", supForm);
      setSupForm({ name: "", phone: "", gstNumber: "", category: "Groceries", address: "" });
      toast.success("Supplier added!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add supplier");
    } finally {
      setBusy(false);
    }
  };

  const addPo = async (e) => {
    e.preventDefault();
    if (!poForm.supplierId || !poForm.totalAmount || busy) return;
    setBusy(true);
    try {
      await hotelApi.post("/purchase-orders", { ...poForm, totalAmount: Number(poForm.totalAmount) });
      setPoForm({ supplierId: "", billNumber: "", itemsSummary: "", totalAmount: "" });
      toast.success("Purchase order created!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create PO");
    } finally {
      setBusy(false);
    }
  };

  const updatePo = async (id, updates) => {
    try {
      await hotelApi.patch(`/purchase-orders/${id}`, updates);
      toast.success("Purchase order updated!");
      load();
    } catch {
      toast.error("Failed to update PO");
    }
  };

  const handleReturn = (po) => {
    const amt = window.prompt(`Return amount for ${po.poNumber} (max ₹${po.totalAmount}):`, "0");
    if (!amt || Number(amt) <= 0) return;
    const reason = window.prompt("Return reason:", "Damaged / short supply") || "";
    updatePo(po.id, { returnAmount: Number(amt), returnReason: reason });
  };

  const recordPayment = async (e) => {
    e.preventDefault();
    if (!payModal || busy) return;
    setBusy(true);
    try {
      await hotelApi.post("/supplier-payments", payModal);
      toast.success("Supplier payment recorded!");
      setPayModal(null);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Payment failed");
    } finally {
      setBusy(false);
    }
  };

  const { kpis = {}, suppliers = [], orders = [], payments = [] } = data;

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-orange-600" /> Purchase &amp; Suppliers
          </h2>
          <p className="text-slate-500">Purchase orders, approvals, goods received, returns &amp; supplier ledger.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-1">
            {[
              { id: "orders", label: `POs & Bills (${orders.length})` },
              { id: "suppliers", label: `Suppliers (${suppliers.length})` },
              { id: "payments", label: `Ledger (${payments.length})` },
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

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
          <p className="text-[10px] font-bold uppercase opacity-85">Total Purchased</p>
          <p className="text-xl font-black mt-0.5">{inr(kpis.totalPurchased)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Paid to Suppliers</p>
          <p className="text-xl font-black text-emerald-700 mt-0.5">{inr(kpis.totalPaid)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Pending Dues</p>
          <p className={`text-xl font-black mt-0.5 ${(kpis.totalPending || 0) > 0 ? "text-rose-600" : "text-emerald-600"}`}>{inr(kpis.totalPending)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Active Suppliers</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{kpis.supplierCount || 0}</p>
        </div>
      </div>

      {/* PURCHASE ORDERS & BILLS */}
      {subView === "orders" && (
        <div className="space-y-4">
          <form onSubmit={addPo} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <select required value={poForm.supplierId} onChange={(e) => setPoForm({ ...poForm, supplierId: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="">Select Supplier...</option>
              {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </select>
            <input value={poForm.billNumber} onChange={(e) => setPoForm({ ...poForm, billNumber: e.target.value })} placeholder="Bill / Invoice #" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <input value={poForm.itemsSummary} onChange={(e) => setPoForm({ ...poForm, itemsSummary: e.target.value })} placeholder="Items (Milk 20L, Flour 10kg)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input required type="number" min="1" step="0.01" value={poForm.totalAmount} onChange={(e) => setPoForm({ ...poForm, totalAmount: e.target.value })} placeholder="Total Amount ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Create PO
            </button>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[780px]">
                <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-black uppercase text-slate-500">
                  <tr><th className="p-3.5">PO / Bill</th><th className="p-3.5">Supplier</th><th className="p-3.5">Items</th><th className="p-3.5">Amount</th><th className="p-3.5">Status</th><th className="p-3.5 text-right">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.length === 0 ? (
                    <tr><td colSpan={6} className="p-8 text-center text-slate-400">No purchase orders yet.</td></tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/70">
                        <td className="p-3.5 font-mono font-bold">{o.poNumber}{o.billNumber ? <p className="text-[10px] text-slate-400">Bill: {o.billNumber}</p> : null}</td>
                        <td className="p-3.5 font-bold text-slate-900">{o.supplierName}</td>
                        <td className="p-3.5 text-slate-600 max-w-[200px] truncate">{o.itemsSummary || "—"}</td>
                        <td className="p-3.5 font-black">{inr(o.totalAmount)}{o.returnAmount > 0 ? <p className="text-[10px] text-rose-600">Ret: -{inr(o.returnAmount)}</p> : null}</td>
                        <td className="p-3.5"><span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${o.status === "received" ? "bg-emerald-100 text-emerald-700" : o.status === "approved" ? "bg-blue-100 text-blue-700" : o.status === "returned" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"}`}>{o.status}</span></td>
                        <td className="p-3.5 text-right space-x-1 whitespace-nowrap">
                          {o.status === "pending" && (
                            <button onClick={() => updatePo(o.id, { status: "approved" })} className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"><CheckCircle2 className="w-3 h-3" /> Approve</button>
                          )}
                          {o.status === "approved" && (
                            <button onClick={() => updatePo(o.id, { status: "received" })} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"><PackageCheck className="w-3 h-3" /> Received</button>
                          )}
                          {["approved", "received"].includes(o.status) && (
                            <button onClick={() => handleReturn(o)} className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer"><RotateCcw className="w-3 h-3" /> Return</button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUPPLIERS */}
      {subView === "suppliers" && (
        <div className="space-y-4">
          <form onSubmit={addSupplier} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input required value={supForm.name} onChange={(e) => setSupForm({ ...supForm, name: e.target.value })} placeholder="Supplier Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
            <input value={supForm.phone} onChange={(e) => setSupForm({ ...supForm, phone: e.target.value })} placeholder="Phone" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <input value={supForm.gstNumber} onChange={(e) => setSupForm({ ...supForm, gstNumber: e.target.value.toUpperCase() })} placeholder="GSTIN" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase" />
            <input value={supForm.category} onChange={(e) => setSupForm({ ...supForm, category: e.target.value })} placeholder="Category (Dairy, Veg)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Supplier
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {suppliers.map((s) => (
              <div key={s.id} className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <div>
                  <p className="font-black text-sm text-slate-900">{s.name}</p>
                  <p className="text-[10px] text-slate-500">{s.category} • {s.phone || "—"}{s.gstNumber ? ` • ${s.gstNumber}` : ""}</p>
                </div>
                <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-50 p-2 rounded-xl text-[10px]">
                  <div><p className="text-slate-400 font-bold">Billed</p><p className="font-black">{inr(s.totalBilled)}</p></div>
                  <div><p className="text-slate-400 font-bold">Paid</p><p className="font-black text-emerald-700">{inr(s.totalPaid)}</p></div>
                  <div><p className="text-slate-400 font-bold">Due</p><p className={`font-black ${s.pendingDue > 0 ? "text-rose-600" : "text-emerald-600"}`}>{inr(s.pendingDue)}</p></div>
                </div>
                <button
                  onClick={() => setPayModal({ supplierId: s.id, supplierName: s.name, amount: s.pendingDue || "", method: "bank_transfer", referenceId: "", note: "" })}
                  className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <IndianRupee className="w-3.5 h-3.5" /> Record Payment
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SUPPLIER LEDGER / PAYMENTS */}
      {subView === "payments" && (
        <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
          {payments.length === 0 ? (
            <p className="p-10 text-center text-slate-400">No supplier payments recorded yet.</p>
          ) : (
            payments.map((p) => (
              <div key={p.id} className="p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{p.supplierName}</p>
                  <p className="text-[10px] text-slate-500 uppercase">{p.method}{p.referenceId ? ` • Ref: ${p.referenceId}` : ""}</p>
                </div>
                <div className="text-right">
                  <p className="font-black text-emerald-700">{inr(p.amount)}</p>
                  <p className="text-[10px] text-slate-400">{new Date(p.createdAt).toLocaleDateString("en-IN")}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <form onSubmit={recordPayment} className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900">Pay — {payModal.supplierName}</h4>
              <button type="button" onClick={() => setPayModal(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <input required type="number" min="1" step="0.01" value={payModal.amount} onChange={(e) => setPayModal({ ...payModal, amount: e.target.value })} placeholder="Amount ₹" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
            <select value={payModal.method} onChange={(e) => setPayModal({ ...payModal, method: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="bank_transfer">Bank Transfer / NEFT</option>
              <option value="upi">UPI</option>
              <option value="cash">Cash</option>
              <option value="cheque">Cheque</option>
            </select>
            <input value={payModal.referenceId} onChange={(e) => setPayModal({ ...payModal, referenceId: e.target.value })} placeholder="UTR / Ref ID (optional)" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
              Confirm Payment
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
