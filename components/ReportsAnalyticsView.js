"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import { BarChart3, RefreshCw, Download, Printer } from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const exportCsv = (filename, headers, rows) => {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  toast.success("Excel / CSV exported!");
};

const TABS = [
  { id: "sales", label: "Daily & Monthly" },
  { id: "items", label: "Products & Categories" },
  { id: "team", label: "Staff / Cashier / Payment" },
  { id: "ops", label: "Inventory / Wastage / Purchase" },
  { id: "finance", label: "Expense / Profit / GST" },
  { id: "more", label: "Customer / Kitchen / Disc / Refund" },
  { id: "outlets", label: "Outlets" },
];

export default function ReportsAnalyticsView() {
  const [tab, setTab] = useState("sales");
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/reports/full");
      setData(res.data?.data || null);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const s = data?.summary || {};

  const handleExport = () => {
    if (!data) return;
    exportCsv(
      `pos-full-report-${new Date().toISOString().slice(0, 10)}.csv`,
      ["ReportType", "Name", "CountOrQty", "Amount"],
      [
        ...(data.dailySales || []).map((r) => ["Daily Sales", r.key, r.orders, r.revenue]),
        ...(data.productReport || []).map((r) => ["Product", r.key, r.qty, r.revenue]),
        ...(data.categoryReport || []).map((r) => ["Category", r.key, r.qty, r.revenue]),
        ...(data.staffReport || []).map((r) => ["Staff/Cashier", r.key, r.orders, r.revenue]),
        ...(data.paymentReport || []).map((r) => ["Payment", r.key, r.orders, r.revenue]),
        ...(data.wastageReport || []).map((r) => ["Wastage", r.name, r.wastageTotal, r.valuation]),
        ["Summary", "Total GST", "", s.totalGst],
        ["Summary", "Total Discounts", "", s.totalDiscounts],
        ["Summary", "Total Refunds", "", s.totalRefunds],
        ["Summary", "Net Profit", "", s.netProfit],
      ]
    );
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-orange-600" /> Reports &amp; Analytics
          </h2>
          <p className="text-slate-500">19 live business reports with Excel/CSV &amp; Print-to-PDF export.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={handleExport} className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Excel / CSV
          </button>
          <button onClick={() => window.print()} className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <Printer className="w-3.5 h-3.5 text-orange-600" /> PDF / Print
          </button>
          <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white"><p className="text-[10px] font-bold uppercase opacity-85">Total Revenue</p><p className="text-xl font-black mt-0.5">{inr(s.totalRevenue)}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Net Profit</p><p className={`text-xl font-black mt-0.5 ${(s.netProfit || 0) >= 0 ? "text-emerald-700" : "text-rose-600"}`}>{inr(s.netProfit)}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">GST Collected</p><p className="text-xl font-black text-blue-700 mt-0.5">{inr(s.totalGst)}</p></div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200"><p className="text-[10px] font-bold uppercase text-slate-400">Disc / Refunds</p><p className="text-base font-black text-rose-600 mt-1">{inr(s.totalDiscounts)} / {inr(s.totalRefunds)}</p></div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${tab === t.id ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
            {t.label}
          </button>
        ))}
      </div>

      {!data ? (
        <p className="p-10 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">Loading live analytics...</p>
      ) : (
        <>
          {tab === "sales" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ReportTable title="Daily Sales Report" rows={data.dailySales} col2="Orders" />
              <ReportTable title="Monthly Sales Report" rows={data.monthlySales} col2="Orders" />
            </div>
          )}

          {tab === "items" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ReportTable title="Product-wise Report" rows={data.productReport} col2="Qty" qtyKey="qty" />
              <ReportTable title="Category-wise Report" rows={data.categoryReport} col2="Qty" qtyKey="qty" />
            </div>
          )}

          {tab === "team" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <ReportTable title="Employee / Cashier-wise Report" rows={data.staffReport} col2="Orders" />
              <ReportTable title="Payment-wise Report" rows={data.paymentReport} col2="Orders" />
            </div>
          )}

          {tab === "ops" && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-slate-900">Inventory Report</h4>
                {(data.inventoryReport || []).map((i) => <div key={i.name} className="flex justify-between py-1 border-b border-slate-50"><span>{i.name} ({i.currentStock} {i.unit})</span><b>{inr(i.valuation)}</b></div>)}
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-rose-700">Wastage Report</h4>
                {(data.wastageReport || []).length === 0 ? <p className="text-emerald-600">No wastage logged.</p> : data.wastageReport.map((i) => <div key={i.name} className="flex justify-between py-1 border-b border-slate-50"><span>{i.name}</span><b className="text-rose-600">{i.wastageTotal} {i.unit}</b></div>)}
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-slate-900">Purchase Report</h4>
                {(data.purchaseList || []).map((p, i) => <div key={i} className="flex justify-between py-1 border-b border-slate-50"><span>{p.poNumber} ({p.supplierName})</span><b>{inr(p.amount)}</b></div>)}
              </div>
            </div>
          )}

          {tab === "finance" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-slate-900">Expense Report</h4>
                {(data.expensesList || []).map((e, i) => <div key={i} className="flex justify-between py-1 border-b border-slate-50"><span className="capitalize">{e.category}</span><b className="text-rose-600">{inr(e.amount)}</b></div>)}
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-slate-900">Profit &amp; GST Report</h4>
                <div className="flex justify-between py-1 border-b border-slate-50"><span>Revenue</span><b className="text-emerald-700">{inr(s.totalRevenue)}</b></div>
                <div className="flex justify-between py-1 border-b border-slate-50"><span>Expenses</span><b className="text-rose-600">-{inr(s.totalExpenses)}</b></div>
                <div className="flex justify-between py-1 border-b border-slate-50"><span>Purchases</span><b className="text-rose-600">-{inr(s.totalPurchases)}</b></div>
                <div className="flex justify-between py-1 border-b border-slate-50"><span>Total GST</span><b className="text-blue-700">{inr(s.totalGst)}</b></div>
                <div className="flex justify-between pt-2 text-sm font-black"><span>Net Profit</span><span>{inr(s.netProfit)}</span></div>
              </div>
            </div>
          )}

          {tab === "more" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-slate-900">Kitchen Report</h4>
                <p>Completed: <b className="text-emerald-700">{data.kitchenReport?.completed || 0}</b> • Pending: <b className="text-orange-600">{data.kitchenReport?.pending || 0}</b> • Cancelled: <b className="text-rose-600">{data.kitchenReport?.cancelled || 0}</b></p>
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-slate-900">Customer Report ({data.customersReport?.length || 0})</h4>
                {(data.customersReport || []).slice(0, 6).map((c, i) => <div key={i} className="flex justify-between py-1 border-b border-slate-50"><span>{c.name}</span><b>{c.points} pts • Due {inr(c.outstanding)}</b></div>)}
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-amber-700">Discount Report ({data.discountList?.length || 0})</h4>
                {(data.discountList || []).map((d, i) => <div key={i} className="flex justify-between py-1 border-b border-slate-50"><span>#{d.orderNumber} {d.coupon}</span><b>-{inr(d.discount)}</b></div>)}
              </div>
              <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                <h4 className="font-black text-rose-700">Refund Report ({data.refundList?.length || 0})</h4>
                {(data.refundList || []).map((r, i) => <div key={i} className="flex justify-between py-1 border-b border-slate-50"><span>#{r.orderNumber} ({r.guestName})</span><b>{inr(r.amount)}</b></div>)}
              </div>
            </div>
          )}

          {tab === "outlets" && (
            <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
              <h4 className="font-black text-slate-900">Outlet Comparison</h4>
              {(data.outletsComparison || []).map((o, i) => (
                <div key={i} className="flex justify-between py-2 border-b border-slate-50">
                  <span className="font-bold">{o.name} ({o.city || "—"} • {o.employees} staff)</span>
                  <b className="text-orange-600">{inr(o.revenue)}</b>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function ReportTable({ title, rows = [], col2 = "Count", qtyKey = "orders" }) {
  return (
    <div className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
      <h4 className="font-black text-slate-900">{title}</h4>
      {rows.length === 0 ? (
        <p className="text-slate-400 py-4">No data yet.</p>
      ) : (
        rows.slice(0, 12).map((r) => (
          <div key={r.key} className="flex justify-between py-1.5 border-b border-slate-50">
            <span className="font-bold text-slate-800 truncate">{r.key}</span>
            <span className="font-mono whitespace-nowrap">{r[qtyKey] ?? 0} {col2.toLowerCase()} • <b>{inr(r.revenue)}</b></span>
          </div>
        ))
      )}
    </div>
  );
}
