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
} from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";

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

  const diff = (data.todaySales || 0) - (data.yesterdaySales || 0);
  const diffPct = data.yesterdaySales > 0 ? Math.round((diff / data.yesterdaySales) * 100) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Owner Command Dashboard</h2>
          <p className="text-xs text-slate-500">Live sales, profit estimate, inventory alerts & anti-theft monitor.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={handleSendDailyReport}
            disabled={sendingReport}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            {sendingReport ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
            Send Daily Report to WhatsApp
          </button>
          <button
            onClick={onRefresh}
            className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="p-4 rounded-3xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Today&apos;s Sales</p>
          <p className="text-2xl font-black text-slate-900 mt-1">₹{data.todaySales ?? 0}</p>
          <p className={`text-[11px] font-bold mt-1 ${diff >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
            {diff >= 0 ? "+" : ""}₹{Math.round(diff)} vs yesterday{diffPct !== null ? ` (${diffPct}%)` : ""}
          </p>
        </div>
        <div className="p-4 rounded-3xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Monthly Revenue</p>
          <p className="text-2xl font-black text-slate-900 mt-1">₹{data.monthlyRevenue ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">{data.totalOrders ?? 0} total orders • AOV ₹{data.averageOrderValue ?? 0}</p>
        </div>
        <div className="p-4 rounded-3xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Est. Operating Surplus</p>
          <p className="text-2xl font-black text-emerald-700 mt-1">₹{data.estimatedOperatingSurplus ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">Exp: ₹{data.todayExpenses ?? 0} • Est. Food: ₹{data.estimatedFoodCost ?? 0}</p>
        </div>
        <div className="p-4 rounded-3xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Live Operations</p>
          <p className="text-2xl font-black text-orange-600 mt-1">{data.liveRunningOrders ?? 0}</p>
          <p className="text-[11px] text-slate-500 mt-1">Tables: {data.occupiedTables ?? 0}/{data.totalTables ?? 0} occupied</p>
        </div>
      </div>

      {/* Collections Breakdown */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200">
        <h3 className="text-xs font-black uppercase text-slate-500 mb-3 flex items-center gap-1.5">
          <Wallet className="w-4 h-4 text-orange-600" /> Payment Collections
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
          {[
            { l: "Cash", v: data.collections?.cash ?? 0, c: "text-emerald-700" },
            { l: "UPI", v: data.collections?.upi ?? 0, c: "text-blue-700" },
            { l: "Card", v: data.collections?.card ?? 0, c: "text-indigo-700" },
            { l: "Credit / Folio", v: data.collections?.credit ?? 0, c: "text-purple-700" },
            { l: "Pending", v: data.collections?.pending ?? 0, c: "text-rose-600" },
          ].map((x) => (
            <div key={x.l} className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80">
              <p className="text-[10px] font-bold uppercase text-slate-400">{x.l}</p>
              <p className={`text-lg font-black mt-0.5 ${x.c}`}>₹{x.v}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Grid: Sellers, Low Stock, Fraud Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
          <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 text-emerald-600" /> Best Selling Items
          </h3>
          {(data.bestSellers || []).length === 0 ? (
            <p className="text-xs text-slate-400">No sales data yet.</p>
          ) : (
            (data.bestSellers || []).map((i) => (
              <div key={i.name} className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">{i.name}</span>
                <span className="text-slate-500 font-mono">{i.qty} sold • ₹{i.revenue}</span>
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
            <ShieldAlert className="w-4 h-4 text-rose-600" /> Anti-Theft Alerts ({data.cancelledCount ?? 0} cancelled)
          </h3>
          {(data.fraudAlerts || []).length === 0 ? (
            <p className="text-xs text-emerald-600 font-semibold">No suspicious alerts.</p>
          ) : (
            (data.fraudAlerts || []).slice(0, 4).map((a) => (
              <div key={a.id} className="text-[11px] p-2.5 rounded-xl bg-rose-50 border border-rose-100 text-rose-800">
                <p className="font-bold">{a.action?.replace(/_/g, " ")}</p>
                <p className="text-rose-700 line-clamp-2">{a.message}</p>
              </div>
            ))
          )}
        </div>
      </div>

      <p className="text-[10px] text-slate-400 flex items-center gap-1">
        <ShoppingBag className="w-3 h-3" />
        Operating Surplus is an estimate (Sales minus recorded expenses and 30% estimated food cost — not final net profit).
      </p>
    </div>
  );
}
