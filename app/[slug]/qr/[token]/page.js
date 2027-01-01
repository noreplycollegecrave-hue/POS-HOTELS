"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useParams } from "next/navigation";
import {
  ShoppingBag,
  Plus,
  Minus,
  Search,
  BellRing,
  Droplets,
  ReceiptText,
  CheckCircle2,
  MapPin,
  Clock,
  UtensilsCrossed,
  Sparkles,
  BedDouble,
  ShieldCheck,
} from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "https://college-crave-backend-224808412043.asia-south1.run.app";
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function SecureTokenQrMenuPage() {
  const { token } = useParams();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [qr, setQr] = useState(null);
  const [hotel, setHotel] = useState(null);
  const [settings, setSettings] = useState(null);
  const [menu, setMenu] = useState([]);
  const [navTab, setNavTab] = useState("menu"); // menu | orders | cart | service | bill

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState({});
  const [note, setNote] = useState("");

  // Session & WhatsApp OTP
  const sessionKey = `cc_qr_sess_${token}`;
  const [sessionToken, setSessionToken] = useState("");
  const [verifiedPhone, setVerifiedPhone] = useState("");
  const [verifiedName, setVerifiedName] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [guestNameInput, setGuestNameInput] = useState("");
  const [guestEmailInput, setGuestEmailInput] = useState("");
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [returningName, setReturningName] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [busyOtp, setBusyOtp] = useState(false);
  const [placing, setPlacing] = useState(false);

  const [runningBill, setRunningBill] = useState({ orders: [], subtotal: 0, grandTotal: 0 });
  const [toastMsg, setToastMsg] = useState("");

  const flash = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3200);
  };

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = JSON.parse(localStorage.getItem(sessionKey) || "null");
        if (saved?.sessionToken) {
          setSessionToken(saved.sessionToken);
          setVerifiedPhone(saved.phone || "");
          setVerifiedName(saved.guestName || "");
        }
      } catch {}
    }
  }, [sessionKey]);

  const loadToken = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/token/${encodeURIComponent(String(token))}/resolve`);
      const json = await r.json();
      if (!r.ok) {
        setErrorMsg(json?.message || "Invalid or disabled QR code.");
        return;
      }
      const d = json.data || {};
      setQr(d.qr);
      setHotel(d.hotel);
      setSettings(d.settings);
      setMenu(d.menu || []);
      setErrorMsg("");
    } catch {
      setErrorMsg("Could not connect to restaurant menu.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  const loadBill = useCallback(async () => {
    if (!sessionToken) return;
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/session/${encodeURIComponent(sessionToken)}/bill`);
      if (r.status === 404 || r.status === 410) {
        localStorage.removeItem(sessionKey);
        setSessionToken("");
        setVerifiedPhone("");
        return;
      }
      const json = await r.json();
      if (json?.data) setRunningBill(json.data);
    } catch {}
  }, [sessionToken, sessionKey]);

  useEffect(() => {
    loadToken();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) {
        loadToken();
      }
    }, 10000);
    return () => clearInterval(t);
  }, [loadToken]);

  useEffect(() => {
    if (!sessionToken) return;
    loadBill();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) loadBill();
    }, 6000);
    return () => clearInterval(t);
  }, [sessionToken, loadBill]);

  const categories = useMemo(
    () => ["All", ...new Set(menu.map((m) => m.category || "General"))],
    [menu]
  );

  const filtered = useMemo(() => {
    return menu.filter((m) => {
      if (category !== "All" && (m.category || "General") !== category) return false;
      if (vegOnly && String(m.dietType || m.foodType || "").toLowerCase().includes("non")) return false;
      if (search.trim() && !String(m.name || "").toLowerCase().includes(search.toLowerCase())) return false;
      return true;
    });
  }, [menu, category, vegOnly, search]);

  const updateQty = (item, delta) => {
    setCart((prev) => {
      const cur = prev[item.id]?.quantity || 0;
      const next = cur + delta;
      if (next <= 0) {
        const cp = { ...prev };
        delete cp[item.id];
        return cp;
      }
      return { ...prev, [item.id]: { ...item, quantity: next } };
    });
  };

  const cartItems = Object.values(cart);
  const cartTotal = cartItems.reduce((s, i) => s + Number(i.dineInPrice ?? i.price ?? 0) * i.quantity, 0);
  const rawQrLabel = String(qr?.label || "").trim();
  const targetLabel = qr
    ? qr.type === "room"
      ? /^room\b/i.test(rawQrLabel)
        ? rawQrLabel.replace(/^(room\s+)+/i, "Room ")
        : `Room ${rawQrLabel}`
      : /^table\b/i.test(rawQrLabel)
      ? rawQrLabel.replace(/^(table\s+)+/i, "Table ")
      : `Table ${rawQrLabel}`
    : "";

  const handleSendOtp = async () => {
    if (!hotel?.id) return;
    if (phoneInput.replace(/\D/g, "").length < 10) return flash("Enter valid 10-digit WhatsApp number");
    setBusyOtp(true);
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotel.id}/otp/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: phoneInput }),
      });
      const json = await r.json();
      if (!r.ok) return flash(json?.message || "Failed to send OTP");
      setOtpSent(true);
      setIsNewCustomer(json?.data?.isNewCustomer !== false);
      setReturningName(json?.data?.existingName || "");
      if (json?.data?.existingName) setGuestNameInput(json.data.existingName);
      flash(json?.data?.message || "OTP sent on WhatsApp!");
    } catch {
      flash("Could not send OTP");
    } finally {
      setBusyOtp(false);
    }
  };

  const handleVerifySession = async () => {
    if (!hotel?.id || otpInput.trim().length !== 6) return flash("Enter 6-digit OTP");
    if (isNewCustomer) {
      if (!guestNameInput.trim()) return flash("Please enter your full name (shown on bill).");
      if (!guestEmailInput.trim() || !guestEmailInput.includes("@")) {
        return flash("Please enter a valid email address.");
      }
    }
    setBusyOtp(true);
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotel.id}/otp/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: phoneInput,
          otp: otpInput.trim(),
          name: guestNameInput.trim(),
          email: guestEmailInput.trim().toLowerCase(),
          roomOrTable: targetLabel,
          type: qr?.type || "table",
        }),
      });
      const json = await r.json();
      if (!r.ok) return flash(json?.message || "Invalid OTP");
      const d = json.data;
      setSessionToken(d.sessionToken);
      setVerifiedPhone(d.phone);
      setVerifiedName(d.guestName || guestNameInput.trim());
      localStorage.setItem(
        sessionKey,
        JSON.stringify({ sessionToken: d.sessionToken, phone: d.phone, guestName: d.guestName || guestNameInput.trim() })
      );
      setOtpInput("");
      setOtpSent(false);
      flash("WhatsApp verified! You can now place orders without repeating OTP.");
    } catch {
      flash("Verification failed");
    } finally {
      setBusyOtp(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!hotel?.id || cartItems.length === 0 || placing) return;
    if (!sessionToken) return flash("Please verify your WhatsApp number first.");
    setPlacing(true);
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotel.id}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartItems.map((i) => ({ menuItemId: i.id, quantity: i.quantity })),
          orderType: qr?.type === "room" ? "room_service" : "qr",
          room: qr?.type === "room" ? qr.label : "",
          table: qr?.type !== "room" ? `Table ${qr?.label}` : "",
          sessionToken,
          qrToken: String(token),
          guestName: verifiedName || "Guest",
          guestPhone: verifiedPhone,
          idempotencyKey: `qr_${String(token)}_${sessionToken.slice(0, 8)}_${cartItems.map((i) => `${i.id}:${i.quantity}`).join(",")}`,
          note: note.trim(),
        }),
      });
      const json = await r.json();
      if (!r.ok) return flash(json?.message || "Order failed");
      setCart({});
      setNote("");
      flash(`Order #${json.data.order.orderNumber} sent to kitchen!`);
      loadBill();
      setNavTab("orders");
    } catch {
      flash("Network error placing order");
    } finally {
      setPlacing(false);
    }
  };

  const sendService = async (type, label) => {
    if (!hotel?.id) return;
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotel.id}/service-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: targetLabel, type }),
      });
      if (r.ok) flash(`${label} sent to staff!`);
    } catch {
      flash("Failed to send request");
    }
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-orange-50 text-orange-600 font-bold text-sm">Loading Menu...</div>;
  }

  if (errorMsg) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-sm text-center space-y-2">
          <h2 className="text-lg font-black text-slate-900">QR Unavailable</h2>
          <p className="text-xs text-slate-500">{errorMsg}</p>
        </div>
      </div>
    );
  }

  const serviceItems = qr?.type === "room"
    ? [
        ["water", "Drinking Water"],
        ["cutlery", "Cutlery / Plates"],
        ["cleaning", "Room Cleaning"],
        ["waiter", "Room Service / Towel"],
        ["bill", "Request Bill"],
      ]
    : [
        ["waiter", "Call Waiter"],
        ["water", "Request Water"],
        ["cutlery", "Cutlery / Napkin"],
        ["cleaning", "Table Cleaning"],
        ["bill", "Request Bill"],
      ];

  return (
    <div className="min-h-screen bg-slate-50 pb-24">
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-orange-600 text-white text-xs font-bold shadow-lg whitespace-nowrap">
          {toastMsg}
        </div>
      )}

      {/* Branded Header */}
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white px-4 py-5">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-black">{hotel?.name}</h1>
            {hotel?.address && (
              <p className="text-orange-100 text-[11px] flex items-center gap-1 mt-0.5">
                <MapPin className="w-3 h-3" /> {hotel.address}{hotel.city ? `, ${hotel.city}` : ""}
              </p>
            )}
            <p className="text-orange-100 text-[11px] flex items-center gap-1 mt-0.5">
              <Clock className="w-3 h-3" /> {hotel?.operatingHours} • {hotel?.isOpen ? "Open" : "Closed"}
            </p>
          </div>
          <div className="bg-white/20 backdrop-blur px-3 py-1.5 rounded-xl text-xs font-black flex items-center gap-1.5">
            {qr?.type === "room" ? <BedDouble className="w-3.5 h-3.5" /> : <UtensilsCrossed className="w-3.5 h-3.5" />}
            {targetLabel}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 mt-4 space-y-4 text-xs">
        {verifiedPhone && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 text-emerald-800 font-bold flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Verified Session • +{verifiedPhone} (no repeat OTP needed!)
          </div>
        )}

        {/* MENU TAB */}
        {navTab === "menu" && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <div className="flex-1 min-w-[160px] relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input placeholder="Search dishes..." className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200" value={search} onChange={(e) => setSearch(e.target.value)} />
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 font-bold cursor-pointer">
                <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /> Veg Only
              </label>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {categories.map((c) => (
                <button key={c} onClick={() => setCategory(c)} className={`px-3 py-1.5 rounded-full font-bold whitespace-nowrap cursor-pointer ${category === c ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
                  {c}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((item) => {
                const qty = cart[item.id]?.quantity || 0;
                const price = item.dineInPrice ?? item.price;
                return (
                  <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.imageUrl && <img src={item.imageUrl} alt={item.name} className="w-16 h-16 rounded-xl object-cover border border-slate-200 flex-shrink-0" />}
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-slate-900 truncate">{item.name}</p>
                        {item.description && <p className="text-[11px] text-slate-500 line-clamp-2">{item.description}</p>}
                        <p className="text-sm font-black text-orange-600 mt-1">{inr(price)}</p>
                      </div>
                    </div>
                    {qty === 0 ? (
                      <button onClick={() => updateQty(item, 1)} className="px-3 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 font-black cursor-pointer">+ Add</button>
                    ) : (
                      <div className="flex items-center gap-2 bg-orange-600 text-white rounded-xl px-2 py-1">
                        <button onClick={() => updateQty(item, -1)} className="cursor-pointer"><Minus className="w-3.5 h-3.5" /></button>
                        <span className="font-black">{qty}</span>
                        <button onClick={() => updateQty(item, 1)} className="cursor-pointer"><Plus className="w-3.5 h-3.5" /></button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* CART TAB */}
        {navTab === "cart" && (
          <div className="space-y-3">
            {cartItems.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">Your cart is empty. Explore menu to add items!</div>
            ) : (
              <>
                <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                  {cartItems.map((i) => (
                    <div key={i.id} className="flex items-center justify-between gap-2 py-1.5 border-b border-slate-50">
                      <div>
                        <p className="font-bold text-slate-900">{i.name}</p>
                        <p className="text-orange-600 font-black">{inr(i.dineInPrice ?? i.price)} × {i.quantity}</p>
                      </div>
                      <div className="flex items-center gap-2 bg-orange-600 text-white rounded-xl px-2 py-1">
                        <button onClick={() => updateQty(i, -1)} className="cursor-pointer"><Minus className="w-3 h-3" /></button>
                        <span className="font-black">{i.quantity}</span>
                        <button onClick={() => updateQty(i, 1)} className="cursor-pointer"><Plus className="w-3 h-3" /></button>
                      </div>
                    </div>
                  ))}
                  <div className="flex justify-between font-black text-sm pt-2">
                    <span>Subtotal</span><span className="text-orange-600">{inr(cartTotal)}</span>
                  </div>
                </div>
                <input placeholder="Cooking instructions (e.g. Less spicy)" className="w-full rounded-xl bg-white border border-slate-200 px-3 py-2.5" value={note} onChange={(e) => setNote(e.target.value)} />

                {!sessionToken && settings?.whatsappOtpRequired !== false ? (
                  <div className="bg-white rounded-2xl border border-orange-200 p-4 space-y-2.5">
                    <h3 className="font-black text-sm text-slate-900">Verify Mobile Number (WhatsApp OTP)</h3>
                    <div className="flex gap-2">
                      <input placeholder="10-digit WhatsApp Number" className="flex-1 rounded-xl border border-slate-200 px-3 py-2" value={phoneInput} onChange={(e) => { setPhoneInput(e.target.value); setOtpSent(false); }} />
                      <button onClick={handleSendOtp} disabled={busyOtp} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
                        {busyOtp ? "..." : otpSent ? "Resend" : "Send OTP"}
                      </button>
                    </div>
                    {otpSent && (
                      <div className="space-y-2 pt-1">
                        {isNewCustomer ? (
                          <div className="p-2.5 rounded-xl bg-orange-50/70 border border-orange-200 space-y-2">
                            <p className="text-[11px] font-bold text-orange-800">First-time guest? Please enter your Name &amp; Email (name appears on your bill).</p>
                            <input
                              required
                              placeholder="Full Name *"
                              className="w-full rounded-xl bg-white border border-orange-200 px-3 py-2 text-xs font-semibold"
                              value={guestNameInput}
                              onChange={(e) => setGuestNameInput(e.target.value)}
                            />
                            <input
                              required
                              type="email"
                              placeholder="Email Address *"
                              className="w-full rounded-xl bg-white border border-orange-200 px-3 py-2 text-xs font-semibold"
                              value={guestEmailInput}
                              onChange={(e) => setGuestEmailInput(e.target.value)}
                            />
                          </div>
                        ) : returningName ? (
                          <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                            Welcome back, {returningName}!
                          </p>
                        ) : null}
                        <div className="flex gap-2">
                          <input maxLength={6} placeholder="6-digit OTP" className="flex-1 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 font-mono font-bold tracking-widest text-center" value={otpInput} onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ""))} />
                          <button onClick={handleVerifySession} disabled={busyOtp} className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">Verify</button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <button onClick={handlePlaceOrder} disabled={placing} className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-black cursor-pointer">
                    {placing ? "Placing Order..." : `Place Order • ${inr(cartTotal)}`}
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* ORDERS TAB */}
        {navTab === "orders" && (
          <div className="space-y-2.5">
            {runningBill.orders.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">No active orders yet.</div>
            ) : (
              runningBill.orders.map((o) => (
                <div key={o.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-black text-slate-900 flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-emerald-600" /> #{o.orderNumber}</span>
                    <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-700 font-bold text-[10px] capitalize">{o.status}</span>
                  </div>
                  <p className="text-slate-500">{(o.items || []).map((i) => `${i.name} ×${i.quantity}`).join(", ")}</p>
                  <p className="font-black text-orange-600">{inr(o.total)}</p>
                </div>
              ))
            )}
          </div>
        )}

        {/* SERVICE TAB */}
        {navTab === "service" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {serviceItems.map(([k, lbl]) => (
              <button key={k} onClick={() => sendService(k === "cutlery" ? "waiter" : k, lbl)} className="bg-white rounded-2xl border border-orange-200 hover:bg-orange-50 p-4 font-black text-slate-800 flex items-center gap-2 cursor-pointer">
                {k === "water" ? <Droplets className="w-4 h-4 text-blue-600" /> : k === "bill" ? <ReceiptText className="w-4 h-4 text-emerald-600" /> : k === "cleaning" ? <Sparkles className="w-4 h-4 text-amber-600" /> : <BellRing className="w-4 h-4 text-orange-600" />}
                {lbl}
              </button>
            ))}
          </div>
        )}

        {/* BILL TAB */}
        {navTab === "bill" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
            <h3 className="font-black text-sm text-slate-900">Running Bill — {targetLabel}</h3>
            {runningBill.orders.length === 0 ? (
              <p className="text-slate-400">No unpaid orders in this session.</p>
            ) : (
              <>
                <div className="divide-y divide-slate-100">
                  {runningBill.orders.map((o) => (
                    <div key={o.id} className="py-2 flex justify-between">
                      <span>#{o.orderNumber} ({o.items?.length || 0} items)</span>
                      <span className="font-bold">{inr(o.total)}</span>
                    </div>
                  ))}
                </div>
                <div className="flex justify-between text-base font-black border-t border-slate-200 pt-2">
                  <span>Grand Total</span>
                  <span className="text-orange-600">{inr(runningBill.grandTotal)}</span>
                </div>
                <button onClick={() => sendService("bill", "Bill request")} className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black cursor-pointer">
                  🔔 Request Bill (Pay Staff via Cash / UPI / Card)
                </button>
              </>
            )}
          </div>
        )}

        <div className="pt-4 flex items-center justify-center gap-2 text-[11px] font-bold text-slate-400">
          <img src="/logo.jpg" alt="College Crave" className="w-5 h-5 rounded-md object-cover border border-orange-200" />
          <span>Powered by <span className="text-orange-600 font-black">College Crave POS</span></span>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 z-40">
        <div className="max-w-3xl mx-auto grid grid-cols-5">
          {[
            ["menu", "Menu", UtensilsCrossed],
            ["orders", "Orders", Clock],
            ["cart", `Cart (${cartItems.reduce((s, i) => s + i.quantity, 0)})`, ShoppingBag],
            ["service", "Service", BellRing],
            ["bill", "Bill", ReceiptText],
          ].map(([id, lbl, Icon]) => (
            <button
              key={id}
              onClick={() => setNavTab(id)}
              className={`py-2.5 flex flex-col items-center gap-0.5 text-[10px] font-bold cursor-pointer ${
                navTab === id ? "text-orange-600" : "text-slate-500"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{lbl}</span>
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}
