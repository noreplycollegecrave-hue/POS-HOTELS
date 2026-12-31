"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  Users2,
  Plus,
  RefreshCw,
  MessageCircle,
  LogOut,
  Trash2,
  Shield,
  CalendarDays,
  Wallet,
  History,
  Edit3,
  X,
  Save,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const PERM_KEYS = ["pos", "orders", "tables", "menu", "inventory", "expenses", "reports", "staff"];

export default function StaffManagementFullView() {
  const [subView, setSubView] = useState("employees"); // employees | roles | leaves | payroll | history
  const [data, setData] = useState({ staff: [], roles: [], leaves: [], outlets: [], payrollRuns: [], activity: [], today: "" });
  const [form, setForm] = useState({ name: "", phone: "", role: "cashier", outletId: "", shift: "morning", salary: "", incentives: "", overtimePay: "" });
  const [roleForm, setRoleForm] = useState({ name: "", permissions: { pos: true, orders: true, tables: true } });
  const [leaveForm, setLeaveForm] = useState({ staffId: "", date: "", reason: "" });
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [editMember, setEditMember] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/staff/overview");
      setData(res.data?.data || { staff: [], roles: [], leaves: [], outlets: [], payrollRuns: [], activity: [], today: "" });
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const addEmployee = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || busy) return;
    setBusy(true);
    const out = data.outlets.find((o) => o.id === form.outletId);
    try {
      await hotelApi.post("/staff", {
        ...form,
        outletName: out?.name || "Main Outlet",
        salary: Number(form.salary || 0),
        incentives: Number(form.incentives || 0),
        overtimePay: Number(form.overtimePay || 0),
      });
      setForm({ name: "", phone: "", role: "cashier", outletId: "", shift: "morning", salary: "", incentives: "", overtimePay: "" });
      toast.success("Employee added!");
      load();
    } catch {
      toast.error("Failed to add employee");
    } finally {
      setBusy(false);
    }
  };

  const inviteWhatsApp = async (m) => {
    const clean = String(m.phone || "").replace(/\D/g, "");
    const msg = `Hi ${m.name}! You've been invited to join our College Crave POS team as *${m.role}* (${m.shift} shift).\nPortal: https://pos.collegecrave.in/login`;
    window.open(`https://wa.me/${clean.length === 10 ? `91${clean}` : clean}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
    try {
      await hotelApi.patch(`/staff/${m.id}`, { markInvited: true });
      load();
    } catch {}
  };

  const markAttendance = async (staffId, status) => {
    try {
      await hotelApi.post("/staff/attendance", { staffId, status, date: data.today });
      toast.success(`Marked ${status}`);
      load();
    } catch {
      toast.error("Attendance update failed");
    }
  };

  const forceLogout = async (m) => {
    try {
      await hotelApi.post(`/staff/${m.id}/force-logout`, {});
      toast.success(`${m.name} force logged out!`);
      load();
    } catch {
      toast.error("Force logout failed");
    }
  };

  const removeEmployee = async (m) => {
    if (!window.confirm(`Remove ${m.name}?`)) return;
    try {
      await hotelApi.delete(`/staff/${m.id}`);
      toast.success("Employee removed");
      load();
    } catch {
      toast.error("Failed to remove");
    }
  };

  const saveEdit = async (e) => {
    e.preventDefault();
    if (!editMember) return;
    try {
      await hotelApi.patch(`/staff/${editMember.id}`, {
        name: editMember.name,
        phone: editMember.phone,
        role: editMember.role,
        shift: editMember.shift,
        salary: Number(editMember.salary || 0),
        incentives: Number(editMember.incentives || 0),
        overtimePay: Number(editMember.overtimePay || 0),
      });
      toast.success("Employee profile saved!");
      setEditMember(null);
      load();
    } catch {
      toast.error("Failed to save");
    }
  };

  const addCustomRole = async (e) => {
    e.preventDefault();
    if (!roleForm.name.trim()) return;
    try {
      await hotelApi.post("/staff/roles", roleForm);
      setRoleForm({ name: "", permissions: { pos: true, orders: true, tables: true } });
      toast.success("Custom role created!");
      load();
    } catch (err) {
      const status = err?.response?.status;
      const msg =
        err?.response?.data?.message ||
        (status === 404
          ? "Backend route /staff/roles missing — please redeploy backend/ to Cloud Run."
          : `Failed to create role${status ? ` (HTTP ${status})` : ""}`);
      toast.error(msg);
    }
  };

  const addLeave = async (e) => {
    e.preventDefault();
    const s = data.staff.find((x) => x.id === leaveForm.staffId);
    if (!leaveForm.staffId || !leaveForm.date) return;
    try {
      await hotelApi.post("/staff/leaves", { ...leaveForm, staffName: s?.name || "" });
      setLeaveForm({ staffId: "", date: "", reason: "" });
      toast.success("Leave request recorded");
      load();
    } catch {
      toast.error("Failed to add leave");
    }
  };

  const decideLeave = async (id, status) => {
    try {
      await hotelApi.patch(`/staff/leaves/${id}`, { status });
      toast.success(`Leave ${status}`);
      load();
    } catch {}
  };

  const runPayroll = async (status) => {
    try {
      await hotelApi.post("/staff/payroll", { month, status });
      toast.success("Payroll generated (Salary + Incentives + OT)!");
      load();
    } catch {
      toast.error("Payroll failed");
    }
  };

  const roleOptions = ["manager", "cashier", "waiter", "captain", "chef", "accountant", ...data.roles.map((r) => r.name)];

  return (
    <div className="space-y-4 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Users2 className="w-5 h-5 text-orange-600" /> Staff Management
          </h2>
          <p className="text-slate-500">Employees, WhatsApp invites, roles, attendance, leaves, salary &amp; payroll.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 gap-1">
            {[
              { id: "employees", label: `Team (${data.staff.length})` },
              { id: "roles", label: "Roles & Perms" },
              { id: "leaves", label: `Leaves (${data.leaves.length})` },
              { id: "payroll", label: "Payroll" },
              { id: "history", label: "Activity" },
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

      {/* TEAM & ATTENDANCE */}
      {subView === "employees" && (
        <div className="space-y-4">
          <form onSubmit={addEmployee} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl col-span-2" />
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="WhatsApp #" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              {roleOptions.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
            <select value={form.outletId} onChange={(e) => setForm({ ...form, outletId: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="">Main Outlet</option>
              {data.outlets.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
            <select value={form.shift} onChange={(e) => setForm({ ...form, shift: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="morning">Morning</option>
              <option value="evening">Evening</option>
              <option value="night">Night</option>
              <option value="full_day">Full Day</option>
            </select>
            <input type="number" min="0" value={form.salary} onChange={(e) => setForm({ ...form, salary: e.target.value })} placeholder="Salary ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" disabled={busy} className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.staff.length === 0 ? (
              <p className="col-span-full p-10 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">No employees added yet.</p>
            ) : (
              data.staff.map((m) => (
                <div key={m.id} className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-black text-sm text-slate-900">{m.name} <span className="text-[10px] font-bold uppercase text-orange-600 ml-1">{m.role}</span></p>
                      <p className="text-[10px] text-slate-500">{m.outletName || "Main Outlet"} • {m.shift} shift • {m.phone || "—"}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-black text-slate-900">{inr(Number(m.salary || 0) + Number(m.incentives || 0) + Number(m.overtimePay || 0))}/mo</p>
                      <p className="text-[10px] text-slate-400">{m.ordersHandled || 0} ord • {inr(m.salesGenerated || 0)}</p>
                    </div>
                  </div>

                  {/* Attendance Buttons */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-bold text-slate-400 mr-1">Today:</span>
                    {["present", "half_day", "absent"].map((st) => (
                      <button key={st} onClick={() => markAttendance(m.id, st)} className={`px-2 py-1 rounded-lg text-[10px] font-bold capitalize cursor-pointer ${m.todayAttendance === st ? (st === "present" ? "bg-emerald-600 text-white" : st === "absent" ? "bg-rose-600 text-white" : "bg-amber-500 text-white") : "bg-slate-100 text-slate-600"}`}>
                        {st.replace("_", " ")}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-100">
                    <button onClick={() => inviteWhatsApp(m)} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                      <MessageCircle className="w-3 h-3" /> WA Invite
                    </button>
                    <button onClick={() => setEditMember({ ...m })} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                      <Edit3 className="w-3 h-3" /> Edit / OT
                    </button>
                    <button onClick={() => forceLogout(m)} className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                      <LogOut className="w-3 h-3" /> Force Logout
                    </button>
                    <button onClick={() => removeEmployee(m)} className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 cursor-pointer ml-auto">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* CUSTOM ROLES & PERMISSIONS */}
      {subView === "roles" && (
        <div className="space-y-4">
          <form onSubmit={addCustomRole} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
            <p className="font-black text-slate-900 flex items-center gap-1.5"><Shield className="w-4 h-4 text-orange-600" /> Create Custom Role</p>
            <input required value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} placeholder="Role name (e.g. Floor Captain)" className="w-full sm:w-72 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <div className="flex flex-wrap gap-2">
              {PERM_KEYS.map((k) => (
                <label key={k} className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-1.5 cursor-pointer font-bold uppercase text-[10px]">
                  <input type="checkbox" checked={Boolean(roleForm.permissions[k])} onChange={(e) => setRoleForm({ ...roleForm, permissions: { ...roleForm.permissions, [k]: e.target.checked } })} className="accent-orange-600" />
                  {k}
                </label>
              ))}
            </div>
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">+ Save Custom Role</button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.roles.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1.5">
                <p className="font-black text-slate-900">{r.name}</p>
                <div className="flex flex-wrap gap-1">
                  {Object.entries(r.permissions || {}).filter(([, v]) => v).map(([k]) => (
                    <span key={k} className="px-2 py-0.5 rounded bg-orange-50 text-orange-700 text-[9px] font-black uppercase">{k}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LEAVES */}
      {subView === "leaves" && (
        <div className="space-y-4">
          <form onSubmit={addLeave} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-2.5">
            <select required value={leaveForm.staffId} onChange={(e) => setLeaveForm({ ...leaveForm, staffId: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="">Select Employee...</option>
              {data.staff.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
            <input required type="date" value={leaveForm.date} onChange={(e) => setLeaveForm({ ...leaveForm, date: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} placeholder="Reason" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <CalendarDays className="w-3.5 h-3.5" /> Add Leave
            </button>
          </form>
          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
            {data.leaves.map((l) => (
              <div key={l.id} className="p-3.5 flex items-center justify-between gap-2">
                <div><p className="font-bold text-slate-900">{l.staffName} — {l.date}</p><p className="text-[10px] text-slate-500">{l.reason || "Leave"}</p></div>
                {l.status === "pending" ? (
                  <div className="flex gap-1.5">
                    <button onClick={() => decideLeave(l.id, "approved")} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] cursor-pointer">Approve</button>
                    <button onClick={() => decideLeave(l.id, "rejected")} className="px-2.5 py-1 rounded-lg bg-rose-600 text-white font-bold text-[10px] cursor-pointer">Reject</button>
                  </div>
                ) : (
                  <span className="text-[10px] font-black uppercase text-slate-500">{l.status}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PAYROLL */}
      {subView === "payroll" && (
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-white border border-slate-200 flex flex-wrap items-center gap-3">
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
            <button onClick={() => runPayroll("pending")} className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer"><Wallet className="w-3.5 h-3.5" /> Generate Payroll</button>
            <button onClick={() => runPayroll("paid")} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">Mark Paid Run</button>
          </div>
          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
            {data.payrollRuns.map((r) => (
              <div key={r.id} className="p-4 flex items-center justify-between">
                <div><p className="font-black text-slate-900">{r.month}</p><p className="text-slate-500">{r.staffCount} staff (Salary + Incentives + OT)</p></div>
                <div className="text-right"><p className="font-black text-slate-900">{inr(r.totalAmount)}</p><span className="text-[10px] font-black uppercase text-emerald-700">{r.status}</span></div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ACTIVITY HISTORY */}
      {subView === "history" && (
        <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
          {data.activity.length === 0 ? (
            <p className="p-10 text-center text-slate-400">No staff activity logs yet.</p>
          ) : (
            data.activity.map((a) => (
              <div key={a.id} className="p-3.5 flex items-center justify-between gap-2">
                <div><p className="font-bold text-slate-900 flex items-center gap-1"><History className="w-3.5 h-3.5 text-orange-500" /> {a.action}</p><p className="text-[11px] text-slate-600">{a.message}</p></div>
                <span className="text-[10px] text-slate-400 whitespace-nowrap">{new Date(a.createdAt).toLocaleString("en-IN", { dateStyle: "short", timeStyle: "short" })}</span>
              </div>
            ))
          )}
        </div>
      )}

      {/* Edit Employee Modal (Salary, Incentives, Overtime) */}
      {editMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <form onSubmit={saveEdit} className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900">Edit — {editMember.name}</h4>
              <button type="button" onClick={() => setEditMember(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <input required value={editMember.name} onChange={(e) => setEditMember({ ...editMember, name: e.target.value })} placeholder="Name" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={editMember.phone} onChange={(e) => setEditMember({ ...editMember, phone: e.target.value })} placeholder="Phone" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <div className="grid grid-cols-3 gap-2">
              <label className="space-y-0.5"><span className="text-[9px] font-bold uppercase text-slate-400">Salary ₹</span><input type="number" min="0" value={editMember.salary} onChange={(e) => setEditMember({ ...editMember, salary: e.target.value })} className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg" /></label>
              <label className="space-y-0.5"><span className="text-[9px] font-bold uppercase text-slate-400">Incentive ₹</span><input type="number" min="0" value={editMember.incentives} onChange={(e) => setEditMember({ ...editMember, incentives: e.target.value })} className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg" /></label>
              <label className="space-y-0.5"><span className="text-[9px] font-bold uppercase text-slate-400">Overtime ₹</span><input type="number" min="0" value={editMember.overtimePay} onChange={(e) => setEditMember({ ...editMember, overtimePay: e.target.value })} className="w-full px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg" /></label>
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Save className="w-3.5 h-3.5" /> Save Changes
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
