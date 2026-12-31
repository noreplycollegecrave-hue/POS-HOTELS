"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import {
  CreditCard,
  RefreshCw,
  Save,
  Download,
  LifeBuoy,
  Printer,
  Bell,
  Languages,
  FileText,
  Sparkles,
  CheckCircle2,
  Package,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const TABS = [
  { id: "subscription", label: "Subscription & Plans", icon: CreditCard },
  { id: "pos-settings", label: "Printer / Billing / Tax", icon: Printer },
  { id: "prefs", label: "Alerts / Language / Export", icon: Bell },
  { id: "support", label: "Support Tickets", icon: LifeBuoy },
];

export default function SubscriptionSettingsView() {
  const [tab, setTab] = useState("subscription");
  const [data, setData] = useState(null);
  const [settings, setSettings] = useState(null);
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [ticketForm, setTicketForm] = useState({ subject: "", category: "billing", priority: "normal", message: "" });

  const load = useCallback(async () => {
    try {
      const res = await hotelApi.get("/subscription/overview");
      const d = res.data?.data;
      if (d) {
        setData(d);
        setSettings((prev) => prev || d.settings);
      }
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const submitSubRequest = async (payload, label) => {
    try {
      await hotelApi.post("/subscription/request", payload);
      toast.success(`${label} request submitted!`);
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || `Failed: ${label}`);
    }
  };

  const saveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const res = await hotelApi.patch("/subscription/settings", settings);
      setSettings(res.data?.data?.settings || settings);
      toast.success("Settings saved!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const updateSection = (section, key, val) =>
    setSettings((prev) => ({
      ...prev,
      [section]: { ...(prev?.[section] || {}), [key]: val },
    }));

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await hotelApi.get("/subscription/export");
      const blob = new Blob([JSON.stringify(res.data?.data || {}, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `business-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Business data exported!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const handleCreateTicket = async (e) => {
    e.preventDefault();
    if (!ticketForm.subject.trim()) return toast.error("Enter subject");
    try {
      await hotelApi.post("/subscription/tickets", ticketForm);
      setTicketForm({ subject: "", category: "billing", priority: "normal", message: "" });
      toast.success("Support ticket created!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create ticket");
    }
  };

  const toggleTicketStatus = async (ticket) => {
    const next = ticket.status === "open" ? "closed" : "open";
    try {
      await hotelApi.patch(`/subscription/tickets/${ticket.id}`, { status: next });
      toast.success(`Ticket marked ${next}`);
      load();
    } catch {
      toast.error("Failed to update ticket");
    }
  };

  const sub = data?.subscription || {};
  const plans = data?.plans || [];
  const addons = data?.addons || [];
  const invoices = data?.invoices || [];
  const tickets = data?.tickets || [];

  const priceFor = (p) =>
    billingCycle === "yearly"
      ? p.yearlyPrice
      : billingCycle === "quarterly"
      ? p.quarterlyPrice
      : billingCycle === "lifetime"
      ? p.lifetimePrice
      : p.monthlyPrice;

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-orange-600" /> Subscription &amp; Settings
          </h2>
          <p className="text-slate-500">Plans, renewals, add-ons, invoices, printer/tax/invoice settings, exports &amp; support • Live 10s sync</p>
        </div>
        <button
          onClick={load}
          className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-orange-50 text-slate-700 font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-3 py-2 rounded-xl font-bold inline-flex items-center gap-1.5 cursor-pointer border transition ${
                active
                  ? "bg-orange-600 text-white border-orange-600"
                  : "bg-white text-slate-700 border-slate-200 hover:bg-orange-50"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* ─── SUBSCRIPTION & PLANS ─── */}
      {tab === "subscription" && (
        <div className="space-y-4">
          <div className="bg-white rounded-2xl border border-orange-200 p-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase text-orange-600">Current Subscription</p>
              <h3 className="text-lg font-black text-slate-900 mt-0.5">{sub.planName || "Free Trial"}</h3>
              <p className="text-slate-500">
                Status: <span className="font-bold capitalize text-emerald-700">{sub.status || "trial"}</span>
                {" • "}Cycle: <span className="font-bold capitalize">{sub.billingCycle || "monthly"}</span>
                {sub.expiresAt ? ` • Expires: ${String(sub.expiresAt).slice(0, 10)}` : ""}
              </p>
              {sub.pendingPlanName && (
                <p className="text-amber-700 font-bold mt-1">Pending {sub.pendingAction}: {sub.pendingPlanName}</p>
              )}
            </div>
            <button
              onClick={() => submitSubRequest({ type: "renew", billingCycle }, "Renewal")}
              className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Renew Subscription
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-black text-slate-900 text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-orange-600" /> Available Plans
            </h3>
            <div className="flex gap-1 bg-white border border-slate-200 p-1 rounded-xl">
              {["monthly", "quarterly", "yearly", "lifetime"].map((c) => (
                <button
                  key={c}
                  onClick={() => setBillingCycle(c)}
                  className={`px-2.5 py-1 rounded-lg font-bold capitalize cursor-pointer ${
                    billingCycle === c ? "bg-orange-600 text-white" : "text-slate-600 hover:bg-orange-50"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {plans.length === 0 ? (
              <div className="col-span-3 bg-white rounded-2xl border border-slate-200 p-6 text-center text-slate-500">
                No active plans configured yet by Super Admin.
              </div>
            ) : (
              plans.map((p) => {
                const isCurrent = sub.planCode === p.code;
                const price = priceFor(p);
                return (
                  <div
                    key={p.id}
                    className={`bg-white rounded-2xl border p-4 flex flex-col justify-between gap-3 ${
                      isCurrent ? "border-orange-500 ring-1 ring-orange-200" : "border-slate-200"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <h4 className="font-black text-base text-slate-900">{p.name}</h4>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold text-[10px]">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="text-slate-500 mt-1">{p.description}</p>
                      <p className="text-2xl font-black text-orange-600 mt-2">
                        {inr(price)}
                        <span className="text-[11px] font-bold text-slate-400"> / {billingCycle}</span>
                      </p>
                      {p.limits && (
                        <ul className="mt-2 space-y-1 text-slate-600">
                          <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-600" /> {p.limits.maxOutlets} Outlets • {p.limits.maxEmployees} Staff</li>
                          <li className="flex items-center gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-600" /> {p.limits.maxDevices} Devices • {p.limits.whatsappMessageLimit} WA Msgs</li>
                        </ul>
                      )}
                    </div>
                    <button
                      onClick={() => submitSubRequest({ type: "upgrade", planId: p.id, billingCycle }, `Upgrade to ${p.name}`)}
                      disabled={billingCycle === "lifetime" && !p.isLifetimeEnabled}
                      className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-40 text-white font-bold cursor-pointer"
                    >
                      {isCurrent ? "Renew This Plan" : "Upgrade Plan"}
                    </button>
                  </div>
                );
              })
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4">
            <h3 className="font-black text-slate-900 text-sm mb-3 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-orange-600" /> Purchase Add-ons
            </h3>
            {addons.length === 0 ? (
              <p className="text-slate-500">No add-ons available right now.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {addons.map((a) => (
                  <div key={a.id} className="border border-slate-200 rounded-xl p-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{a.name}</p>
                      <p className="text-orange-600 font-black">{inr(a.price)}</p>
                    </div>
                    <button
                      onClick={() => submitSubRequest({ type: "addon", addonId: a.id }, `Add-on ${a.name}`)}
                      className="px-3 py-1.5 rounded-lg bg-orange-50 hover:bg-orange-100 text-orange-700 font-bold cursor-pointer"
                    >
                      Buy
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-4 overflow-x-auto">
            <h3 className="font-black text-slate-900 text-sm mb-3 flex items-center gap-1.5">
              <FileText className="w-4 h-4 text-orange-600" /> Subscription Invoices
            </h3>
            <table className="w-full text-left">
              <thead className="text-slate-500 border-b border-slate-100">
                <tr>
                  <th className="py-2 pr-3">Invoice</th>
                  <th className="py-2 pr-3">Description</th>
                  <th className="py-2 pr-3">Amount</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {invoices.length === 0 ? (
                  <tr><td colSpan={5} className="py-4 text-center text-slate-400">No invoices yet.</td></tr>
                ) : (
                  invoices.map((inv) => (
                    <tr key={inv.id} className="border-b border-slate-50">
                      <td className="py-2 pr-3 font-bold text-slate-900">{inv.invoiceNumber || inv.id.slice(0, 8)}</td>
                      <td className="py-2 pr-3">{inv.description || inv.planName || "Subscription"}</td>
                      <td className="py-2 pr-3 font-bold">{inr(inv.amount)}</td>
                      <td className="py-2 pr-3">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                          inv.status === "paid" || inv.status === "success"
                            ? "bg-emerald-100 text-emerald-700"
                            : inv.status === "failed"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-700"
                        }`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="py-2 text-slate-500">{String(inv.createdAt || "").slice(0, 10)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ─── PRINTER / BILLING / INVOICE / PAYMENT / TAX ─── */}
      {tab === "pos-settings" && settings && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="font-black text-slate-900 text-sm">Printer Settings</h3>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-slate-500 font-bold">Paper Width</span>
                  <select className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.printer.paperWidth} onChange={(e) => updateSection("printer", "paperWidth", e.target.value)}>
                    <option value="58mm">58mm Thermal</option>
                    <option value="80mm">80mm Thermal</option>
                    <option value="a4">A4 Laser</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-slate-500 font-bold">Connection</span>
                  <select className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.printer.printerType} onChange={(e) => updateSection("printer", "printerType", e.target.value)}>
                    <option value="thermal_usb">USB</option>
                    <option value="bluetooth">Bluetooth</option>
                    <option value="lan">LAN / Wi-Fi</option>
                  </select>
                </label>
              </div>
              <input placeholder="Printer Name / IP" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.printer.printerName} onChange={(e) => updateSection("printer", "printerName", e.target.value)} />
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.printer.autoPrintBill} onChange={(e) => updateSection("printer", "autoPrintBill", e.target.checked)} /> Auto Print Bill</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.printer.autoPrintKot} onChange={(e) => updateSection("printer", "autoPrintKot", e.target.checked)} /> Auto Print KOT</label>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="font-black text-slate-900 text-sm">Billing Settings</h3>
              <div className="grid grid-cols-2 gap-2">
                <input placeholder="Invoice Prefix" className="rounded-xl border border-slate-200 px-3 py-2" value={settings.billing.prefix} onChange={(e) => updateSection("billing", "prefix", e.target.value)} />
                <input type="number" placeholder="Next # Number" className="rounded-xl border border-slate-200 px-3 py-2" value={settings.billing.nextNumber} onChange={(e) => updateSection("billing", "nextNumber", Number(e.target.value))} />
              </div>
              <select className="w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.billing.defaultOrderType} onChange={(e) => updateSection("billing", "defaultOrderType", e.target.value)}>
                <option value="dine_in">Default: Dine-in</option>
                <option value="takeaway">Default: Takeaway</option>
                <option value="delivery">Default: Delivery</option>
                <option value="room_service">Default: Room Service</option>
              </select>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.billing.roundOff} onChange={(e) => updateSection("billing", "roundOff", e.target.checked)} /> Round-off Bill</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.billing.requireCustomerPhone} onChange={(e) => updateSection("billing", "requireCustomerPhone", e.target.checked)} /> Require Phone</label>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="font-black text-slate-900 text-sm">Invoice Customisation</h3>
              <input placeholder="Header Text (e.g. Welcome!)" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.invoice.headerText} onChange={(e) => updateSection("invoice", "headerText", e.target.value)} />
              <input placeholder="Footer Text" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.invoice.footerText} onChange={(e) => updateSection("invoice", "footerText", e.target.value)} />
              <input placeholder="Terms & Conditions" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.invoice.termsText} onChange={(e) => updateSection("invoice", "termsText", e.target.value)} />
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.invoice.showLogo} onChange={(e) => updateSection("invoice", "showLogo", e.target.checked)} /> Logo</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.invoice.showGst} onChange={(e) => updateSection("invoice", "showGst", e.target.checked)} /> GST</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.invoice.showFssai} onChange={(e) => updateSection("invoice", "showFssai", e.target.checked)} /> FSSAI</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.invoice.showQrPayment} onChange={(e) => updateSection("invoice", "showQrPayment", e.target.checked)} /> Pay QR</label>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="font-black text-slate-900 text-sm">Payment &amp; Tax Settings</h3>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.payment.cashEnabled} onChange={(e) => updateSection("payment", "cashEnabled", e.target.checked)} /> Cash</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.payment.upiEnabled} onChange={(e) => updateSection("payment", "upiEnabled", e.target.checked)} /> UPI</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.payment.cardEnabled} onChange={(e) => updateSection("payment", "cardEnabled", e.target.checked)} /> Card</label>
                <label className="inline-flex items-center gap-1.5 font-bold"><input type="checkbox" checked={!!settings.payment.creditEnabled} onChange={(e) => updateSection("payment", "creditEnabled", e.target.checked)} /> Credit</label>
              </div>
              <input placeholder="UPI ID (e.g. hotel@upi)" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.payment.upiId} onChange={(e) => updateSection("payment", "upiId", e.target.value)} />
              <div className="grid grid-cols-2 gap-2">
                <label className="inline-flex items-center gap-1.5 font-bold pt-1"><input type="checkbox" checked={!!settings.tax.gstEnabled} onChange={(e) => updateSection("tax", "gstEnabled", e.target.checked)} /> Enable GST</label>
                <select className="rounded-xl border border-slate-200 px-3 py-1.5" value={settings.tax.taxMode} onChange={(e) => updateSection("tax", "taxMode", e.target.value)}>
                  <option value="exclusive">Tax Exclusive</option>
                  <option value="inclusive">Tax Inclusive</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" step="0.1" placeholder="CGST %" className="rounded-xl border border-slate-200 px-3 py-2" value={settings.tax.cgstPercent} onChange={(e) => updateSection("tax", "cgstPercent", Number(e.target.value))} />
                <input type="number" step="0.1" placeholder="SGST %" className="rounded-xl border border-slate-200 px-3 py-2" value={settings.tax.sgstPercent} onChange={(e) => updateSection("tax", "sgstPercent", Number(e.target.value))} />
                <input type="number" step="0.1" placeholder="Service %" className="rounded-xl border border-slate-200 px-3 py-2" value={settings.tax.serviceChargePercent} onChange={(e) => updateSection("tax", "serviceChargePercent", Number(e.target.value))} />
              </div>
            </div>
          </div>

          <button
            onClick={saveSettings}
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save POS Settings"}
          </button>
        </div>
      )}

      {/* ─── NOTIFICATIONS / LANGUAGE / EXPORT ─── */}
      {tab === "prefs" && settings && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h3 className="font-black text-slate-900 text-sm flex items-center gap-1.5"><Bell className="w-4 h-4 text-orange-600" /> Notification Settings</h3>
            {[
              ["whatsappBill", "WhatsApp Digital Bill"],
              ["whatsappDailyReport", "Daily Sales Report on WhatsApp"],
              ["whatsappLowStock", "Low Stock Alerts"],
              ["whatsappFraudAlert", "Anti-Theft / Cancellation Alerts"],
              ["soundNewOrder", "Sound Alert on New Order"],
              ["emailReports", "Scheduled Email Reports"],
            ].map(([k, lbl]) => (
              <label key={k} className="flex items-center justify-between py-1 border-b border-slate-50 font-bold">
                <span>{lbl}</span>
                <input type="checkbox" checked={!!settings.notifications[k]} onChange={(e) => updateSection("notifications", k, e.target.checked)} />
              </label>
            ))}
            <button onClick={saveSettings} disabled={saving} className="mt-2 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
              <Save className="w-3.5 h-3.5" /> Save Preferences
            </button>
          </div>

          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="font-black text-slate-900 text-sm flex items-center gap-1.5"><Languages className="w-4 h-4 text-orange-600" /> Language Settings</h3>
              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-slate-500 font-bold">Dashboard Language</span>
                  <select className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.language.uiLanguage} onChange={(e) => updateSection("language", "uiLanguage", e.target.value)}>
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="hinglish">Hinglish</option>
                  </select>
                </label>
                <label className="block">
                  <span className="text-slate-500 font-bold">Invoice Language</span>
                  <select className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2" value={settings.language.invoiceLanguage} onChange={(e) => updateSection("language", "invoiceLanguage", e.target.value)}>
                    <option value="en">English</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                  </select>
                </label>
              </div>
              <button onClick={saveSettings} disabled={saving} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Save className="w-3.5 h-3.5" /> Save Language
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
              <h3 className="font-black text-slate-900 text-sm flex items-center gap-1.5"><Download className="w-4 h-4 text-orange-600" /> Business Data Export</h3>
              <p className="text-slate-500">Download full JSON backup of hotel profile, menu, orders, inventory, expenses, customers &amp; staff.</p>
              <button onClick={handleExport} disabled={exporting} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer">
                <Download className="w-3.5 h-3.5" /> {exporting ? "Exporting..." : "Download Full Backup (JSON)"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── SUPPORT TICKETS ─── */}
      {tab === "support" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form onSubmit={handleCreateTicket} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
            <h3 className="font-black text-slate-900 text-sm">Raise Support Ticket</h3>
            <input required placeholder="Subject" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} />
            <div className="grid grid-cols-2 gap-2">
              <select className="rounded-xl border border-slate-200 px-3 py-2" value={ticketForm.category} onChange={(e) => setTicketForm({ ...ticketForm, category: e.target.value })}>
                <option value="billing">Billing / Plan</option>
                <option value="technical">Technical Issue</option>
                <option value="whatsapp">WhatsApp / OTP</option>
                <option value="printer">Printer / Hardware</option>
                <option value="general">General</option>
              </select>
              <select className="rounded-xl border border-slate-200 px-3 py-2" value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
              </select>
            </div>
            <textarea rows={3} placeholder="Describe your issue..." className="w-full rounded-xl border border-slate-200 px-3 py-2" value={ticketForm.message} onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })} />
            <button type="submit" className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">
              Submit Ticket
            </button>
          </form>

          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
            <h3 className="font-black text-slate-900 text-sm">My Support Tickets ({tickets.length})</h3>
            {tickets.length === 0 ? (
              <p className="text-slate-400 py-4 text-center">No support tickets yet.</p>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{t.ticketNo} — {t.subject}</p>
                    <p className="text-slate-500 capitalize">{t.category} • {t.priority} • {String(t.createdAt || "").slice(0, 10)}</p>
                    {t.message && <p className="text-slate-600 mt-1">{t.message}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${t.status === "open" ? "bg-amber-100 text-amber-700" : "bg-emerald-100 text-emerald-700"}`}>
                      {t.status}
                    </span>
                    <button onClick={() => toggleTicketStatus(t)} className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer">
                      {t.status === "open" ? "Close" : "Reopen"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
