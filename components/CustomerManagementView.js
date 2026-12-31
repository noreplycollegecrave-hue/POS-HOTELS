"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  Users,
  Plus,
  RefreshCw,
  Gift,
  Star,
  AlertCircle,
  Cake,
  Crown,
  X,
  CheckCircle2,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function CustomerManagementView() {
  const [subView, setSubView] = useState("customers"); // customers | feedback | memberships | giftcards
  const [data, setData] = useState({ kpis: {}, customers: [], feedback: [], memberships: [], giftCards: [] });
  const [form, setForm] = useState({ name: "", phone: "", email: "", birthday: "", anniversary: "", creditLimit: "" });
  const [fbForm, setFbForm] = useState({ customerName: "", customerPhone: "", type: "feedback", rating: 5, message: "" });
  const [memForm, setMemForm] = useState({ name: "", price: "", durationDays: 30, benefits: "" });
  const [gcForm, setGcForm] = useState({ code: "", amount: 500, recipientName: "", recipientPhone: "" });
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/crm/overview");
      setData(res.data?.data || { kpis: {}, customers: [], feedback: [], memberships: [], giftCards: [] });
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const addCustomer = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || busy) return;
    setBusy(true);
    try {
      await hotelApi.post("/crm/customers", { ...form, creditLimit: Number(form.creditLimit || 0) });
      setForm({ name: "", phone: "", email: "", birthday: "", anniversary: "", creditLimit: "" });
      toast.success("Customer added!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add customer");
    } finally {
      setBusy(false);
    }
  };

  const adjustCustomer = async (cust, payload, msg) => {
    try {
      await hotelApi.patch(`/crm/customers/${cust.id}`, payload);
      toast.success(msg);
      load();
      setSelected(null);
    } catch {
      toast.error("Update failed");
    }
  };

  const addFeedback = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/crm/feedback", fbForm);
      setFbForm({ customerName: "", customerPhone: "", type: "feedback", rating: 5, message: "" });
      toast.success("Saved!");
      load();
    } catch {
      toast.error("Failed to save");
    }
  };

  const resolveFeedback = async (id) => {
    try { await hotelApi.patch(`/crm/feedback/${id}/resolve`, {}); toast.success("Marked resolved"); load(); } catch {}
  };

  const addMembership = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/crm/memberships", memForm);
      setMemForm({ name: "", price: "", durationDays: 30, benefits: "" });
      toast.success("Membership plan created!");
      load();
    } catch { toast.error("Failed to create plan"); }
  };

  const issueGiftCard = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/crm/gift-cards", gcForm);
      setGcForm({ code: "", amount: 500, recipientName: "", recipientPhone: "" });
      toast.success("Gift card issued!");
      load();
    } catch { toast.error("Failed to issue gift card"); }
  };

  const { kpis = {}, customers = [], feedback = [], memberships = [], giftCards = [] } = data;

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Users className="w-5 h-5 text-orange-600" /> Customer Management (CRM)
          </h2>
          <p className="text-slate-500">Profiles, credit, loyalty points, feedback, complaints, memberships &amp; gift cards.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap p-1 rounded-xl bg-slate-100 gap-1">
            {[
              { id: "customers", label: `Customers (${customers.length})` },
              { id: "feedback", label: `Feedback (${feedback.length})` },
              { id: "memberships", label: "Memberships" },
              { id: "giftcards", label: "Gift Cards" },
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

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white">
          <p className="text-[10px] font-bold uppercase opacity-85">Customers</p>
          <p className="text-2xl font-black mt-0.5">{kpis.customerCount || 0}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Total Outstanding</p>
          <p className="text-xl font-black text-rose-600 mt-0.5">{inr(kpis.totalOutstanding)}</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Reward Points Pool</p>
          <p className="text-xl font-black text-orange-600 mt-0.5">{kpis.totalPoints || 0} pts</p>
        </div>
        <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
          <p className="text-[10px] font-bold uppercase text-slate-400">Open Complaints</p>
          <p className={`text-xl font-black mt-0.5 ${(kpis.openComplaints || 0) > 0 ? "text-rose-600" : "text-emerald-600"}`}>{kpis.openComplaints || 0}</p>
        </div>
      </div>

      {/* CUSTOMERS DATABASE */}
      {subView === "customers" && (
        <div className="space-y-4">
          <form onSubmit={addCustomer} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="Phone" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="Email" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="date" value={form.birthday} onChange={(e) => setForm({ ...form, birthday: e.target.value })} title="Birthday" className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="date" value={form.anniversary} onChange={(e) => setForm({ ...form, anniversary: e.target.value })} title="Anniversary" className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="number" min="0" value={form.creditLimit} onChange={(e) => setForm({ ...form, creditLimit: e.target.value })} placeholder="Credit Limit ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" disabled={busy} className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Add
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {customers.length === 0 ? (
              <p className="col-span-full p-10 text-center text-slate-400 bg-white rounded-3xl border border-slate-200">No customers yet.</p>
            ) : (
              customers.map((c) => (
                <div key={c.id} className="p-4 rounded-3xl bg-white border border-slate-200 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-black text-sm text-slate-900 flex items-center gap-1.5">
                        {c.name}
                        <span className="px-1.5 py-0.5 rounded bg-orange-50 text-orange-700 text-[9px] font-black inline-flex items-center gap-0.5"><Crown className="w-2.5 h-2.5" /> {c.tier}</span>
                      </p>
                      <p className="text-[10px] text-slate-500">{c.phone || "—"}{c.email ? ` • ${c.email}` : ""}</p>
                    </div>
                    <button onClick={() => setSelected(c)} className="px-2.5 py-1 rounded-lg bg-orange-600 text-white font-bold text-[10px] cursor-pointer">Profile</button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center bg-slate-50 p-2 rounded-xl text-[10px]">
                    <div><p className="text-slate-400 font-bold">Spent</p><p className="font-black">{inr(c.totalSpent)}</p></div>
                    <div><p className="text-slate-400 font-bold">Points</p><p className="font-black text-orange-600">{c.rewardPoints || 0}</p></div>
                    <div><p className="text-slate-400 font-bold">Due</p><p className={`font-black ${(c.outstandingBalance || 0) > 0 ? "text-rose-600" : "text-emerald-600"}`}>{inr(c.outstandingBalance)}</p></div>
                  </div>
                  {(c.birthday || c.anniversary) && (
                    <p className="text-[10px] text-slate-500 flex items-center gap-2">
                      {c.birthday && <span className="inline-flex items-center gap-0.5"><Cake className="w-3 h-3 text-pink-500" /> {c.birthday}</span>}
                      {c.anniversary && <span>Anniv: {c.anniversary}</span>}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* FEEDBACK & COMPLAINTS */}
      {subView === "feedback" && (
        <div className="space-y-4">
          <form onSubmit={addFeedback} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input required value={fbForm.customerName} onChange={(e) => setFbForm({ ...fbForm, customerName: e.target.value })} placeholder="Customer Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <select value={fbForm.type} onChange={(e) => setFbForm({ ...fbForm, type: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="feedback">Feedback</option>
              <option value="complaint">Complaint</option>
            </select>
            <input type="number" min="1" max="5" value={fbForm.rating} onChange={(e) => setFbForm({ ...fbForm, rating: Number(e.target.value) })} placeholder="Rating (1-5)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input required value={fbForm.message} onChange={(e) => setFbForm({ ...fbForm, message: e.target.value })} placeholder="Message..." className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">+ Save</button>
          </form>
          <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
            {feedback.map((f) => (
              <div key={f.id} className="p-3.5 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold text-slate-900 flex items-center gap-1.5">
                    {f.type === "complaint" ? <AlertCircle className="w-3.5 h-3.5 text-rose-600" /> : <Star className="w-3.5 h-3.5 text-amber-500" />}
                    {f.customerName} ({f.rating}★)
                  </p>
                  <p className="text-[11px] text-slate-600">{f.message}</p>
                </div>
                {f.type === "complaint" && f.status !== "resolved" ? (
                  <button onClick={() => resolveFeedback(f.id)} className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer">
                    <CheckCircle2 className="w-3 h-3" /> Resolve
                  </button>
                ) : (
                  <span className="text-[10px] font-black uppercase text-slate-400">{f.status}</span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MEMBERSHIPS */}
      {subView === "memberships" && (
        <div className="space-y-4">
          <form onSubmit={addMembership} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input required value={memForm.name} onChange={(e) => setMemForm({ ...memForm, name: e.target.value })} placeholder="Plan (e.g. Gold Club)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold" />
            <input required type="number" min="0" value={memForm.price} onChange={(e) => setMemForm({ ...memForm, price: e.target.value })} placeholder="Price ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input type="number" min="1" value={memForm.durationDays} onChange={(e) => setMemForm({ ...memForm, durationDays: e.target.value })} placeholder="Days" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={memForm.benefits} onChange={(e) => setMemForm({ ...memForm, benefits: e.target.value })} placeholder="Benefits (10% off)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">+ Add Plan</button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {memberships.map((m) => (
              <div key={m.id} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-1">
                <p className="font-black text-slate-900">{m.name}</p>
                <p className="text-orange-600 font-black">{inr(m.price)} / {m.durationDays} days</p>
                <p className="text-slate-500 text-[11px]">{m.benefits || "Special member perks"}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* GIFT CARDS */}
      {subView === "giftcards" && (
        <div className="space-y-4">
          <form onSubmit={issueGiftCard} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <input value={gcForm.code} onChange={(e) => setGcForm({ ...gcForm, code: e.target.value.toUpperCase() })} placeholder="Code (auto if blank)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase" />
            <input required type="number" min="1" value={gcForm.amount} onChange={(e) => setGcForm({ ...gcForm, amount: e.target.value })} placeholder="Amount ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={gcForm.recipientName} onChange={(e) => setGcForm({ ...gcForm, recipientName: e.target.value })} placeholder="Recipient Name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <input value={gcForm.recipientPhone} onChange={(e) => setGcForm({ ...gcForm, recipientPhone: e.target.value })} placeholder="Phone" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
            <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
              <Gift className="w-3.5 h-3.5" /> Issue Card
            </button>
          </form>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {giftCards.map((g) => (
              <div key={g.id} className="p-4 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white space-y-1">
                <p className="font-mono font-black text-base">{g.code}</p>
                <p className="text-xl font-black">{inr(g.balance)}</p>
                <p className="text-[10px] opacity-85">{g.recipientName || "Bearer"} • {g.status}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOMER PROFILE MODAL */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-md p-5 space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h4 className="font-black text-base text-slate-900">{selected.name}</h4>
                <p className="text-slate-500">{selected.phone} • {selected.tier} Tier • {selected.orderCount} Orders</p>
              </div>
              <button onClick={() => setSelected(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => adjustCustomer(selected, { pointsDelta: 50 }, "+50 points added!")} className="px-3 py-1.5 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">+50 Points</button>
              <button onClick={() => adjustCustomer(selected, { pointsDelta: -50 }, "50 points redeemed!")} className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 font-bold cursor-pointer">-50 Points</button>
              <button onClick={() => { const amt = Number(window.prompt("Add credit due (₹):", "200") || 0); if (amt > 0) adjustCustomer(selected, { creditDelta: amt }, "Credit recorded"); }} className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 font-bold cursor-pointer">+ Credit Due</button>
              <button onClick={() => { const amt = Number(window.prompt("Receive credit payment (₹):", String(selected.outstandingBalance || 0)) || 0); if (amt > 0) adjustCustomer(selected, { creditDelta: -amt }, "Payment received"); }} className="px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 font-bold cursor-pointer">Clear Due</button>
            </div>
            <div className="space-y-1.5 max-h-48 overflow-y-auto border-t border-slate-100 pt-2">
              <p className="text-[10px] font-black uppercase text-slate-400">Order History</p>
              {(selected.recentOrders || []).length === 0 ? <p className="text-slate-400">No linked orders yet.</p> : selected.recentOrders.map((o) => (
                <div key={o.id} className="flex justify-between py-1 border-b border-slate-50">
                  <span className="font-mono font-bold">#{o.orderNumber}</span>
                  <span className="font-black">₹{o.totalAmount}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
