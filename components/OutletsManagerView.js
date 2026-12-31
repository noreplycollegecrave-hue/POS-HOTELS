"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import {
  Store,
  Plus,
  Search,
  RefreshCw,
  MapPin,
  Users,
  Clock,
  MonitorSmartphone,
  Settings,
  X,
  Save,
  CreditCard,
} from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";

const FEATURE_LABELS = {
  pos: "POS Billing",
  kot: "KOT / Kitchen",
  tables: "Tables & Floor",
  inventory: "Inventory",
  expenses: "Expenses",
  shifts: "Cash & Shifts",
  crm: "Customers CRM",
  qrOrdering: "QR Ordering",
  whatsappReports: "WhatsApp Reports",
};

export default function OutletsManagerView() {
  const [outlets, setOutlets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [selected, setSelected] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [createForm, setCreateForm] = useState({ name: "", city: "", address: "", pincode: "", phone: "", employeeCount: 1 });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hotelApi.get("/outlets");
      setOutlets(res.data?.data?.outlets || []);
    } catch {
      toast.error("Failed to load outlets");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const filtered = useMemo(() => {
    if (!search.trim()) return outlets;
    const q = search.trim().toLowerCase();
    return outlets.filter(
      (o) =>
        o.id?.toLowerCase().includes(q) ||
        o.name?.toLowerCase().includes(q) ||
        o.businessName?.toLowerCase().includes(q) ||
        o.ownerName?.toLowerCase().includes(q) ||
        o.ownerPhone?.toLowerCase().includes(q) ||
        o.city?.toLowerCase().includes(q)
    );
  }, [outlets, search]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await hotelApi.post("/outlets", createForm);
      toast.success("New outlet added!");
      setShowCreate(false);
      setCreateForm({ name: "", city: "", address: "", pincode: "", phone: "", employeeCount: 1 });
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create outlet");
    } finally {
      setBusy(false);
    }
  };

  const openManage = (o) => {
    setSelected(o);
    setEditForm({
      name: o.name || "",
      city: o.city || "",
      address: o.address || "",
      pincode: o.pincode || "",
      phone: o.phone || "",
      status: o.status || "active",
      employeeCount: o.employeeCount || 1,
      features: { ...(o.features || {}) },
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await hotelApi.patch(`/outlets/${selected.id}`, editForm);
      toast.success("Outlet updated!");
      setSelected(null);
      load();
    } catch {
      toast.error("Failed to save outlet");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Outlet Management</h2>
          <p className="text-xs text-slate-500">Manage branches, features, active employees, devices &amp; status.</p>
        </div>
        <button onClick={() => setShowCreate(true)} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start">
          <Plus className="w-4 h-4 text-orange-400" /> Add Outlet
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, name, phone, business..." className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl" />
        </div>
        <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh ({filtered.length})
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-xs">
        {loading ? (
          <p className="col-span-full p-8 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">Loading outlets...</p>
        ) : filtered.length === 0 ? (
          <p className="col-span-full p-8 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">No outlets found.</p>
        ) : (
          filtered.map((o) => (
            <div key={o.id} className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-1.5"><Store className="w-4 h-4 text-orange-600" /> {o.name}</h3>
                  <p className="text-[10px] font-mono text-slate-400 mt-0.5">ID: {o.id}</p>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${o.status === "active" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                  {o.status}
                </span>
              </div>

              {(o.city || o.address) && (
                <p className="text-[11px] text-slate-500 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {[o.city, o.address].filter(Boolean).join(", ")}</p>
              )}

              <div className="grid grid-cols-2 gap-2 text-[11px] pt-1">
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[9px] font-bold uppercase text-slate-400">Plan</p>
                  <p className="font-bold text-slate-800 uppercase flex items-center gap-1"><CreditCard className="w-3 h-3 text-indigo-500" /> {o.subscriptionPlan} ({o.subscriptionStatus})</p>
                </div>
                <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                  <p className="text-[9px] font-bold uppercase text-slate-400">Staff / Devices</p>
                  <p className="font-bold text-slate-800 flex items-center gap-1"><Users className="w-3 h-3" /> {o.employeeCount} • <MonitorSmartphone className="w-3 h-3 text-blue-500" /> {o.connectedDevicesCount}</p>
                </div>
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Active: {o.lastActiveAt ? new Date(o.lastActiveAt).toLocaleString("en-IN") : "—"}</span>
                <span className="font-mono">v{o.appVersion}</span>
              </div>

              <button onClick={() => openManage(o)} className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                <Settings className="w-3.5 h-3.5 text-orange-400" /> Manage Outlet &amp; Features
              </button>
            </div>
          ))
        )}
      </div>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form onSubmit={handleCreate} className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-6 space-y-3 text-xs">
            <div className="flex items-center justify-between"><h3 className="text-base font-black">Add New Outlet</h3><button type="button" onClick={() => setShowCreate(false)}><X className="w-5 h-5 text-slate-400" /></button></div>
            <input required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} placeholder="Outlet / Branch Name *" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <div className="grid grid-cols-2 gap-2">
              <input value={createForm.city} onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })} placeholder="City" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input value={createForm.pincode} onChange={(e) => setCreateForm({ ...createForm, pincode: e.target.value })} placeholder="Pincode" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            </div>
            <input value={createForm.address} onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })} placeholder="Address" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <div className="grid grid-cols-2 gap-2">
              <input value={createForm.phone} onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })} placeholder="Contact Phone" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input type="number" min={1} value={createForm.employeeCount} onChange={(e) => setCreateForm({ ...createForm, employeeCount: Number(e.target.value) })} placeholder="Employees" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            </div>
            <button disabled={busy} type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">{busy ? "Creating..." : "Create Outlet"}</button>
          </form>
        </div>
      )}

      {selected && editForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <form onSubmit={handleSave} className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between"><h3 className="text-base font-black">{selected.name}</h3><button type="button" onClick={() => setSelected(null)}><X className="w-5 h-5 text-slate-400" /></button></div>
            <div className="grid grid-cols-2 gap-2.5">
              <input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} placeholder="Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl col-span-2" />
              <input value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} placeholder="City" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input type="number" min={1} value={editForm.employeeCount} onChange={(e) => setEditForm({ ...editForm, employeeCount: Number(e.target.value) })} placeholder="Employees" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} placeholder="Address" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl col-span-2" />
            </div>
            <div>
              <p className="text-[10px] font-black uppercase text-slate-400 mb-2">Enable / Disable Features</p>
              <div className="grid grid-cols-2 gap-2">
                {Object.entries(FEATURE_LABELS).map(([k, lbl]) => (
                  <label key={k} className={`p-2 rounded-xl border font-bold cursor-pointer flex items-center gap-2 ${editForm.features?.[k] ? "bg-emerald-50 border-emerald-200 text-emerald-800" : "bg-slate-50 border-slate-200 text-slate-500"}`}>
                    <input type="checkbox" checked={Boolean(editForm.features?.[k])} onChange={() => setEditForm((p) => ({ ...p, features: { ...p.features, [k]: !p.features?.[k] } }))} className="accent-emerald-600" />
                    {lbl}
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-between gap-2 pt-2 border-t border-slate-100">
              <button type="button" onClick={() => setEditForm({ ...editForm, status: editForm.status === "active" ? "suspended" : "active" })} className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 font-bold cursor-pointer">
                {editForm.status === "active" ? "Suspend Outlet" : "Activate Outlet"}
              </button>
              <button disabled={busy} type="submit" className="px-5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" /> Save Changes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
