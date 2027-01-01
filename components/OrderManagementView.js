"use client";

import { useState, useMemo } from "react";
import toast from "react-hot-toast";
import {
  ChefHat,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  Edit3,
  Hash,
  Search,
  X,
  Save,
  Printer,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";
import { printThermalKot } from "@/lib/printKot";

const ORDER_TYPES = [
  { id: "all", label: "All Types" },
  { id: "dine_in", label: "Dine-in" },
  { id: "takeaway", label: "Takeaway" },
  { id: "delivery", label: "Delivery" },
  { id: "qr", label: "QR Orders" },
  { id: "online", label: "Online" },
  { id: "advance", label: "Advance" },
  { id: "bulk", label: "Bulk" },
  { id: "catering", label: "Catering" },
  { id: "room_service", label: "Room Service" },
];

const STEPS = ["pending", "confirmed", "preparing", "ready", "completed"];

export default function OrderManagementView({ orders = [], hotel = null, onRefresh }) {
  const [viewMode, setViewMode] = useState("live"); // live | history | tokens
  const [typeFilter, setTypeFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [editingOrder, setEditingOrder] = useState(null);
  const [busyId, setBusyId] = useState("");

  const filtered = useMemo(() => {
    return orders.filter((o) => {
      const isClosed = ["completed", "cancelled"].includes(o.status);
      if (viewMode === "live" && isClosed) return false;
      if (viewMode === "history" && !isClosed) return false;
      if (viewMode === "tokens" && !["confirmed", "preparing", "ready"].includes(o.status)) return false;

      if (typeFilter !== "all" && String(o.orderType || "dine_in") !== typeFilter) return false;

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          String(o.orderNumber || "").toLowerCase().includes(q) ||
          String(o.guestName || "").toLowerCase().includes(q) ||
          String(o.roomOrTable || "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, viewMode, typeFilter, search]);

  const updateStatus = async (orderId, updates) => {
    setBusyId(orderId);
    try {
      await hotelApi.patch(`/orders/${orderId}/status`, updates);
      toast.success("Order updated");
      if (onRefresh) onRefresh();
    } catch {
      toast.error("Failed to update order");
    } finally {
      setBusyId("");
    }
  };

  const cancelOrder = async (orderId) => {
    const reason = window.prompt("Cancellation reason (Owner receives WhatsApp fraud alert):");
    if (!reason) return;
    setBusyId(orderId);
    try {
      const res = await hotelApi.post(`/orders/${orderId}/cancel`, { reason });
      toast.success(
        res.data?.data?.whatsappAlertSent
          ? "Cancelled & WhatsApp alert sent!"
          : "Order cancelled & logged."
      );
      if (onRefresh) onRefresh();
    } catch {
      toast.error("Cancellation failed");
    } finally {
      setBusyId("");
    }
  };

  const saveModification = async (e) => {
    e.preventDefault();
    if (!editingOrder) return;
    try {
      await hotelApi.patch(`/orders/${editingOrder.id}/status`, {
        status: editingOrder.status,
        note: editingOrder.note,
      });
      toast.success("Order modification saved");
      setEditingOrder(null);
      if (onRefresh) onRefresh();
    } catch {
      toast.error("Failed to modify order");
    }
  };

  const tokenOf = (o, idx) => o.tokenNumber || String(o.orderNumber || idx + 1).slice(-3);

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <ChefHat className="w-5 h-5 text-orange-600" /> Order Management &amp; KDS
          </h2>
          <p className="text-slate-500">Live tracking, approvals, token board, modification &amp; history.</p>
        </div>
        <button
          onClick={onRefresh}
          className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {/* Mode Switcher + Search */}
      <div className="p-3.5 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-slate-100 gap-1">
          {[
            { id: "live", label: "Live Queue" },
            { id: "tokens", label: "Token Board" },
            { id: "history", label: "Order History" },
          ].map((m) => (
            <button
              key={m.id}
              onClick={() => setViewMode(m.id)}
              className={`px-3.5 py-1.5 rounded-lg font-extrabold cursor-pointer ${
                viewMode === m.id ? "bg-orange-600 text-white shadow-xs" : "text-slate-600"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="relative flex-1 min-w-[180px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, guest, table..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>
      </div>

      {/* Order Type Filter Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {ORDER_TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => setTypeFilter(t.id)}
            className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
              typeFilter === t.id ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TOKEN BOARD VIEW */}
      {viewMode === "tokens" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {["preparing", "ready"].map((col) => {
            const list = filtered.filter((o) => o.status === col || (col === "preparing" && o.status === "confirmed"));
            return (
              <div key={col} className="p-4 rounded-3xl bg-white border border-slate-200 space-y-3">
                <h3 className={`text-sm font-black uppercase ${col === "ready" ? "text-emerald-700" : "text-orange-600"}`}>
                  {col === "ready" ? "Ready for Pickup / Serve" : "Preparing Now"} ({list.length})
                </h3>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {list.length === 0 ? (
                    <p className="col-span-full text-slate-400 py-4">No tokens here.</p>
                  ) : (
                    list.map((o, idx) => (
                      <button
                        key={o.id}
                        onClick={() =>
                          updateStatus(o.id, {
                            status: col === "preparing" ? "ready" : "completed",
                            ...(col === "ready" ? { paymentStatus: "paid" } : {}),
                          })
                        }
                        className={`p-3 rounded-2xl text-center font-black cursor-pointer border ${
                          col === "ready"
                            ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                            : "bg-orange-50 border-orange-200 text-orange-800"
                        }`}
                      >
                        <p className="text-lg">#{tokenOf(o, idx)}</p>
                        <p className="text-[9px] truncate font-bold">{o.guestName || "Guest"}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* LIVE & HISTORY CARDS */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.length === 0 ? (
            <p className="col-span-full p-10 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">
              No orders in this filter.
            </p>
          ) : (
            filtered.map((o, idx) => {
              const stepIdx = STEPS.indexOf(o.status);
              return (
                <div key={o.id} className="p-4 rounded-3xl bg-white border border-slate-200 space-y-3 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-lg bg-orange-600 text-white text-[10px] font-black">
                          <Hash className="w-2.5 h-2.5" />{tokenOf(o, idx)}
                        </span>
                        <span className="font-mono font-black text-slate-900">#{o.orderNumber}</span>
                      </div>
                      <p className="text-slate-600 mt-1 flex flex-wrap items-center gap-1.5">
                        <b>{o.guestName || "Guest"}</b>
                        {o.maskedPhone && <span className="text-[10px] font-mono text-slate-400">({o.maskedPhone})</span>}
                        <span className="px-1.5 py-0.5 rounded bg-orange-50 border border-orange-200 text-orange-700 font-black text-[9px] uppercase">
                          {o.orderType === "room_service" ? "ROOM QR" : o.orderType === "qr" ? "TABLE QR" : String(o.orderType || "dine_in").replace(/_/g, " ")}
                        </span>
                        {o.roomOrTable && (
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-black text-[10px]">
                            {o.roomOrTable}
                          </span>
                        )}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      o.status === "completed" ? "bg-emerald-100 text-emerald-700"
                      : o.status === "cancelled" ? "bg-rose-100 text-rose-700"
                      : "bg-orange-100 text-orange-800"
                    }`}>
                      {o.status}
                    </span>
                  </div>

                  {/* Live Tracking Bar */}
                  {o.status !== "cancelled" && (
                    <div className="flex gap-1">
                      {STEPS.map((st, i) => (
                        <div
                          key={st}
                          className={`h-1.5 flex-1 rounded-full ${i <= stepIdx ? "bg-orange-500" : "bg-slate-100"}`}
                          title={st}
                        />
                      ))}
                    </div>
                  )}

                  <div className="border-y border-slate-100 py-2 space-y-1 max-h-28 overflow-y-auto">
                    {(o.items || []).map((i, lineIdx) => (
                      <p key={lineIdx} className="font-semibold text-slate-800">
                        {i.quantity}x {i.name}
                        {i.note && <span className="block text-[10px] text-amber-700 font-bold pl-3">Note: {i.note}</span>}
                      </p>
                    ))}
                  </div>

                  {o.note && (
                    <div className="px-2.5 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-bold">
                      📝 Instruction: <span className="font-semibold">{o.note}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between font-bold">
                    <span className="uppercase text-slate-500 text-[10px]">{o.paymentMethod} • {o.paymentStatus}</span>
                    <span className="text-sm font-black text-slate-900">
                      ₹{Number(
                        o.totalAmount ??
                          o.total ??
                          o.subtotal ??
                          (o.items || []).reduce(
                            (s, i) => s + Number(i.lineTotal ?? Number(i.price || 0) * Number(i.quantity || 1)),
                            0
                          )
                      ).toFixed(2)}
                    </span>
                  </div>

                  {!["cancelled", "completed"].includes(o.status) && (
                    <div className="flex flex-wrap gap-1.5">
                      {o.status === "pending" && (
                        <button disabled={busyId === o.id} onClick={() => updateStatus(o.id, { status: "confirmed" })} className="flex-1 py-1.5 rounded-xl bg-blue-600 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                        </button>
                      )}
                      {o.status === "confirmed" && (
                        <button disabled={busyId === o.id} onClick={() => updateStatus(o.id, { status: "preparing" })} className="flex-1 py-1.5 rounded-xl bg-amber-500 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                          <Clock className="w-3.5 h-3.5" /> Prepare
                        </button>
                      )}
                      {o.status === "preparing" && (
                        <button disabled={busyId === o.id} onClick={() => updateStatus(o.id, { status: "ready" })} className="flex-1 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                          Mark Ready
                        </button>
                      )}
                      {o.status === "ready" && (
                        <button disabled={busyId === o.id} onClick={() => updateStatus(o.id, { status: "completed", paymentStatus: "paid" })} className="flex-1 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
                          Complete &amp; Paid
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => printThermalKot(o, { hotel })}
                        title="Print Thermal Bill / KOT"
                        className="px-2.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 text-orange-400" /> Print
                      </button>
                      <button onClick={() => setEditingOrder({ id: o.id, orderNumber: o.orderNumber, status: o.status, note: o.note || "" })} className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer" title="Modify Order">
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button onClick={() => cancelOrder(o.id)} className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer" title="Cancel Order">
                        <XCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Modify Order Modal */}
      {editingOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <form onSubmit={saveModification} className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900">Modify #{editingOrder.orderNumber}</h4>
              <button type="button" onClick={() => setEditingOrder(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Status</span>
              <select value={editingOrder.status} onChange={(e) => setEditingOrder({ ...editingOrder, status: e.target.value })} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
                {STEPS.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase text-slate-400">Modification Note</span>
              <textarea value={editingOrder.note} onChange={(e) => setEditingOrder({ ...editingOrder, note: e.target.value })} placeholder="Special request / change note..." className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl h-20" />
            </label>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Save className="w-3.5 h-3.5" /> Save Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
