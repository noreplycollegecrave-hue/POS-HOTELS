"use client";

import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, ShieldAlert, ArrowDownCircle, ArrowUpCircle, Banknote } from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";

const TABLE_STATUS_META = {
  available: { label: "Available", cls: "bg-emerald-50 border-emerald-300 text-emerald-800", dot: "bg-emerald-500" },
  occupied: { label: "Occupied", cls: "bg-rose-50 border-rose-300 text-rose-800", dot: "bg-rose-500" },
  reserved: { label: "Reserved", cls: "bg-amber-50 border-amber-300 text-amber-800", dot: "bg-amber-500" },
  food_served: { label: "Food Served", cls: "bg-blue-50 border-blue-300 text-blue-800", dot: "bg-blue-500" },
  bill_requested: { label: "Bill Requested", cls: "bg-purple-50 border-purple-300 text-purple-800", dot: "bg-purple-500" },
  cleaning: { label: "Cleaning", cls: "bg-orange-50 border-orange-300 text-orange-800", dot: "bg-orange-500" },
  out_of_service: { label: "Out of Service", cls: "bg-slate-200 border-slate-400 text-slate-800", dot: "bg-slate-700" },
};

export function TablesFloorView() {
  const [tables, setTables] = useState([]);
  const [form, setForm] = useState({ label: "", capacity: 4, floor: "Ground Floor", section: "Indoor" });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/tables");
      setTables(res.data?.data?.tables || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/tables", form);
      setForm({ ...form, label: "" });
      toast.success("Table added");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add table");
    }
  };

  const setStatus = async (id, status) => {
    try {
      await hotelApi.patch(`/tables/${id}`, { status });
      load();
    } catch {
      toast.error("Update failed");
    }
  };

  const remove = async (id) => {
    try {
      await hotelApi.delete(`/tables/${id}`);
      load();
    } catch {}
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-slate-900">Tables & Visual Floor Management</h2>
        <p className="text-xs text-slate-500">Live color-coded table status across floors and indoor/outdoor sections.</p>
      </div>

      <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
        <input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Table (e.g. T-01)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <input type="number" min={1} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} placeholder="Seats" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <input value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} placeholder="Floor" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
          <option>Indoor</option><option>Outdoor</option><option>AC Section</option><option>Non-AC</option><option>Rooftop</option>
        </select>
        <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold flex items-center justify-center gap-1 cursor-pointer">
          <Plus className="w-4 h-4" /> Add Table
        </button>
      </form>

      <div className="flex flex-wrap gap-2 text-[10px] font-bold">
        {Object.entries(TABLE_STATUS_META).map(([k, v]) => (
          <span key={k} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-slate-200">
            <span className={`w-2 h-2 rounded-full ${v.dot}`} /> {v.label}
          </span>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        {tables.map((t) => {
          const meta = TABLE_STATUS_META[t.status] || TABLE_STATUS_META.available;
          return (
            <div key={t.id} className={`p-4 rounded-2xl border-2 space-y-2.5 ${meta.cls}`}>
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-black">{t.label}</h3>
                  <p className="text-[10px] font-bold opacity-75">{t.capacity} seats • {t.section}</p>
                </div>
                <button onClick={() => remove(t.id)} className="opacity-40 hover:opacity-100 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
              </div>
              <select value={t.status} onChange={(e) => setStatus(t.id, e.target.value)} className="w-full px-2 py-1.5 rounded-lg bg-white/80 text-[11px] font-bold border border-black/10">
                {Object.entries(TABLE_STATUS_META).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
          );
        })}
        {tables.length === 0 && <p className="col-span-full p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">No tables added yet.</p>}
      </div>
    </div>
  );
}

export function InventoryView() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState({ name: "", unit: "kg", currentStock: "", minStock: 5, unitCost: "" });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/inventory");
      setItems(res.data?.data?.items || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/inventory", form);
      setForm({ name: "", unit: "kg", currentStock: "", minStock: 5, unitCost: "" });
      toast.success("Raw material added");
      load();
    } catch { toast.error("Failed to add"); }
  };

  const adjust = async (id, type) => {
    const qty = window.prompt(`Enter quantity for stock ${type.toUpperCase()}:`);
    if (!qty || Number(qty) <= 0) return;
    try {
      await hotelApi.patch(`/inventory/${id}`, { type, quantity: Number(qty) });
      toast.success("Stock updated");
      load();
    } catch { toast.error("Update failed"); }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-black text-slate-900">Inventory & Wastage Control</h2>
        <p className="text-xs text-slate-500">Track raw materials, stock in/out, low stock alerts & wastage logs.</p>
      </div>
      <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs">
        <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Material (e.g. Milk)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl sm:col-span-2" />
        <select value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
          <option>kg</option><option>g</option><option>L</option><option>ml</option><option>pcs</option>
        </select>
        <input type="number" step="0.01" value={form.currentStock} onChange={(e) => setForm({ ...form, currentStock: e.target.value })} placeholder="Current" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <input type="number" step="0.01" value={form.minStock} onChange={(e) => setForm({ ...form, minStock: e.target.value })} placeholder="Min alert" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <button type="submit" className="px-3 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">+ Add</button>
      </form>
      <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 text-xs">
        {items.map((it) => {
          const low = Number(it.currentStock || 0) <= Number(it.minStock || 0);
          return (
            <div key={it.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-bold text-slate-900">{it.name} {low && <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-100 text-rose-700 text-[9px] font-black uppercase">Low Stock</span>}</p>
                <p className="text-slate-500">Current: <b>{it.currentStock} {it.unit}</b> • Min: {it.minStock} {it.unit} • Wastage: {it.wastageTotal || 0} {it.unit}</p>
              </div>
              <div className="flex gap-1.5">
                <button onClick={() => adjust(it.id, "in")} className="px-2.5 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 font-bold flex items-center gap-1 cursor-pointer"><ArrowUpCircle className="w-3.5 h-3.5" /> In</button>
                <button onClick={() => adjust(it.id, "out")} className="px-2.5 py-1.5 rounded-lg bg-slate-100 text-slate-700 font-bold flex items-center gap-1 cursor-pointer"><ArrowDownCircle className="w-3.5 h-3.5" /> Out</button>
                <button onClick={() => adjust(it.id, "wastage")} className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-bold cursor-pointer">Wastage</button>
              </div>
            </div>
          );
        })}
        {items.length === 0 && <p className="p-8 text-center text-slate-400">No raw materials added yet.</p>}
      </div>
    </div>
  );
}

