"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  ReceiptText,
  Plus,
  RefreshCw,
  Download,
  TrendingUp,
  Repeat,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function FinanceAccountingView() {
  const [subView, setSubView] = useState("pnl"); // pnl | entries | reconciliation | ledgers
  const [data, setData] = useState({ summary: {}, byPayment: {}, expenses: [], extraIncomeList: [], customerLedger: [], supplierLedger: [] });
  const [form, setForm] = useState({ entryType: "expense", category: "rent", amount: "", note: "", isRecurring: false, frequency: "monthly" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/finance/overview");
      setData(res.data?.data || { summary: {}, byPayment: {}, expenses: [], extraIncomeList: [], customerLedger: [], supplierLedger: [] });
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const addEntry = async (e) => {
    e.preventDefault();
    if (!form.amount || busy) return;
    setBusy(true);
    try {
      await hotelApi.post("/finance/entries", { ...form, amount: Number(form.amount) });
      setForm({ ...form, amount: "", note: "" });
      toast.success("Finance entry recorded!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save entry");
    } finally {
      setBusy(false);
    }
  };

  const exportTallyCsv = () => {
    const s = data.summary || {};
    const rows = [
      ["Type", "Category", "Amount", "Date", "Note"],
      ["INCOME", "Sales Revenue", s.salesRevenue || 0, new Date().toISOString().slice(0, 10), "POS Orders"],
      ...(data.extraIncomeList || []).map((i) => ["INCOME", i.category, i.amount, i.date, i.note]),
      ...(data.expenses || []).map((x) => ["EXPENSE", x.category, x.amount, x.date, x.note]),
      ["EXPENSE", "Purchase Orders", s.purchaseExpenses || 0, new Date().toISOString().slice(0, 10), "Auto-synced"],
      ["EXPENSE", "Payroll Salaries", s.totalSalaries || 0, new Date().toISOString().slice(0, 10), "Auto-synced"],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tally-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Tally export downloaded!");
  };

  const s = data.summary || {};

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <ReceiptText className="w-5 h-5 text-orange-600" /> Finance &amp; Accounting
          </h2>
          <p className="text-slate-500">P&amp;L, cash flow, rent/electricity/salaries, GST, ledgers &amp; Tally export.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 gap-1">
            {[
              { id: "pnl", label: "P&L & GST" },
              { id: "entries", label: "Income / Expenses" },
              { id: "reconciliation", label: "Reconciliation" },
              { id: "ledgers", label: "Ledgers" },
            ].map((t) => (
              <button key={t.id} onClick={() => setSubView(t.id)} className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${subView === t.id ? "bg-orange-600 text-white" : "text-slate-600"}`}>
                {t.label}
              </button>
            ))}
          </div>
          <button onClick={exportTallyCsv} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5 text-orange-600" /> Tally Export
          </button>
          <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
          <p className="text-[10px] font-bold uppercase opacity-85">Total Income</p>
          <p className="text-xl font-black mt-0.5">{inr(s.totalIncome)}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total Expenses</p>
          <p className="text-xl font-black text-rose-600 mt-0.5">{inr(s.totalExpenses)}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Net Profit / Cash Flow</p>
          <p className={`text-xl font-black mt-0.5 ${(s.netProfit || 0) >= 0 ? "text-emerald-700" : "text-rose-600"}`}>{inr(s.netProfit)}</p>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total GST</p>
          <p className="text-xl font-black text-blue-700 mt-0.5">{inr(s.totalGst)}</p>
        </div>
      </div>

      {/* P&L & GST */}
      {subView === "pnl" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h3 className="font-black text-slate-900 flex items-center gap-1.5"><TrendingUp className="w-4 h-4 text-orange-600" /> Profit &amp; Loss Breakdown</h3>
            {[
              ["POS Sales Revenue", s.salesRevenue, "text-emerald-700"],
              ["Extra Income", s.extraIncome, "text-emerald-700"],
              ["Rent", -Number(s.rentTotal || 0), "text-rose-600"],
              ["Electricity", -Number(s.electricityTotal || 0), "text-rose-600"],
              ["Salaries & Payroll", -Number(s.totalSalaries || 0), "text-rose-600"],
              ["Purchase Expenses", -Number(s.purchaseExpenses || 0), "text-rose-600"],
              ["Other Expenses", -Number(s.otherExpenses || 0), "text-rose-600"],
            ].map(([label, val, cls]) => (
              <div key={label} className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="font-semibold text-slate-700">{label}</span>
                <span className={`font-mono font-black ${cls}`}>{inr(val)}</span>
              </div>
            ))}
            <div className="flex justify-between pt-2 text-sm font-black">
              <span>Net Cash Flow</span>
              <span className={(s.cashFlow || 0) >= 0 ? "text-emerald-700" : "text-rose-600"}>{inr(s.cashFlow)}</span>
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h3 className="font-black text-slate-900">GST Summary &amp; Settlements</h3>
            <div className="flex justify-between py-1.5 border-b border-slate-50"><span>Taxable Value</span><b className="font-mono">{inr(s.taxableValue)}</b></div>
            <div className="flex justify-between py-1.5 border-b border-slate-50"><span>CGST (50%)</span><b className="font-mono">{inr(s.cgst)}</b></div>
            <div className="flex justify-between py-1.5 border-b border-slate-50"><span>SGST (50%)</span><b className="font-mono">{inr(s.sgst)}</b></div>
            <div className="flex justify-between py-1.5 border-b border-slate-50"><span>Settled / Paid Orders</span><b className="font-mono text-emerald-700">{inr(s.paidTotal)}</b></div>
            <div className="flex justify-between py-1.5"><span>Pending Settlements</span><b className="font-mono text-amber-700">{inr(s.pendingTotal)}</b></div>
          </div>
        </div>
      )}

      {/* INCOME & EXPENSE ENTRY */}
      {subView === "entries" && (
        <div className="space-y-4">
          <form onSubmit={addEntry} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              <select value={form.entryType} onChange={(e) => setForm({ ...form, entryType: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                <option value="expense">Expense (-)</option>
                <option value="income">Income (+)</option>
              </select>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                <option value="rent">Rent</option>
                <option value="electricity">Electricity</option>
                <option value="salaries">Salaries</option>
                <option value="gas">Gas / Water</option>
                <option value="maintenance">Maintenance</option>
                <option value="marketing">Marketing</option>
                <option value="catering">Catering Income</option>
                <option value="other">Other</option>
              </select>
              <input required type="number" min="1" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="Amount ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Note / vendor" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <button type="submit" disabled={busy} className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Plus className="w-3.5 h-3.5" /> Record
              </button>
            </div>
            <label className="inline-flex items-center gap-2 font-bold text-slate-600 cursor-pointer">
              <input type="checkbox" checked={form.isRecurring} onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })} className="accent-orange-600" />
              <Repeat className="w-3.5 h-3.5 text-orange-500" /> Recurring Expense ({form.frequency})
            </label>
          </form>

          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
            {(data.expenses || []).map((x) => (
              <div key={x.id} className="p-3.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-slate-900 capitalize">{x.category} {x.isRecurring && <span className="text-[9px] bg-orange-50 text-orange-700 px-1.5 py-0.5 rounded font-black ml-1">RECURRING</span>}</p>
                  <p className="text-[10px] text-slate-500">{x.note || x.date}</p>
                </div>
                <span className="font-black text-rose-600">-{inr(x.amount)}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PAYMENT RECONCILIATION */}
      {subView === "reconciliation" && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {Object.entries(data.byPayment || {}).map(([method, amt]) => (
            <div key={method} className="p-4 rounded-2xl bg-white border border-slate-200 text-center">
              <p className="text-[10px] font-black uppercase text-slate-400">{method.replace("_", " ")}</p>
              <p className="text-lg font-black text-slate-900 mt-1">{inr(amt)}</p>
            </div>
          ))}
        </div>
      )}

      {/* CUSTOMER & SUPPLIER LEDGERS */}
      {subView === "ledgers" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-slate-900">Customer Ledger (Receivables)</h4>
            {(data.customerLedger || []).map((c) => (
              <div key={c.id} className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="font-bold">{c.name} <span className="text-slate-400 font-normal">{c.phone}</span></span>
                <span className={c.outstanding > 0 ? "font-black text-rose-600" : "text-emerald-600 font-bold"}>{inr(c.outstanding)}</span>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
            <h4 className="font-black text-slate-900">Supplier Ledger (Payables)</h4>
            {(data.supplierLedger || []).map((sp) => (
              <div key={sp.id} className="flex justify-between py-1.5 border-b border-slate-50">
                <span className="font-bold">{sp.name}</span>
                <span className={sp.pending > 0 ? "font-black text-rose-600" : "text-emerald-600 font-bold"}>{inr(sp.pending)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
