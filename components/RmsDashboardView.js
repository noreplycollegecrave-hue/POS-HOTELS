"use client";

import { useState } from "react";
import {
  TrendingUp,
  ShoppingBag,
  Wallet,
  AlertTriangle,
  Send,
  RefreshCw,
  ShieldAlert,
  Loader2,
  Grid2x2,
  Users2,
  Bell,
  Store,
  BarChart2,
} from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const TABLE_BADGES = [
  { key: "available", label: "Available", dot: "bg-emerald-500", bg: "bg-emerald-50 text-emerald-800" },
  { key: "occupied", label: "Occupied", dot: "bg-rose-500", bg: "bg-rose-50 text-rose-800" },
  { key: "reserved", label: "Reserved", dot: "bg-amber-400", bg: "bg-amber-50 text-amber-800" },
  { key: "food_served", label: "Served", dot: "bg-blue-500", bg: "bg-blue-50 text-blue-800" },
  { key: "bill_requested", label: "Bill Req", dot: "bg-purple-500", bg: "bg-purple-50 text-purple-800" },
  { key: "cleaning", label: "Cleaning", dot: "bg-orange-500", bg: "bg-orange-50 text-orange-800" },
  { key: "out_of_service", label: "Out", dot: "bg-slate-400", bg: "bg-slate-100 text-slate-600" },
];