export function ExpensesView() {
  const [expenses, setExpenses] = useState([]);
  const [form, setForm] = useState({ title: "", category: "Raw Material", amount: "", paymentMode: "cash" });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/expenses");
      setExpenses(res.data?.data?.expenses || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const handleAdd = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/expenses", form);
      setForm({ ...form, title: "", amount: "" });
      toast.success("Expense recorded");
      load();
    } catch { toast.error("Failed to record expense"); }
  };

  const total = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">Expenses & Accounting</h2>
          <p className="text-xs text-slate-500">Track rent, electricity, gas, salaries, raw materials & misc costs.</p>
        </div>
        <div className="px-4 py-2 rounded-2xl bg-white border border-slate-200 text-xs font-bold">Total: <span className="text-rose-600 font-black">₹{total}</span></div>
      </div>
      <form onSubmit={handleAdd} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
        <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Expense title" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl sm:col-span-2" />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
          <option>Raw Material</option><option>Rent</option><option>Electricity</option><option>Gas</option><option>Salary</option><option>Maintenance</option><option>Marketing</option><option>Miscellaneous</option>
        </select>
        <input required type="number" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount (₹)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
        <button type="submit" className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">+ Record</button>
      </form>
      <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 text-xs">
        {expenses.map((e) => (
          <div key={e.id} className="p-4 flex items-center justify-between">
            <div><p className="font-bold text-slate-900">{e.title}</p><p className="text-slate-500">{e.category} • {e.date} • {e.paymentMode.toUpperCase()}</p></div>
            <span className="font-black text-rose-600">₹{e.amount}</span>
          </div>
        ))}
        {expenses.length === 0 && <p className="p-8 text-center text-slate-400">No expenses logged yet.</p>}
      </div>
    </div>
  );
}

