"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  Truck,
  MapPin,
  CheckCircle2,
  XCircle,
  CalendarClock,
  ShieldCheck,
  RefreshCw,
  KeyRound,
  UserCheck,
  Clock,
  AlertTriangle,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";
import { POS_ROLES } from "@/lib/posRoles";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// ─── 3.11 DELIVERY EXECUTIVE VIEW ────────────────────────────────────────────
export function DeliveryExecutiveView() {
  const [deliveries, setDeliveries] = useState([]);
  const [otpMap, setOtpMap] = useState({});

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/staff-panel/workspace");
      setDeliveries(res.data?.data?.deliveries || []);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const updateStatus = async (orderId, deliveryStatus, extra = {}) => {
    try {
      await hotelApi.post(`/staff-panel/deliveries/${orderId}/status`, { deliveryStatus, ...extra });
      toast.success(`Delivery marked ${deliveryStatus.replace(/_/g, " ")}`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update delivery");
    }
  };

  const codTotal = deliveries
    .filter((d) => d.deliveryStatus === "delivered" && String(d.paymentMethod).toLowerCase() === "cash")
    .reduce((s, d) => s + Number(d.total || 0), 0);

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Truck className="w-5 h-5 text-orange-600" /> Delivery Executive Panel
          </h2>
          <p className="text-slate-500">Assigned deliveries, Google Maps, Delivery OTP, COD &amp; Cash Handover • Live 10s sync</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 font-black text-orange-700">
            COD Handover: {inr(codTotal)}
          </div>
          <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-orange-50 font-bold inline-flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>
      </div>

      {deliveries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">
          No delivery orders assigned right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {deliveries.map((d) => {
            const addr = d.roomOrTable || d.deliveryAddress || d.note || "Address pending";
            const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
            return (
              <div key={d.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-sm text-slate-900">#{d.orderNumber || d.id.slice(0, 6)} — {d.guestName || "Customer"}</p>
                    <p className="text-slate-500">{d.guestPhone || "No phone"}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold text-[10px] capitalize">
                    {(d.deliveryStatus || "assigned").replace(/_/g, " ")}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 bg-slate-50 rounded-xl px-3 py-2">
                  <span className="truncate text-slate-700"><MapPin className="w-3 h-3 inline mr-1 text-orange-600" />{addr}</span>
                  <a href={mapsUrl} target="_blank" rel="noreferrer" className="text-orange-600 font-bold whitespace-nowrap hover:underline">
                    Open Maps →
                  </a>
                </div>
                <div className="flex items-center justify-between text-slate-700 font-bold">
                  <span>Amount: {inr(d.total)}</span>
                  <span className="uppercase text-[10px]">{d.paymentMethod || "cash"} ({d.paymentStatus || "pending"})</span>
                </div>
                {d.deliveryStatus !== "delivered" && d.deliveryStatus !== "failed" && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      <button onClick={() => updateStatus(d.id, "picked_up")} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer">Picked Up</button>
                      <button onClick={() => updateStatus(d.id, "out_for_delivery")} className="px-2.5 py-1.5 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold cursor-pointer">Out for Delivery</button>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        placeholder="OTP (if required)"
                        className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1.5"
                        value={otpMap[d.id] || ""}
                        onChange={(e) => setOtpMap((p) => ({ ...p, [d.id]: e.target.value }))}
                      />
                      <button
                        onClick={() => updateStatus(d.id, "delivered", { otp: otpMap[d.id] || "", codCollected: true })}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Delivered
                      </button>
                      <button
                        onClick={() => {
                          const reason = window.prompt("Failed delivery reason:");
                          if (reason) updateStatus(d.id, "failed", { failReason: reason });
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Failed
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── 3.12 RECEPTIONIST / RESERVATIONS & WAITLIST VIEW ────────────────────────
export function ReceptionistView() {
  const [reservations, setReservations] = useState([]);
  const [form, setForm] = useState({
    guestName: "",
    guestPhone: "",
    guests: 2,
    dateTime: "",
    bookingType: "table",
    tableName: "",
    advanceAmount: 0,
    status: "reserved",
    note: "",
  });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/staff-panel/workspace");
      setReservations(res.data?.data?.reservations || []);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!form.guestName.trim()) return toast.error("Guest name required");
    try {
      await hotelApi.post("/staff-panel/reservations", form);
      setForm({ guestName: "", guestPhone: "", guests: 2, dateTime: "", bookingType: "table", tableName: "", advanceAmount: 0, status: "reserved", note: "" });
      toast.success("Booking added!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add booking");
    }
  };

  const updateRes = async (id, status) => {
    try {
      await hotelApi.patch(`/staff-panel/reservations/${id}`, { status });
      toast.success(`Updated to ${status.replace("_", " ")}`);
      load();
    } catch {
      toast.error("Failed to update");
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <CalendarClock className="w-5 h-5 text-orange-600" /> Reservations &amp; Front Desk
          </h2>
          <p className="text-slate-500">Table reservations, guest check-in, waiting list, advance &amp; event bookings • Live 10s sync</p>
        </div>
        <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-orange-50 font-bold inline-flex items-center gap-1 cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <h3 className="font-black text-slate-900 text-sm">New Reservation / Waitlist</h3>
          <input required placeholder="Guest Name" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={form.guestName} onChange={(e) => setForm({ ...form, guestName: e.target.value })} />
          <input placeholder="Mobile Number" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={form.guestPhone} onChange={(e) => setForm({ ...form, guestPhone: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <input type="number" min={1} placeholder="Guests" className="rounded-xl border border-slate-200 px-3 py-2" value={form.guests} onChange={(e) => setForm({ ...form, guests: Number(e.target.value) })} />
            <input placeholder="Table #" className="rounded-xl border border-slate-200 px-3 py-2" value={form.tableName} onChange={(e) => setForm({ ...form, tableName: e.target.value })} />
          </div>
          <input type="datetime-local" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={form.dateTime} onChange={(e) => setForm({ ...form, dateTime: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <select className="rounded-xl border border-slate-200 px-3 py-2" value={form.bookingType} onChange={(e) => setForm({ ...form, bookingType: e.target.value })}>
              <option value="table">Table Booking</option>
              <option value="advance">Advance Booking</option>
              <option value="event">Event / Party</option>
            </select>
            <select className="rounded-xl border border-slate-200 px-3 py-2" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="reserved">Reserved</option>
              <option value="waitlist">Waiting List</option>
            </select>
          </div>
          <input type="number" placeholder="Advance Amount (₹)" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={form.advanceAmount} onChange={(e) => setForm({ ...form, advanceAmount: Number(e.target.value) })} />
          <input placeholder="Notes / Special Request" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          <button type="submit" className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
            Save Booking
          </button>
        </form>

        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <h3 className="font-black text-slate-900 text-sm">Bookings &amp; Waiting List ({reservations.length})</h3>
          {reservations.length === 0 ? (
            <p className="text-slate-400 py-6 text-center">No reservations yet.</p>
          ) : (
            reservations.map((r) => (
              <div key={r.id} className="border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900">{r.guestName} ({r.guests} guests) — <span className="capitalize text-orange-600">{r.bookingType}</span></p>
                  <p className="text-slate-500">{r.guestPhone || "No phone"} • {String(r.dateTime || "").replace("T", " ")} {r.tableName ? `• Table ${r.tableName}` : ""}</p>
                  {r.advanceAmount > 0 && <p className="text-emerald-700 font-bold">Advance: {inr(r.advanceAmount)}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                    r.status === "checked_in" ? "bg-emerald-100 text-emerald-700" : r.status === "waitlist" ? "bg-amber-100 text-amber-700" : "bg-orange-100 text-orange-700"
                  }`}>{r.status.replace("_", " ")}</span>
                  <button onClick={() => updateRes(r.id, "checked_in")} className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold cursor-pointer">Check-in</button>
                  <button onClick={() => updateRes(r.id, "completed")} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold cursor-pointer">Done</button>
                  <button onClick={() => updateRes(r.id, "cancelled")} className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold cursor-pointer">Cancel</button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ─── ROLE MATRIX & STAFF PIN SWITCH VIEW ─────────────────────────────────────
export function RoleMatrixView({ activeRole, onSwitchRole, onPinLoginSuccess, onOverridesUpdated }) {
  const [customRoles, setCustomRoles] = useState([]);
  const [roleOverrides, setRoleOverrides] = useState({});
  const [allTabs, setAllTabs] = useState([]);
  const [editingRole, setEditingRole] = useState(null);
  const [draftTabs, setDraftTabs] = useState([]);
  const [savingOverride, setSavingOverride] = useState(false);
  const [pinForm, setPinForm] = useState({ identifier: "", pin: "" });
  const [loggingIn, setLoggingIn] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/staff-panel/roles");
      const d = res.data?.data || {};
      setCustomRoles(d.customRoles || []);
      setRoleOverrides(d.roleOverrides || {});
      setAllTabs(d.allTabs || []);
    } catch {}
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (role) => {
    setEditingRole(role);
    const current = Array.isArray(roleOverrides[role.id]) ? roleOverrides[role.id] : role.allowedTabs;
    setDraftTabs(current.includes("*") ? [...allTabs] : [...current]);
  };

  const toggleDraftTab = (tabId) => {
    setDraftTabs((prev) =>
      prev.includes(tabId) ? prev.filter((t) => t !== tabId) : [...prev, tabId]
    );
  };

  const saveOverride = async () => {
    if (!editingRole) return;
    setSavingOverride(true);
    try {
      const res = await hotelApi.patch("/staff-panel/roles/overrides", {
        roleId: editingRole.id,
        allowedTabs: draftTabs,
      });
      const updated = res.data?.data?.overrides || { ...roleOverrides, [editingRole.id]: draftTabs };
      setRoleOverrides(updated);
      onOverridesUpdated?.(updated);
      toast.success(`Saved access for ${editingRole.label}!`);
      setEditingRole(null);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save role access");
    } finally {
      setSavingOverride(false);
    }
  };

  const handlePinLogin = async (e) => {
    e.preventDefault();
    setLoggingIn(true);
    try {
      const res = await hotelApi.post("/staff-panel/pin-login", pinForm);
      const staff = res.data?.data?.staff;
      if (staff) {
        toast.success(`Logged in as ${staff.name} (${staff.role})`);
        onPinLoginSuccess?.(staff);
        setPinForm({ identifier: "", pin: "" });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid staff PIN");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSelfCheckIn = async () => {
    try {
      await hotelApi.post("/staff-panel/attendance/check-in", { staffName: activeRole, role: activeRole, status: "present" });
      toast.success("Attendance marked present!");
    } catch {
      toast.error("Failed to mark attendance");
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-orange-600" /> Staff Roles &amp; Access Matrix
          </h2>
          <p className="text-slate-500">Same POS app dynamically changes sidebar, landing screen &amp; permissions for all 13 roles.</p>
        </div>
        <button onClick={handleSelfCheckIn} className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
          <UserCheck className="w-3.5 h-3.5" /> Mark My Attendance
        </button>
      </div>

      {/* Staff PIN Login on Shared POS Device */}
      <form onSubmit={handlePinLogin} className="bg-white rounded-2xl border border-orange-200 p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[180px]">
          <label className="font-bold text-slate-700 flex items-center gap-1 mb-1"><KeyRound className="w-3.5 h-3.5 text-orange-600" /> Staff PIN Switch (Phone / Name)</label>
          <input required placeholder="e.g. 9876543210 or Rahul" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={pinForm.identifier} onChange={(e) => setPinForm({ ...pinForm, identifier: e.target.value })} />
        </div>
        <div className="w-36">
          <label className="font-bold text-slate-700 block mb-1">4-Digit PIN</label>
          <input required type="password" maxLength={6} placeholder="••••" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={pinForm.pin} onChange={(e) => setPinForm({ ...pinForm, pin: e.target.value })} />
        </div>
        <button type="submit" disabled={loggingIn} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
          {loggingIn ? "Checking..." : "Switch Staff"}
        </button>
      </form>

      {/* Owner Per-Role Access Editor Modal */}
      {editingRole && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-2xl w-full p-5 space-y-4 max-h-[85vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-black text-base text-slate-900">Customize Access: {editingRole.label}</h3>
                <p className="text-slate-500">Staff will strictly only see the tabs you check below.</p>
              </div>
              <button onClick={() => setEditingRole(null)} className="px-2.5 py-1 rounded-lg bg-slate-100 font-bold cursor-pointer">Close</button>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {allTabs.map((t) => {
                const checked = draftTabs.includes(t);
                return (
                  <label
                    key={t}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border font-bold cursor-pointer capitalize ${
                      checked ? "bg-orange-50 border-orange-300 text-orange-800" : "bg-slate-50 border-slate-200 text-slate-500"
                    }`}
                  >
                    <input type="checkbox" checked={checked} onChange={() => toggleDraftTab(t)} />
                    <span>{t}</span>
                  </label>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button onClick={() => setEditingRole(null)} className="px-4 py-2 rounded-xl bg-slate-100 font-bold cursor-pointer">Cancel</button>
              <button onClick={saveOverride} disabled={savingOverride} className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
                {savingOverride ? "Saving..." : "Save Access"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* All Built-in Roles */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {POS_ROLES.map((r) => {
          const isCurrent = activeRole === r.id;
          const activeTabCount = Array.isArray(roleOverrides[r.id])
            ? roleOverrides[r.id].length
            : r.allowedTabs.includes("*")
            ? "ALL"
            : r.allowedTabs.length;
          return (
            <div key={r.id} className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-2.5 ${isCurrent ? "border-orange-500 ring-1 ring-orange-200" : "border-slate-200"}`}>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-black text-sm text-slate-900">{r.label}</h3>
                  <span className="px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 font-bold text-[10px]">{r.category}</span>
                </div>
                <p className="text-slate-500">{r.description}</p>
                <p className="text-[11px] font-bold text-slate-700">
                  <Clock className="w-3 h-3 inline mr-1 text-orange-600" />
                  Landing: <span className="uppercase">{r.defaultTab}</span> • Tabs: {activeTabCount}
                  {Array.isArray(roleOverrides[r.id]) && <span className="ml-1 text-orange-600">(Custom)</span>}
                </p>
                {r.approvalsRequired.length > 0 && (
                  <p className="text-[10px] text-amber-700 bg-amber-50 rounded-lg p-1.5">
                    <AlertTriangle className="w-3 h-3 inline mr-1" />
                    <strong>Approval req:</strong> {r.approvalsRequired.slice(0, 3).join(", ")}{r.approvalsRequired.length > 3 ? "…" : ""}
                  </p>
                )}
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => onSwitchRole?.(r.id)}
                  className={`flex-1 py-1.5 rounded-xl font-bold cursor-pointer ${
                    isCurrent ? "bg-emerald-600 text-white" : "bg-orange-600 hover:bg-orange-700 text-white"
                  }`}
                >
                  {isCurrent ? "Active" : `Preview`}
                </button>
                {r.id !== "owner" && (
                  <button
                    onClick={() => openEditor(r)}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-orange-50 hover:text-orange-700 font-bold cursor-pointer"
                  >
                    Edit Access
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Custom Roles */}
      {customRoles.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
          <h3 className="font-black text-slate-900 text-sm">Owner Custom Roles ({customRoles.length})</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {customRoles.map((cr) => {
              const permList = Array.isArray(cr.permissions)
                ? cr.permissions
                : cr.permissions && typeof cr.permissions === "object"
                ? Object.entries(cr.permissions).filter(([, v]) => Boolean(v)).map(([k]) => k)
                : typeof cr.permissions === "string" && cr.permissions.trim()
                ? cr.permissions.split(",").map((s) => s.trim()).filter(Boolean)
                : [];
              return (
                <div key={cr.id} className="border border-slate-200 rounded-xl p-3">
                  <p className="font-bold text-slate-900">{cr.name}</p>
                  <p className="text-slate-500 text-[11px]">{permList.length > 0 ? permList.join(", ") : "Custom permissions"}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
