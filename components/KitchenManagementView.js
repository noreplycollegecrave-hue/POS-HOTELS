"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import {
  Flame,
  ChefHat,
  Clock,
  AlertTriangle,
  Printer,
  Plus,
  Trash2,
  Save,
  RefreshCw,
  CheckCircle2,
  Monitor,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";
import { printThermalKot } from "@/lib/printKot";
import ThermalPrinterBar from "@/components/ThermalPrinterBar";

const DEFAULT_CFG = {
  stations: [
    { id: "main", name: "Main Kitchen", chef: "", printer: "80mm LAN", categories: "Main Course, Starters" },
    { id: "beverage", name: "Beverage Counter", chef: "", printer: "58mm USB", categories: "Drinks, Coffee" },
  ],
  kotPrefix: "KOT",
  autoPrintKot: true,
  kotCopies: 1,
  targetPrepMinutes: 15,
  soundAlerts: true,
  kdsAutoRefreshSec: 8,
  kdsFontSize: "normal",
};

export default function KitchenManagementView({ orders = [], hotel = null, onRefresh }) {
  const [subView, setSubView] = useState("live"); // live | stations | config
  const [cfg, setCfg] = useState(DEFAULT_CFG);
  const [saving, setSaving] = useState(false);
  const [stationFilter, setStationFilter] = useState("all");
  const [newStation, setNewStation] = useState({ name: "", chef: "", printer: "80mm LAN", categories: "" });
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadConfig = useCallback(async () => {
    try {
      const res = await hotelApi.get("/modules/configs");
      const k = res.data?.data?.kitchen;
      if (k) setCfg({ ...DEFAULT_CFG, ...k });
    } catch {}
  }, []);

  useEffect(() => {
    loadConfig();
    const tick = setInterval(() => setNowMs(Date.now()), 15000);
    const sync = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) {
        loadConfig();
      }
    }, 15000);
    return () => {
      clearInterval(tick);
      clearInterval(sync);
    };
  }, [loadConfig]);

  const saveConfig = async (nextCfg = cfg) => {
    setSaving(true);
    try {
      await hotelApi.patch("/modules/configs", { section: "kitchen", data: nextCfg });
      setCfg(nextCfg);
      toast.success("Kitchen configuration saved!");
    } catch {
      toast.error("Failed to save kitchen settings");
    } finally {
      setSaving(false);
    }
  };

  const addStation = () => {
    if (!newStation.name.trim()) return;
    const next = {
      ...cfg,
      stations: [
        ...(cfg.stations || []),
        { id: `st_${Date.now()}`, ...newStation, name: newStation.name.trim() },
      ],
    };
    setNewStation({ name: "", chef: "", printer: "80mm LAN", categories: "" });
    saveConfig(next);
  };

  const removeStation = (id) => {
    const next = { ...cfg, stations: (cfg.stations || []).filter((s) => s.id !== id) };
    saveConfig(next);
  };

  const updateOrderStatus = async (orderId, status) => {
    try {
      await hotelApi.patch(`/orders/${orderId}/status`, { status });
      toast.success(`Order marked ${status}`);
      if (onRefresh) onRefresh();
    } catch {
      toast.error("Failed to update order");
    }
  };

  const targetMins = Number(cfg.targetPrepMinutes || 15);

  const liveOrders = useMemo(() => {
    return orders
      .filter((o) => ["confirmed", "preparing"].includes(o.status))
      .map((o) => {
        const elapsedMins = o.createdAt ? Math.max(0, Math.floor((nowMs - new Date(o.createdAt).getTime()) / 60000)) : 0;
        return { ...o, elapsedMins, isDelayed: elapsedMins >= targetMins };
      });
  }, [orders, nowMs, targetMins]);

  const completedCount = orders.filter((o) => ["ready", "completed"].includes(o.status)).length;
  const delayedCount = liveOrders.filter((o) => o.isDelayed).length;
  const avgPrep = liveOrders.length
    ? Math.round(liveOrders.reduce((s, o) => s + o.elapsedMins, 0) / liveOrders.length)
    : 0;

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Flame className="w-5 h-5 text-orange-600" /> Kitchen Management &amp; KDS
          </h2>
          <p className="text-slate-500">Stations, KOT printers, chef assignment, prep timers &amp; delayed order alerts.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ThermalPrinterBar />
          <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-1">
            {[
              { id: "live", label: `Live KDS (${liveOrders.length})` },
              { id: "stations", label: "Stations & Chefs" },
              { id: "config", label: "KOT & Printers" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setSubView(t.id)}
                className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${
                  subView === t.id ? "bg-orange-600 text-white" : "text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button onClick={onRefresh} className="px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {/* Performance KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
          <p className="text-[10px] font-bold uppercase opacity-85">Live Kitchen Load</p>
          <p className="text-2xl font-black mt-0.5">{liveOrders.length}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Delayed Orders</p>
          <p className={`text-2xl font-black mt-0.5 ${delayedCount > 0 ? "text-rose-600" : "text-emerald-600"}`}>{delayedCount}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Avg Prep Time</p>
          <p className="text-2xl font-black text-slate-900 mt-0.5">{avgPrep}m</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Ready / Completed</p>
          <p className="text-2xl font-black text-emerald-600 mt-0.5">{completedCount}</p>
        </div>
      </div>

      {/* LIVE KDS VIEW */}
      {subView === "live" && (
        <div className="space-y-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            <button onClick={() => setStationFilter("all")} className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${stationFilter === "all" ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
              All Stations
            </button>
            {(cfg.stations || []).map((s) => (
              <button key={s.id} onClick={() => setStationFilter(s.id)} className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${stationFilter === s.id ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
                {s.name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {liveOrders.length === 0 ? (
              <p className="col-span-full p-10 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">
                Kitchen queue is clear! New orders appear here in realtime.
              </p>
            ) : (
              liveOrders.map((o) => (
                <div
                  key={o.id}
                  className={`p-4 rounded-3xl border-2 space-y-2.5 ${
                    o.isDelayed ? "bg-rose-50/70 border-rose-400" : "bg-white border-slate-200"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-black text-sm text-slate-900">
                        {cfg.kotPrefix}-{o.tokenNumber || String(o.orderNumber).slice(-3)}
                      </p>
                      <p className="text-[10px] text-slate-500">
                        {o.guestName || "Guest"}{o.roomOrTable ? ` • ${o.roomOrTable}` : ""}
                      </p>
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black ${
                      o.isDelayed ? "bg-rose-600 text-white" : "bg-orange-100 text-orange-800"
                    }`}>
                      {o.isDelayed ? <AlertTriangle className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                      {o.elapsedMins}m
                    </span>
                  </div>

                  <div className={`border-y border-slate-100 py-2 space-y-1 ${cfg.kdsFontSize === "large" ? "text-sm font-bold" : "font-semibold"}`}>
                    {(o.items || []).map((i, idx) => (
                      <p key={idx} className="text-slate-900">{i.quantity}x {i.name}</p>
                    ))}
                  </div>

                  {o.note && <p className="text-[10px] text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl font-bold">Note: {o.note}</p>}

                  <div className="flex gap-2">
                    {o.status === "confirmed" && (
                      <button onClick={() => updateOrderStatus(o.id, "preparing")} className="flex-1 py-2 rounded-xl bg-amber-500 text-white font-bold cursor-pointer">
                        Start Cooking
                      </button>
                    )}
                    <button onClick={() => updateOrderStatus(o.id, "ready")} className="flex-1 py-2 rounded-xl bg-emerald-600 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Mark Ready
                    </button>
                    <button
                      type="button"
                      onClick={() => printThermalKot(o, { hotel })}
                      title="Print Thermal Bill / KOT"
                      className="px-3 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-orange-400" /> Print
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* STATIONS, CATEGORY ROUTING & CHEFS */}
      {subView === "stations" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input value={newStation.name} onChange={(e) => setNewStation({ ...newStation, name: e.target.value })} placeholder="Station (e.g. Tandoor)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={newStation.chef} onChange={(e) => setNewStation({ ...newStation, chef: e.target.value })} placeholder="Assigned Chef" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={newStation.printer} onChange={(e) => setNewStation({ ...newStation, printer: e.target.value })} placeholder="Printer (e.g. 80mm LAN)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={newStation.categories} onChange={(e) => setNewStation({ ...newStation, categories: e.target.value })} placeholder="Categories (Pizza, Pasta)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button onClick={addStation} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add Station
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {(cfg.stations || []).map((s) => (
              <div key={s.id} className="p-4 rounded-2xl bg-white border border-slate-200 flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <p className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                    <ChefHat className="w-4 h-4 text-orange-600" /> {s.name}
                  </p>
                  <p className="text-slate-600">Chef: <b>{s.chef || "Unassigned"}</b></p>
                  <p className="text-slate-500 flex items-center gap-1"><Printer className="w-3 h-3" /> {s.printer || "Default"}</p>
                  <p className="text-[10px] font-bold text-orange-700">Routes: {s.categories || "All categories"}</p>
                </div>
                <button onClick={() => removeStation(s.id)} className="p-2 rounded-xl bg-rose-50 text-rose-600 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* KOT, PRINTER & KDS CONFIGURATION */}
      {subView === "config" && (
        <div className="max-w-2xl p-5 rounded-3xl bg-white border border-slate-200 space-y-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
            <Monitor className="w-4 h-4 text-orange-600" /> KOT, Printer &amp; KDS Display Settings
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">KOT Prefix</span>
              <input value={cfg.kotPrefix} onChange={(e) => setCfg({ ...cfg, kotPrefix: e.target.value.toUpperCase() })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">KOT Print Copies</span>
              <input type="number" min="1" max="5" value={cfg.kotCopies} onChange={(e) => setCfg({ ...cfg, kotCopies: Number(e.target.value || 1) })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Target Prep Time (Minutes)</span>
              <input type="number" min="1" value={cfg.targetPrepMinutes} onChange={(e) => setCfg({ ...cfg, targetPrepMinutes: Number(e.target.value || 15) })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            </label>
            <label className="space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">KDS Font Size</span>
              <select value={cfg.kdsFontSize} onChange={(e) => setCfg({ ...cfg, kdsFontSize: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                <option value="normal">Normal</option>
                <option value="large">Large (TV Display)</option>
              </select>
            </label>
          </div>
          <div className="space-y-2">
            <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 cursor-pointer">
              <span className="font-bold text-slate-800">Auto-Print KOT on New Order</span>
              <input type="checkbox" checked={Boolean(cfg.autoPrintKot)} onChange={(e) => setCfg({ ...cfg, autoPrintKot: e.target.checked })} className="accent-orange-600 w-4 h-4" />
            </label>
            <label className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-100 cursor-pointer">
              <span className="font-bold text-slate-800">Sound Alert on Incoming Order</span>
              <input type="checkbox" checked={Boolean(cfg.soundAlerts)} onChange={(e) => setCfg({ ...cfg, soundAlerts: e.target.checked })} className="accent-orange-600 w-4 h-4" />
            </label>
          </div>
          <button onClick={() => saveConfig(cfg)} disabled={saving} className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> {saving ? "Saving..." : "Save Kitchen Config"}
          </button>
        </div>
      )}
    </div>
  );
}