export function ShiftsView() {
  const [shifts, setShifts] = useState([]);
  const [openingCash, setOpeningCash] = useState("1000");

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/shifts");
      setShifts(res.data?.data?.shifts || []);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const openShift = async () => {
    try {
      await hotelApi.post("/shifts/open", { openingCash: Number(openingCash) || 0 });
      toast.success("Shift started");
      load();
    } catch { toast.error("Failed to start shift"); }
  };

  const cashEntry = async (id, type) => {
    const amt = window.prompt(`Cash ${type.toUpperCase()} amount (₹):`);
    if (!amt || Number(amt) <= 0) return;
    const reason = window.prompt("Reason (optional):") || "";
    try {
      await hotelApi.post(`/shifts/${id}/cash`, { type, amount: Number(amt), reason });
      toast.success("Cash entry recorded");
      load();
    } catch { toast.error("Failed"); }
  };

  const closeShift = async (id, expected) => {
    const actual = window.prompt(`Enter ACTUAL counted cash in drawer (Expected ₹${expected}):`, String(expected));
    if (actual === null) return;
    try {
      await hotelApi.post(`/shifts/${id}/close`, { actualCash: Number(actual) });
      toast.success("Shift closed & reconciled");
      load();
    } catch { toast.error("Failed to close shift"); }
  };

  const active = shifts.find((s) => s.status === "open");

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-black text-slate-900">Cash Drawer & Shift Reconciliation</h2>
      {!active ? (
        <div className="p-5 rounded-3xl bg-white border border-slate-200 flex flex-wrap items-center gap-3 text-xs">
          <Banknote className="w-5 h-5 text-emerald-600" />
          <input type="number" min="0" value={openingCash} onChange={(e) => setOpeningCash(e.target.value)} placeholder="Opening cash (₹)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl w-44" />
          <button onClick={openShift} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">Start New Shift</button>
        </div>
      ) : (
        <div className="p-5 rounded-3xl bg-emerald-50 border border-emerald-200 space-y-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-black uppercase text-emerald-700">Active Shift</p>
              <p className="text-lg font-black text-slate-900">Expected Cash: ₹{active.expectedCash}</p>
              <p className="text-slate-600">Opening: ₹{active.openingCash} • In: ₹{active.cashIn} • Out: ₹{active.cashOut}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => cashEntry(active.id, "in")} className="px-3 py-2 rounded-xl bg-white border border-emerald-200 font-bold text-emerald-700 cursor-pointer">+ Cash In</button>
              <button onClick={() => cashEntry(active.id, "out")} className="px-3 py-2 rounded-xl bg-white border border-rose-200 font-bold text-rose-700 cursor-pointer">- Cash Out</button>
              <button onClick={() => closeShift(active.id, active.expectedCash)} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">Close & Reconcile</button>
            </div>
          </div>
        </div>
      )}
      <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 text-xs">
        {shifts.map((s) => (
          <div key={s.id} className="p-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-slate-900">{s.cashierName} <span className={`ml-1.5 px-2 py-0.5 rounded-full text-[9px] uppercase font-black ${s.status === "open" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>{s.status}</span></p>
              <p className="text-slate-500">Expected: ₹{s.expectedCash}{s.actualCash !== null ? ` • Actual: ₹${s.actualCash}` : ""}</p>
            </div>
            {s.variance !== null && (
              <span className={`font-black ${s.variance < 0 ? "text-rose-600" : "text-emerald-600"}`}>
                {s.variance < 0 ? `Shortage ₹${Math.abs(s.variance)}` : s.variance > 0 ? `Excess ₹${s.variance}` : "Matched ✓"}
              </span>
            )}
          </div>
        ))}
        {shifts.length === 0 && <p className="p-8 text-center text-slate-400">No shifts recorded yet.</p>}
      </div>
    </div>
  );
}

export function CustomersCrmView() {
  const [customers, setCustomers] = useState([]);
  useEffect(() => {
    hotelApi.get("/customers").then((r) => setCustomers(r.data?.data?.customers || [])).catch(() => {});
  }, []);
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-black text-slate-900">Customer CRM & Credit Ledger</h2>
      <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 text-xs">
        {customers.map((c, idx) => (
          <div key={idx} className="p-4 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-900">{c.name}</p>
              <p className="text-slate-500">{c.orders} orders{c.phone ? ` • ${c.phone}` : ""}</p>
            </div>
            <div className="text-right">
              <p className="font-black text-slate-900">₹{Math.round(c.totalSpent)}</p>
              {c.creditDue > 0 && <p className="text-[10px] font-bold text-rose-600">Due: ₹{Math.round(c.creditDue)}</p>}
            </div>
          </div>
        ))}
        {customers.length === 0 && <p className="p-8 text-center text-slate-400">Customers appear automatically from orders.</p>}
      </div>
    </div>
  );
}

export function AuditTrailView() {
  const [logs, setLogs] = useState([]);
  useEffect(() => {
    hotelApi.get("/audit").then((r) => setLogs(r.data?.data?.logs || [])).catch(() => {});
  }, []);
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-rose-600" /> Anti-Theft & Audit Trail
        </h2>
        <p className="text-xs text-slate-500">Non-editable log of cancelled bills, cash shortages, and inventory wastage.</p>
      </div>
      <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100 text-xs">
        {logs.map((l) => (
          <div key={l.id} className="p-4 flex items-start justify-between gap-3">
            <div>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${l.severity === "warning" ? "bg-amber-100 text-amber-800" : "bg-blue-100 text-blue-800"}`}>{l.action?.replace(/_/g, " ")}</span>
              <p className="font-bold text-slate-900 mt-1">{l.message}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">By {l.actorName} • {new Date(l.createdAt).toLocaleString("en-IN")}</p>
            </div>
          </div>
        ))}
        {logs.length === 0 && <p className="p-8 text-center text-slate-400">No audit events recorded yet.</p>}
      </div>
    </div>
  );
}
