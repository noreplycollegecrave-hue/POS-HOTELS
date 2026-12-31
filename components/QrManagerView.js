"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  QrCode,
  Plus,
  Printer,
  Copy,
  Trash2,
  RefreshCw,
  BellRing,
  CheckCircle2,
  BedDouble,
  UtensilsCrossed,
  ExternalLink,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const qrImgUrl = (targetUrl, size = 260) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(targetUrl)}`;

export default function QrManagerView({ hotel, orders = [], onRefresh }) {
  const [qrCodes, setQrCodes] = useState([]);
  const [requests, setRequests] = useState([]);
  const [dbTables, setDbTables] = useState([]);
  const [dbRooms, setDbRooms] = useState([]);
  const [type, setType] = useState("table");
  const [selectedResourceId, setSelectedResourceId] = useState("");
  const [label, setLabel] = useState("");
  const [section, setSection] = useState("");
  const [creating, setCreating] = useState(false);
  const [filterType, setFilterType] = useState("all");

  const [qrTab, setQrTab] = useState("qrs"); // qrs | bulk | bills | analytics | settings
  const [bulkForm, setBulkForm] = useState({ type: "table", startNum: 1, endNum: 10, floor: "Ground Floor", prefix: "" });
  const [analytics, setAnalytics] = useState(null);
  const [qrSettings, setQrSettings] = useState(null);
  const [savingSet, setSavingSet] = useState(false);

  const load = useCallback(async () => {
    try {
      const [qRes, rRes, aRes, sRes, tRes, rmRes] = await Promise.all([
        hotelApi.get("/qr-codes"),
        hotelApi.get("/service-requests"),
        hotelApi.get("/qr-analytics"),
        hotelApi.get("/qr-settings"),
        hotelApi.get("/tables"),
        hotelApi.get("/pms/rooms"),
      ]);
      setQrCodes(qRes.data?.data?.qrCodes || []);
      setRequests(rRes.data?.data?.requests || []);
      setAnalytics(aRes.data?.data || null);
      setQrSettings((prev) => prev || sRes.data?.data?.settings || null);
      setDbTables(tRes.data?.data?.tables || []);
      setDbRooms(rmRes.data?.data?.rooms || []);
    } catch {}
  }, []);

  const handleBulkCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await hotelApi.post("/qr-codes/bulk", { type: bulkForm.type });
      const { count = 0, skippedExisting = 0 } = res.data?.data || {};
      toast.success(`Generated ${count} new QR(s)${skippedExisting ? ` (${skippedExisting} already existed)` : ""}!`);
      setQrTab("qrs");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Bulk generation failed");
    } finally {
      setCreating(false);
    }
  };

  const toggleQrActive = async (qr) => {
    try {
      await hotelApi.patch(`/qr-codes/${qr.id}`, { isActive: qr.isActive === false });
      toast.success(qr.isActive === false ? "QR activated" : "QR deactivated");
      load();
    } catch {
      toast.error("Failed to update QR");
    }
  };

  const regenerateQrToken = async (qr) => {
    if (!window.confirm("Regenerate QR link? Old printed QR will stop working.")) return;
    try {
      await hotelApi.patch(`/qr-codes/${qr.id}`, { regenerateToken: true });
      toast.success("New secure QR generated!");
      load();
    } catch {
      toast.error("Failed to regenerate");
    }
  };

  const saveSettings = async () => {
    if (!qrSettings) return;
    setSavingSet(true);
    try {
      const res = await hotelApi.patch("/qr-settings", qrSettings);
      setQrSettings(res.data?.data?.settings || qrSettings);
      toast.success("QR settings saved!");
    } catch {
      toast.error("Failed to save settings");
    } finally {
      setSavingSet(false);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 8000);
    return () => clearInterval(t);
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    const list = type === "room" ? dbRooms : dbTables;
    const chosen = list.find((item) => item.id === selectedResourceId);
    if (!chosen || creating) {
      return toast.error(`Please select an existing ${type === "room" ? "Room" : "Table"} from your database.`);
    }
    const chosenLabel = type === "room" ? chosen.roomNumber : chosen.name || chosen.tableNumber;
    setCreating(true);
    try {
      await hotelApi.post("/qr-codes", {
        type,
        resourceId: chosen.id,
        label: chosenLabel,
        section: section.trim() || chosen.floor || chosen.section || "",
      });
      setSelectedResourceId("");
      setLabel("");
      setSection("");
      toast.success(`${type === "room" ? "Room" : "Table"} QR created!`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create QR");
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this QR code?")) return;
    try {
      await hotelApi.delete(`/qr-codes/${id}`);
      toast.success("QR deleted");
      load();
    } catch {
      toast.error("Failed to delete QR");
    }
  };

  const resolveRequest = async (id) => {
    try {
      await hotelApi.patch(`/service-requests/${id}/resolve`, {});
      toast.success("Request marked done");
      load();
    } catch {}
  };

  const printQrCard = (qr) => {
    const win = window.open("", "_blank", "width=420,height=560");
    if (!win) return toast.error("Allow popups to print QR card");
    const title = qr.type === "room" ? `ROOM ${qr.label}` : `TABLE ${qr.label}`;
    win.document.write(`
      <html><head><title>${title} QR</title>
      <style>
        body { font-family: system-ui, sans-serif; text-align: center; padding: 28px; color: #0f172a; }
        .card { border: 3px solid #ea580c; border-radius: 24px; padding: 24px; max-width: 320px; margin: 0 auto; }
        h1 { margin: 6px 0 2px; font-size: 20px; }
        .badge { display: inline-block; background: #ea580c; color: #fff; padding: 6px 16px; border-radius: 999px; font-weight: 800; margin: 12px 0; font-size: 16px; }
        img { width: 220px; height: 220px; margin: 8px auto; display: block; }
        p { font-size: 12px; color: #475569; margin: 6px 0; }
        .brand { font-size: 10px; color: #94a3b8; margin-top: 12px; font-weight: 700; }
      </style></head><body>
        <div class="card">
          <h1>${hotel?.name || "Restaurant"}</h1>
          <p>${qr.section || "Scan to View Menu & Order"}</p>
          <div class="badge">${title}</div>
          <img src="${qrImgUrl(qr.url, 320)}" alt="QR Code" onload="window.print()" />
          <p><strong>Scan → Verify on WhatsApp → Order</strong></p>
          <p>Request Bill • Call Waiter • Pay Easily</p>
          <div class="brand">Powered by College Crave POS</div>
        </div>
      </body></html>
    `);
    win.document.close();
  };

  const printBill = (order) => {
    const win = window.open("", "_blank", "width=360,height=520");
    if (!win) return;
    const rows = (order.items || [])
      .map((i) => `<tr><td>${i.name} × ${i.quantity}</td><td style="text-align:right">₹${Number(i.lineTotal || i.price * i.quantity).toFixed(2)}</td></tr>`)
      .join("");
    win.document.write(`
      <html><head><title>Bill #${order.orderNumber}</title>
      <style>body{font-family:monospace;padding:16px;font-size:12px}h2{margin:0;text-align:center}table{width:100%;border-collapse:collapse;margin:10px 0}td{padding:4px 0;border-bottom:1px dashed #cbd5e1}.tot{font-weight:900;font-size:14px;border-top:2px solid #000;padding-top:6px}</style></head>
      <body onload="window.print()">
        <h2>${hotel?.name || "College Crave POS"}</h2>
        <p style="text-align:center;margin:2px 0">Bill #${order.orderNumber} • ${order.roomOrTable || ""}</p>
        <p style="text-align:center;margin:2px 0">Guest: ${order.guestName || "Guest"} ${order.guestPhone ? `(+${order.guestPhone})` : ""}</p>
        <table>${rows}</table>
        <div class="tot" style="display:flex;justify-content:space-between"><span>TOTAL</span><span>₹${Number(order.total || 0).toFixed(2)}</span></div>
        <p style="text-align:center;margin-top:14px">Thank you! Pay via UPI / Card / Cash</p>
      </body></html>
    `);
    win.document.close();
  };

  const markPaid = async (order, paymentMethod) => {
    try {
      await hotelApi.patch(`/orders/${order.id}/status`, { paymentStatus: "paid", paymentMethod, status: "completed" });
      await hotelApi.post("/qr-sessions/close", { roomOrTable: order.roomOrTable }).catch(() => {});
      toast.success(`Paid via ${paymentMethod.toUpperCase()} & session closed!`);
      onRefresh?.();
    } catch {
      toast.error("Failed to mark paid");
    }
  };

  const openBillReqs = requests.filter((r) => r.status === "open");
  const filteredQrs = qrCodes.filter((q) => filterType === "all" || q.type === filterType);
  const qrOrders = orders.filter((o) => ["qr", "room_service"].includes(o.orderType) && o.paymentStatus !== "paid").slice(0, 6);

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <QrCode className="w-5 h-5 text-orange-600" /> Room &amp; Table QR Manager
          </h2>
          <p className="text-slate-500">Har Room aur Table ka alag QR — scan → WhatsApp OTP verify → Order → Bill Request • Live 8s sync</p>
        </div>
        <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-orange-50 font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Module Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {[
          ["qrs", "All QRs"],
          ["bulk", "Bulk Generate"],
          ["analytics", "QR Analytics"],
          ["settings", "QR Settings"],
        ].map(([k, lbl]) => (
          <button
            key={k}
            onClick={() => setQrTab(k)}
            className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer border ${
              qrTab === k ? "bg-orange-600 text-white border-orange-600" : "bg-white border-slate-200 text-slate-700 hover:bg-orange-50"
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      {qrTab === "bulk" && (
        <form onSubmit={handleBulkCreate} className="bg-white rounded-2xl border border-orange-200 p-4 flex flex-wrap items-end gap-3">
          <div className="min-w-[160px]">
            <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Generate For Existing DB</label>
            <select value={bulkForm.type} onChange={(e) => setBulkForm({ ...bulkForm, type: e.target.value })} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold">
              <option value="table">All Tables ({dbTables.length} in DB)</option>
              <option value="room">All Rooms ({dbRooms.length} in DB)</option>
            </select>
          </div>
          <button type="submit" disabled={creating} className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold cursor-pointer">
            {creating ? "Generating..." : "Generate Missing QRs"}
          </button>
          <p className="text-[11px] text-slate-500 w-full">Only creates QR codes for tables/rooms that already exist in your database (skips duplicates).</p>
        </form>
      )}

      {qrTab === "analytics" && analytics && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            ["Total QRs", analytics.totalQrs],
            ["Active QRs", analytics.activeQrs],
            ["QR Orders", analytics.totalQrOrders],
            ["QR Revenue", inr(analytics.totalRevenue)],
            ["Table QRs", analytics.tableQrs],
            ["Room QRs", analytics.roomQrs],
            ["Open Requests", analytics.openRequests],
            ["Room Orders", analytics.roomOrders],
          ].map(([lbl, val]) => (
            <div key={lbl} className="bg-white rounded-2xl border border-slate-200 p-4">
              <p className="text-[10px] font-black uppercase text-slate-400">{lbl}</p>
              <p className="text-xl font-black text-orange-600 mt-1">{val}</p>
            </div>
          ))}
        </div>
      )}

      {qrTab === "settings" && qrSettings && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3 max-w-xl">
          <div className="flex flex-wrap gap-4 font-bold">
            {[
              ["whatsappOtpRequired", "Require WhatsApp OTP"],
              ["tableOrderingEnabled", "Table Ordering"],
              ["roomOrderingEnabled", "Room Ordering"],
              ["billRequestEnabled", "Bill Request"],
              ["waiterRequestEnabled", "Waiter Request"],
            ].map(([k, lbl]) => (
              <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={qrSettings[k] !== false} onChange={(e) => setQrSettings({ ...qrSettings, [k]: e.target.checked })} className="accent-orange-600" />
                {lbl}
              </label>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <select value={qrSettings.approvalMode || "manual"} onChange={(e) => setQrSettings({ ...qrSettings, approvalMode: e.target.value })} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold">
              <option value="manual">Order Approval: Manual (Recommended)</option>
              <option value="auto">Order Approval: Automatic</option>
            </select>
            <input type="number" placeholder="Room Service Charge ₹" value={qrSettings.roomServiceCharge ?? 0} onChange={(e) => setQrSettings({ ...qrSettings, roomServiceCharge: Number(e.target.value) })} className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
          </div>
          <button onClick={saveSettings} disabled={savingSet} className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
            {savingSet ? "Saving..." : "Save QR Settings"}
          </button>
        </div>
      )}

      {/* Live Bill Requests & Table Alerts */}
      {openBillReqs.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 space-y-2">
          <p className="font-black text-amber-800 flex items-center gap-1.5">
            <BellRing className="w-4 h-4" /> Live Guest Requests ({openBillReqs.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {openBillReqs.map((r) => (
              <div key={r.id} className="bg-white border border-amber-200 rounded-xl px-3 py-2 flex items-center gap-2.5">
                <span className="font-black text-slate-900">{r.table}</span>
                <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold text-[10px] uppercase">{r.type}</span>
                <button onClick={() => resolveRequest(r.id)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                  <CheckCircle2 className="w-3 h-3" /> Done
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create New Table / Room QR (Strictly from Existing DB Records) */}
      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-orange-200 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end">
        <div>
          <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">QR Type</label>
          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl">
            <button type="button" onClick={() => { setType("table"); setSelectedResourceId(""); }} className={`py-1.5 rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer ${type === "table" ? "bg-orange-600 text-white" : "text-slate-600"}`}>
              <UtensilsCrossed className="w-3 h-3" /> Table
            </button>
            <button type="button" onClick={() => { setType("room"); setSelectedResourceId(""); }} className={`py-1.5 rounded-lg font-bold flex items-center justify-center gap-1 cursor-pointer ${type === "room" ? "bg-orange-600 text-white" : "text-slate-600"}`}>
              <BedDouble className="w-3 h-3" /> Room
            </button>
          </div>
        </div>
        <div>
          <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">
            {type === "room" ? `Select Room (${dbRooms.length})` : `Select Table (${dbTables.length})`} *
          </label>
          <select
            required
            value={selectedResourceId}
            onChange={(e) => setSelectedResourceId(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 font-bold"
          >
            <option value="">
              {(type === "room" ? dbRooms : dbTables).length === 0
                ? `No ${type}s in DB — add in ${type === "room" ? "Hotel Rooms" : "Tables & Floor"}`
                : `-- Choose existing ${type} --`}
            </option>
            {(type === "room" ? dbRooms : dbTables).map((item) => {
              const name = type === "room" ? `Room ${item.roomNumber}` : item.name || item.tableNumber;
              const floor = item.floor || item.section || "";
              return (
                <option key={item.id} value={item.id}>
                  {name}{floor ? ` (${floor})` : ""}
                </option>
              );
            })}
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-black uppercase text-slate-500 mb-1">Floor / Section (optional)</label>
          <input value={section} onChange={(e) => setSection(e.target.value)} placeholder={type === "room" ? "Auto from room" : "Auto from table"} className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200" />
        </div>
        <button type="submit" disabled={creating || !selectedResourceId} className="py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> {creating ? "Generating..." : "Generate QR"}
        </button>
      </form>

      {/* Filter Pills */}
      <div className="flex gap-1.5">
        {[["all", `All (${qrCodes.length})`], ["table", "Tables"], ["room", "Rooms"]].map(([k, lbl]) => (
          <button key={k} onClick={() => setFilterType(k)} className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer border ${filterType === k ? "bg-orange-600 text-white border-orange-600" : "bg-white border-slate-200 text-slate-600"}`}>
            {lbl}
          </button>
        ))}
      </div>

      {/* QR Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {filteredQrs.length === 0 ? (
          <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">
            No QR codes yet. Create your first Table or Room QR above!
          </div>
        ) : (
          filteredQrs.map((qr) => (
            <div key={qr.id} className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col items-center text-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-orange-700 font-black text-[10px] uppercase">
                {qr.type === "room" ? `Room ${qr.label}` : `Table ${qr.label}`}
              </span>
              {qr.section && <p className="text-[10px] text-slate-400 font-bold">{qr.section}</p>}
              <img src={qrImgUrl(qr.url, 220)} alt={qr.label} className="w-36 h-36 rounded-xl border border-slate-100 p-1 bg-white" />
              <div className="flex flex-wrap justify-center gap-1.5 pt-1 w-full">
                <button onClick={() => printQrCard(qr)} className="px-2.5 py-1.5 rounded-lg bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Printer className="w-3 h-3" /> Print
                </button>
                <button onClick={() => { navigator.clipboard.writeText(qr.url); toast.success("QR link copied!"); }} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer">
                  <Copy className="w-3 h-3" /> Copy
                </button>
                <a href={qr.url} target="_blank" rel="noreferrer" className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1">
                  <ExternalLink className="w-3 h-3" /> Open
                </a>
                <button onClick={() => toggleQrActive(qr)} className={`px-2 py-1.5 rounded-lg font-bold cursor-pointer ${qr.isActive === false ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>
                  {qr.isActive === false ? "Enable" : "Disable"}
                </button>
                <button onClick={() => regenerateQrToken(qr)} className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold cursor-pointer">
                  New QR
                </button>
                <button onClick={() => handleDelete(qr.id)} className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-600 cursor-pointer">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Pending QR / Room Bills (Print & Collect Payment) */}
      {qrOrders.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <h3 className="font-black text-sm text-slate-900">Pending Room / Table QR Bills ({qrOrders.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {qrOrders.map((o) => (
              <div key={o.id} className="border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-black text-slate-900">#{o.orderNumber} — {o.roomOrTable}</p>
                  <p className="text-slate-500">{o.guestName} {o.guestPhone ? `• +${o.guestPhone}` : ""} • <b className="text-orange-600">{inr(o.total)}</b></p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => printBill(o)} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold inline-flex items-center gap-1 cursor-pointer">
                    <Printer className="w-3 h-3" /> Print Bill
                  </button>
                  <button onClick={() => markPaid(o, "upi")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer">UPI</button>
                  <button onClick={() => markPaid(o, "card")} className="px-2.5 py-1 rounded-lg bg-blue-600 text-white font-bold cursor-pointer">Card</button>
                  <button onClick={() => markPaid(o, "cash")} className="px-2.5 py-1 rounded-lg bg-orange-600 text-white font-bold cursor-pointer">Cash</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
