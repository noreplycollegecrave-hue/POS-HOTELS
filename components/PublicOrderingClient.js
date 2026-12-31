"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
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
} from "lucide-react";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL || "https://college-crave-backend-224808412043.asia-south1.run.app";
const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function PublicOrderingClient({ hotelId, mode = "qr" }) {
  const searchParams = useSearchParams();
  const tableParam = searchParams.get("table") || "";
  const roomParam = searchParams.get("room") || "";
  const typeParam = searchParams.get("type") || (roomParam ? "room" : "table");

  const [loading, setLoading] = useState(true);
  const [hotel, setHotel] = useState(null);
  const [menu, setMenu] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [vegOnly, setVegOnly] = useState(false);
  const [cart, setCart] = useState({});
  const [orderType, setOrderType] = useState(
    mode === "online" ? "online" : typeParam === "room" ? "room_service" : "qr"
  );
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [isNewCustomer, setIsNewCustomer] = useState(false);
  const [returningName, setReturningName] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [table, setTable] = useState(tableParam || "T1");
  const [room] = useState(roomParam || "");
  const [address, setAddress] = useState("");
  const [note, setNote] = useState("");
  const [placing, setPlacing] = useState(false);
  const [trackedOrder, setTrackedOrder] = useState(null);
  const [toastMsg, setToastMsg] = useState("");

  const flash = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3000);
  };

  const loadMenu = useCallback(async () => {
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotelId}/menu`);
      const json = await r.json();
      if (json?.data) {
        setHotel(json.data.hotel);
        setMenu(json.data.menu || []);
      }
    } catch {
      flash("Could not load menu");
    } finally {
      setLoading(false);
    }
  }, [hotelId]);

  useEffect(() => {
    loadMenu();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) {
        loadMenu();
      }
    }, 10000);
    return () => clearInterval(t);
  }, [loadMenu]);

  // Live order status polling after placing an order
  useEffect(() => {
    if (!trackedOrder?.id) return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotelId}/orders/${trackedOrder.id}`);
        const json = await r.json();
        if (json?.data?.order) setTrackedOrder(json.data.order);
      } catch {}
    }, 6000);
    return () => clearInterval(t);
  }, [trackedOrder?.id, hotelId]);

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
  const total = cartItems.reduce((s, i) => s + Number(i.price || 0) * i.quantity, 0);

  const sendOrderOtp = async () => {
    const clean = guestPhone.replace(/\D/g, "");
    if (clean.length < 10) return flash("Enter valid 10-digit WhatsApp number");
    setSendingOtp(true);
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotelId}/otp/send`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phone: guestPhone }),
      });
      const json = await r.json();
      if (!r.ok) return flash(json?.message || "Failed to send OTP");
      setOtpSent(true);
      setIsNewCustomer(json?.data?.isNewCustomer !== false);
      setReturningName(json?.data?.existingName || "");
      if (json?.data?.existingName) setGuestName(json.data.existingName);
      flash(json?.data?.message || "OTP sent to your WhatsApp!");
    } catch {
      flash("Could not send OTP");
    } finally {
      setSendingOtp(false);
    }
  };

  const placeOrder = async () => {
    if (cartItems.length === 0 || placing) return;
    if (mode === "online" && orderType === "online" && !address.trim()) {
      return flash("Please enter delivery address");
    }
    if (mode === "qr") {
      if (guestPhone.replace(/\D/g, "").length < 10) {
        return flash("Please enter your WhatsApp number");
      }
      if (!otpSent || otp.trim().length !== 6) {
        return flash("Verify your WhatsApp 6-digit OTP first");
      }
      if (isNewCustomer) {
        if (!guestName.trim()) return flash("Please enter your full name (shown on bill)");
        if (!guestEmail.trim() || !guestEmail.includes("@")) return flash("Please enter a valid email address");
      }
    }
    setPlacing(true);
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotelId}/orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          items: cartItems.map((i) => ({ menuItemId: i.id, quantity: i.quantity })),
          orderType,
          table: mode === "qr" && !room ? table : "",
          room: mode === "qr" && room ? room : "",
          deliveryAddress: mode === "online" ? address : "",
          guestName: guestName.trim() || "Guest",
          guestEmail: guestEmail.trim().toLowerCase(),
          guestPhone: guestPhone.trim(),
          otp: mode === "qr" ? otp.trim() : "",
          note: note.trim(),
        }),
      });
      const json = await r.json();
      if (!r.ok) return flash(json?.message || "Order failed");
      setTrackedOrder(json.data.order);
      setCart({});
      setOtp("");
      setOtpSent(false);
      flash(`Order #${json.data.order.orderNumber} sent to kitchen!`);
    } catch {
      flash("Network error placing order");
    } finally {
      setPlacing(false);
    }
  };

  const sendServiceReq = async (type, label) => {
    try {
      const r = await fetch(`${API_BASE}/api/hotel-pos/public/${hotelId}/service-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ table: room ? `Room ${room}` : table, type }),
      });
      if (r.ok) flash(`${label} sent to staff!`);
    } catch {
      flash("Could not send request");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-orange-50 text-orange-600 font-bold text-sm">
        Loading Menu...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-28">
      {toastMsg && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-orange-600 text-white text-xs font-bold shadow-lg">
          {toastMsg}
        </div>
      )}

      {/* Branded Header */}
      <div className="bg-gradient-to-br from-orange-500 to-orange-600 text-white px-4 py-6">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black">{hotel?.name || "College Crave Partner"}</h1>
            {hotel?.address && (
              <p className="text-orange-100 text-xs flex items-center gap-1 mt-0.5">
                <MapPin className="w-3.5 h-3.5" /> {hotel.address}{hotel.city ? `, ${hotel.city}` : ""}
              </p>
            )}
            <p className="text-orange-100 text-xs flex items-center gap-1 mt-0.5">
              <Clock className="w-3.5 h-3.5" /> {hotel?.operatingHours || "9 AM - 11 PM"} • {hotel?.isOpen ? "Open Now" : "Closed"}
            </p>
          </div>
          <div className="bg-white/20 backdrop-blur px-3 py-1.5 rounded-xl text-xs font-black">
            {mode === "qr" ? (room ? `Room ${room}` : `Table ${table}`) : "Online Order"}
          </div>
        </div>
      </div>

      <div className="max-w-3xl mx-auto px-4 mt-4 space-y-4">
        {/* Live Order Tracker */}
        {trackedOrder && (
          <div className="bg-white rounded-2xl border border-emerald-200 p-4 space-y-2 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="font-black text-sm text-emerald-700 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Order #{trackedOrder.orderNumber}
              </p>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold capitalize">
                {trackedOrder.status}
              </span>
            </div>
            <p className="text-xs text-slate-600">Total: <strong>{inr(trackedOrder.total)}</strong> • Auto-updating live</p>
          </div>
        )}

        {/* QR Table Quick Service Buttons */}
        {mode === "qr" && (
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => sendServiceReq("waiter", "Waiter request")} className="bg-white border border-orange-200 hover:bg-orange-50 text-orange-700 rounded-xl py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <BellRing className="w-3.5 h-3.5" /> Call Waiter
            </button>
            <button onClick={() => sendServiceReq("water", "Water request")} className="bg-white border border-orange-200 hover:bg-orange-50 text-orange-700 rounded-xl py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <Droplets className="w-3.5 h-3.5" /> Water
            </button>
            <button onClick={() => sendServiceReq("bill", "Bill request")} className="bg-white border border-orange-200 hover:bg-orange-50 text-orange-700 rounded-xl py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
              <ReceiptText className="w-3.5 h-3.5" /> Ask Bill
            </button>
          </div>
        )}

        {/* Delivery / Takeaway toggle for Online Ordering */}
        {mode === "online" && (
          <div className="flex gap-2 bg-white p-1.5 rounded-xl border border-slate-200 w-fit">
            {[["online", "Home Delivery"], ["takeaway", "Self Pickup"]].map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => setOrderType(k)}
                className={`px-4 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  orderType === k ? "bg-orange-600 text-white" : "text-slate-600 hover:bg-orange-50"
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        )}

        {/* Search & Filters */}
        <div className="flex flex-wrap gap-2">
          <div className="flex-1 min-w-[180px] relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              placeholder="Search dishes..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white border border-slate-200 text-xs"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold cursor-pointer">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} /> Veg Only
          </label>
        </div>

        {/* Category Pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer ${
                category === c ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        {/* Menu List */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {filtered.length === 0 ? (
            <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400 text-xs">
              <UtensilsCrossed className="w-6 h-6 mx-auto mb-2 text-slate-300" />
              No menu items available right now.
            </div>
          ) : (
            filtered.map((item) => {
              const qty = cart[item.id]?.quantity || 0;
              return (
                <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {item.imageUrl && (
                      <img src={item.imageUrl} alt={item.name} className="w-16 h-16 rounded-xl object-cover border border-slate-200 flex-shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 truncate">{item.name}</p>
                      {item.description && (
                        <p className="text-[11px] text-slate-500 line-clamp-2">{item.description}</p>
                      )}
                      <p className="text-sm font-black text-orange-600 mt-1">{inr(item.price)}</p>
                    </div>
                  </div>
                  {qty === 0 ? (
                    <button
                      onClick={() => updateQty(item, 1)}
                      className="px-3.5 py-1.5 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 text-xs font-black cursor-pointer"
                    >
                      + Add
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 bg-orange-600 text-white rounded-xl px-2 py-1">
                      <button onClick={() => updateQty(item, -1)} className="cursor-pointer"><Minus className="w-3.5 h-3.5" /></button>
                      <span className="text-xs font-black min-w-[16px] text-center">{qty}</span>
                      <button onClick={() => updateQty(item, 1)} className="cursor-pointer"><Plus className="w-3.5 h-3.5" /></button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Checkout Details when Cart has items */}
        {cartItems.length > 0 && (
          <div className="bg-white rounded-2xl border border-orange-200 p-4 space-y-2.5 text-xs">
            <h3 className="font-black text-sm text-slate-900">
              {mode === "qr" ? "Verify WhatsApp & Place Order" : "Your Details"}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input placeholder="Your Name" className="rounded-xl border border-slate-200 px-3 py-2" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
              <div className="flex gap-1.5">
                <input placeholder="WhatsApp Number *" className="flex-1 rounded-xl border border-slate-200 px-3 py-2" value={guestPhone} onChange={(e) => { setGuestPhone(e.target.value); setOtpSent(false); }} />
                {mode === "qr" && (
                  <button
                    type="button"
                    onClick={sendOrderOtp}
                    disabled={sendingOtp}
                    className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold whitespace-nowrap cursor-pointer"
                  >
                    {sendingOtp ? "..." : otpSent ? "Resend" : "Send OTP"}
                  </button>
                )}
              </div>
            </div>
            {mode === "qr" && otpSent && (
              <div className="space-y-2">
                {isNewCustomer ? (
                  <div className="p-2.5 rounded-xl bg-orange-50/70 border border-orange-200 space-y-2">
                    <p className="text-[11px] font-bold text-orange-800">First-time guest? Please enter Name &amp; Email (name appears on your bill).</p>
                    <input placeholder="Full Name *" className="w-full rounded-xl bg-white border border-orange-200 px-3 py-2" value={guestName} onChange={(e) => setGuestName(e.target.value)} />
                    <input type="email" placeholder="Email Address *" className="w-full rounded-xl bg-white border border-orange-200 px-3 py-2" value={guestEmail} onChange={(e) => setGuestEmail(e.target.value)} />
                  </div>
                ) : returningName ? (
                  <p className="text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5">
                    Welcome back, {returningName}!
                  </p>
                ) : null}
                <input
                  maxLength={6}
                  placeholder="Enter 6-digit WhatsApp OTP *"
                  className="w-full rounded-xl border border-emerald-300 bg-emerald-50/50 px-3 py-2 font-mono font-bold tracking-widest text-center text-sm"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                />
              </div>
            )}
            {mode === "qr" ? (
              <input
                readOnly={Boolean(room)}
                placeholder="Table / Room"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 bg-slate-50 font-bold"
                value={room ? `Room ${room}` : table}
                onChange={(e) => !room && setTable(e.target.value)}
              />
            ) : orderType === "online" ? (
              <input required placeholder="Delivery Address" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={address} onChange={(e) => setAddress(e.target.value)} />
            ) : null}
            <input placeholder="Special cooking instructions (optional)" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        )}
      </div>

      {/* Powered by College Crave Badge */}
      <div className="max-w-3xl mx-auto px-4 mt-8 mb-4 flex items-center justify-center gap-2 text-[11px] font-bold text-slate-400">
        <img src="/logo.jpg" alt="College Crave" className="w-5 h-5 rounded-md object-cover border border-orange-200" />
        <span>Powered by <span className="text-orange-600 font-black">College Crave POS</span></span>
      </div>

      {/* Sticky Cart Bar */}
      {cartItems.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 bg-white border-t border-slate-200 p-3 z-40">
          <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-slate-500 font-bold flex items-center gap-1">
                <ShoppingBag className="w-3.5 h-3.5 text-orange-600" /> {cartItems.reduce((s, i) => s + i.quantity, 0)} items
              </p>
              <p className="text-base font-black text-slate-900">{inr(total)}</p>
            </div>
            <button
              onClick={placeOrder}
              disabled={placing}
              className="px-6 py-3 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-xs font-black cursor-pointer shadow-sm"
            >
              {placing ? "Placing..." : "Place Order →"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