export default function RmsDashboardView({ data, onRefresh }) {
  const [sendingReport, setSendingReport] = useState(false);

  const handleSendDailyReport = async () => {
    if (sendingReport) return;
    setSendingReport(true);
    try {
      const res = await hotelApi.post("/reports/send-whatsapp", {});
      toast.success(res.data?.message || "Daily report triggered!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send WhatsApp report");
    } finally {
      setSendingReport(false);
    }
  };

  if (!data) {
    return (
      <div className="p-12 text-center text-xs text-slate-400 bg-white rounded-3xl border border-slate-200">
        Loading owner dashboard...
      </div>
    );
  }

  const today = Number(data.todaySales || 0);
  const yesterday = Number(data.yesterdaySales || 0);
  const diff = today - yesterday;
  const diffPct = yesterday > 0 ? Math.round((diff / yesterday) * 100) : null;
  const maxComp = Math.max(today, yesterday, 1);

  const tableCounts = data.tableStatusCounts || {};

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Owner Command Dashboard</h2>
          <p className="text-xs text-slate-500">Live sales, orders, tables, staff, inventory &amp; multi-branch monitor.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleSendDailyReport}
            disabled={sendingReport}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {sendingReport ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Daily WhatsApp Report
          </button>
          <button
            onClick={onRefresh}
            className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Primary Sales & Profit KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-3xl bg-gradient-to-br from-orange-500 to-orange-600 text-white shadow-xs">
          <p className="text-[10px] font-bold uppercase opacity-85">Today&apos;s Sales</p>
          <p className="text-2xl font-black mt-1">{inr(today)}</p>
          <p className="text-[11px] font-semibold mt-1 opacity-90">
            {diff >= 0 ? "+" : ""}{inr(diff)} vs yesterday{diffPct !== null ? ` (${diffPct}%)` : ""}
          </p>
        </div>
        <div className="p-4 rounded-3xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Yesterday&apos;s Sales</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{inr(yesterday)}</p>
          <p className="text-[11px] text-slate-500 mt-1">AOV: {inr(data.averageOrderValue)}</p>
        </div>
        <div className="p-4 rounded-3xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Monthly Sales</p>
          <p className="text-2xl font-black text-slate-900 mt-1">{inr(data.monthlyRevenue)}</p>
          <p className="text-[11px] text-slate-500 mt-1">Expenses: {inr(data.totalExpenses)}</p>
        </div>
        <div className="p-4 rounded-3xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Estimated Profit*</p>
          <p className={`text-2xl font-black mt-1 ${(data.estimatedOperatingSurplus || 0) >= 0 ? "text-emerald-700" : "text-rose-600"}`}>
            {inr(data.estimatedOperatingSurplus)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Today Exp: {inr(data.todayExpenses)} • Food: {inr(data.estimatedFoodCost)}</p>
        </div>
      </div>

      {/* Orders Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total Orders</p>
          <p className="text-xl font-black text-slate-900 mt-0.5">{data.totalOrders ?? 0}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-orange-50 border border-orange-200">
          <p className="text-[10px] font-bold uppercase text-orange-700">Running Orders</p>
          <p className="text-xl font-black text-orange-600 mt-0.5">{data.liveRunningOrders ?? 0}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
          <p className="text-[10px] font-bold uppercase text-emerald-700">Completed Orders</p>
          <p className="text-xl font-black text-emerald-700 mt-0.5">{data.completedOrders ?? 0}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
          <p className="text-[10px] font-bold uppercase text-rose-700">Cancelled Orders</p>
          <p className="text-xl font-black text-rose-600 mt-0.5">{data.cancelledCount ?? 0}</p>
        </div>
      </div>

      {/* Payment Collections + Sales Comparison */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <div className="xl:col-span-2 p-5 rounded-3xl bg-white border border-slate-200">
          <h3 className="text-xs font-black uppercase text-slate-500 mb-3 flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-orange-600" /> Payment Collections
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center">
            {[
              { l: "Cash", v: data.collections?.cash ?? 0, c: "text-emerald-700" },
              { l: "UPI", v: data.collections?.upi ?? 0, c: "text-blue-700" },
              { l: "Card", v: data.collections?.card ?? 0, c: "text-indigo-700" },
              { l: "Credit / Folio", v: data.collections?.credit ?? 0, c: "text-purple-700" },
              { l: "Pending", v: data.collections?.pending ?? 0, c: "text-rose-600" },
            ].map((x) => (
              <div key={x.l} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
                <p className="text-[10px] font-bold uppercase text-slate-400">{x.l}</p>
                <p className={`text-base font-black mt-0.5 ${x.c}`}>{inr(x.v)}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <BarChart2 className="w-4 h-4 text-orange-600" /> Sales Comparison
          </h3>
          <div className="space-y-2.5 text-xs">
            <div>
              <div className="flex justify-between font-bold mb-1"><span>Today</span><span>{inr(today)}</span></div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-orange-500 transition-all" style={{ width: `${Math.round((today / maxComp) * 100)}%` }} />
              </div>
            </div>
            <div>
              <div className="flex justify-between font-bold text-slate-600 mb-1"><span>Yesterday</span><span>{inr(yesterday)}</span></div>
              <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-slate-400 transition-all" style={{ width: `${Math.round((yesterday / maxComp) * 100)}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Table Status (7-Color) */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <Grid2x2 className="w-4 h-4 text-orange-600" /> Live Table Status
          </h3>
          <span className="text-[11px] font-bold text-slate-500">
            {data.occupiedTables ?? 0} / {data.totalTables ?? 0} occupied
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {TABLE_BADGES.map((t) => (
            <div key={t.key} className={`p-2.5 rounded-2xl flex items-center justify-between text-xs font-bold ${t.bg}`}>
              <span className="flex items-center gap-1.5 truncate">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${t.dot}`} />
                {t.label}
              </span>
              <span className="font-black">{tableCounts[t.key] ?? 0}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Products, Low Stock & Staff Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-600" /> Best Selling Products
          </h3>
          {(data.bestSellers || []).length === 0 ? (
            <p className="text-xs text-slate-400">No sales data yet.</p>
          ) : (
            (data.bestSellers || []).map((i) => (
              <div key={i.name} className="flex items-center justify-between text-xs gap-2">
                <span className="font-bold text-slate-800 truncate">{i.name}</span>
                <span className="text-slate-500 font-mono whitespace-nowrap">{i.qty} sold • {inr(i.revenue)}</span>
              </div>
            ))
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-500" /> Low Stock Alerts ({data.lowStockCount ?? 0})
          </h3>
          {(data.lowStockItems || []).length === 0 ? (
            <p className="text-xs text-emerald-600 font-semibold">All raw materials stocked!</p>
          ) : (
            (data.lowStockItems || []).map((i) => (
              <div key={i.id} className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">{i.name}</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-mono font-bold">
                  {i.currentStock} {i.unit}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <Users2 className="w-4 h-4 text-orange-600" /> Staff Performance
          </h3>
          {(data.staffPerformance || []).length === 0 ? (
            <p className="text-xs text-slate-400">No staff activity yet.</p>
          ) : (
            (data.staffPerformance || []).map((s) => (
              <div key={s.name} className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800 truncate">{s.name}</span>
                <span className="font-mono text-slate-500 whitespace-nowrap">{s.orders} ord • {inr(s.sales)}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Live Notifications & Branch Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <Bell className="w-4 h-4 text-orange-600" /> Live Notifications &amp; Alerts
          </h3>
          {(data.liveNotifications || []).length === 0 ? (
            <p className="text-xs text-emerald-600 font-semibold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4" /> Everything looks good — no alerts!
            </p>
          ) : (
            (data.liveNotifications || []).map((n) => (
              <div
                key={n.id}
                className={`p-3 rounded-2xl text-[11px] border ${
                  n.type === "cancel" || n.type === "alert"
                    ? "bg-rose-50 border-rose-100 text-rose-800"
                    : "bg-amber-50 border-amber-100 text-amber-800"
                }`}
              >
                <p className="font-black">{n.title}</p>
                <p className="opacity-90 line-clamp-2">{n.message}</p>
              </div>
            ))
          )}
        </div>

        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <Store className="w-4 h-4 text-orange-600" /> Branch Comparison
          </h3>
          {(data.branchComparison || []).length === 0 ? (
            <p className="text-xs text-slate-400">Primary outlet stats active. Add branches in Outlets to compare.</p>
          ) : (
            (data.branchComparison || []).map((b) => (
              <div key={b.id} className="p-3 rounded-2xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs gap-2">
                <div className="min-w-0">
                  <p className="font-black text-slate-900 truncate">{b.name}</p>
                  <p className="text-[10px] text-slate-500">{b.city || "—"} • {b.employeeCount} staff</p>
                </div>
                <div className="text-right whitespace-nowrap">
                  <p className="font-black text-orange-600">{inr(b.sales)}</p>
                  <p className="text-[10px] text-slate-500">{b.orders} orders</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <p className="text-[10px] text-slate-400 flex items-center gap-1">
        <ShoppingBag className="w-3 h-3" />
        *Estimated Profit is an operating surplus estimate (Sales minus recorded expenses and 30% estimated food cost — not final net profit).
      </p>
    </div>
  );
}
