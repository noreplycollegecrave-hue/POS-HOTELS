"use client";

import { useState, useEffect, useMemo } from "react";
import toast from "react-hot-toast";
import {
  Search,
  Plus,
  Minus,
  Trash2,
  PauseCircle,
  PlayCircle,
  Split,
  Merge,
  Gift,
  Printer,
  RotateCcw,
  MessageCircle,
  WifiOff,
  RefreshCw,
  X,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";
import { printThermalBill, printThermalKot } from "@/lib/printKot";
import ThermalPrinterBar from "@/components/ThermalPrinterBar";

const HELD_KEY = "hotel_pos_held_bills";
const OFFLINE_KEY = "hotel_offline_orders";
const inr = (n) => `₹${Number(n || 0).toFixed(2)}`;
const getOrderTotal = (o) => {
  if (!o) return 0;
  const direct = Number(o.totalAmount ?? o.total ?? o.subtotal);
  if (Number.isFinite(direct) && direct > 0) return direct;
  return (o.items || []).reduce(
    (s, i) => s + Number(i.lineTotal ?? Number(i.price || 0) * Number(i.quantity || 1)),
    0
  );
};

export default function SmartPosBillingView({ hotel, menu = [], orders = [], onRefresh }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState({});
  const [orderType, setOrderType] = useState("dine_in");
  const [roomOrTable, setRoomOrTable] = useState("");
  const [dbTables, setDbTables] = useState([]);
  const [dbRooms, setDbRooms] = useState([]);
  const [guestName, setGuestName] = useState("Guest");
  const [guestPhone, setGuestPhone] = useState("");

  useEffect(() => {
    let active = true;
    const loadResources = async () => {
      try {
        const [tRes, rRes] = await Promise.all([
          hotelApi.get("/tables").catch(() => null),
          hotelApi.get("/pms/rooms").catch(() => null),
        ]);
        if (!active) return;
        const tbls = tRes?.data?.data?.tables || tRes?.data?.tables || [];
        const rms = rRes?.data?.data?.rooms || rRes?.data?.rooms || [];
        setDbTables(Array.isArray(tbls) ? tbls : []);
        setDbRooms(Array.isArray(rms) ? rms : []);
      } catch {}
    };
    loadResources();
    return () => {
      active = false;
    };
  }, [hotel?.id]);

  // Billing adjustments
  const [discountType, setDiscountType] = useState("flat"); // flat | percent
  const [discountVal, setDiscountVal] = useState(0);
  const [couponCode, setCouponCode] = useState("");
  const [packagingCharge, setPackagingCharge] = useState(0);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [customCharge, setCustomCharge] = useState(0);
  const hasHotelGst = Boolean(String(hotel?.gstNumber || "").trim());
  const [cgstRate, setCgstRate] = useState(() => (hasHotelGst ? Number(hotel?.cgstPercent ?? 2.5) : 0));
  const [sgstRate, setSgstRate] = useState(() => (hasHotelGst ? Number(hotel?.sgstPercent ?? 2.5) : 0));
  const taxRate = Number(cgstRate || 0) + Number(sgstRate || 0);

  useEffect(() => {
    if (String(hotel?.gstNumber || "").trim()) {
      setCgstRate(Number(hotel?.cgstPercent ?? 2.5));
      setSgstRate(Number(hotel?.sgstPercent ?? 2.5));
    } else {
      setCgstRate(0);
      setSgstRate(0);
    }
  }, [hotel?.gstNumber, hotel?.cgstPercent, hotel?.sgstPercent]);

  // Payment
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [markPaid, setMarkPaid] = useState(true);
  const [partialPaid, setPartialPaid] = useState("");
  const [splitPeople, setSplitPeople] = useState(2);
  const [submitting, setSubmitting] = useState(false);

  // Held & offline bills
  const [heldBills, setHeldBills] = useState([]);
  const [offlineQueue, setOfflineQueue] = useState([]);
  const [receipt, setReceipt] = useState(null); // { order, isReprint }
  const [showAdvanced, setShowAdvanced] = useState(false);

  useEffect(() => {
    try {
      setHeldBills(JSON.parse(localStorage.getItem(HELD_KEY) || "[]"));
      setOfflineQueue(JSON.parse(localStorage.getItem(OFFLINE_KEY) || "[]"));
    } catch { }
  }, []);

  const persistHeld = (next) => {
    setHeldBills(next);
    try { localStorage.setItem(HELD_KEY, JSON.stringify(next)); } catch { }
  };

  const persistOffline = (next) => {
    setOfflineQueue(next);
    try { localStorage.setItem(OFFLINE_KEY, JSON.stringify(next)); } catch { }
  };

  const categories = useMemo(() => {
    const set = new Set(["All"]);
    menu.forEach((m) => { if (m.category) set.add(m.category); });
    return Array.from(set);
  }, [menu]);

  const filteredMenu = useMemo(() => {
    return menu.filter((item) => {
      if (category !== "All" && item.category !== category) return false;
      if (search.trim()) {
        return item.name?.toLowerCase().includes(search.trim().toLowerCase());
      }
      return true;
    });
  }, [menu, category, search]);

  const changeQty = (item, delta) => {
    setCart((prev) => {
      const cur = prev[item.id];
      const nextQty = (cur?.quantity || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return { ...prev, [item.id]: { ...(cur || item), quantity: nextQty, complimentary: Boolean(cur?.complimentary) } };
    });
  };

  const toggleComplimentary = (itemId) => {
    setCart((prev) => {
      const cur = prev[itemId];
      if (!cur) return prev;
      return { ...prev, [itemId]: { ...cur, complimentary: !cur.complimentary } };
    });
  };

  const cartItems = Object.values(cart);
  const subTotal = cartItems.reduce((s, i) => s + (i.complimentary ? 0 : Number(i.price || 0) * i.quantity), 0);
  const discountAmt =
    discountType === "percent"
      ? (subTotal * Math.min(100, Math.max(0, Number(discountVal || 0)))) / 100
      : Math.min(subTotal, Math.max(0, Number(discountVal || 0)));
  const extraCharges = Number(packagingCharge || 0) + Number(deliveryCharge || 0) + Number(customCharge || 0);
  const taxableBase = Math.max(0, subTotal - discountAmt + extraCharges);
  const cgstAmt = Math.round(((taxableBase * Math.max(0, Number(cgstRate || 0))) / 100) * 100) / 100;
  const sgstAmt = Math.round(((taxableBase * Math.max(0, Number(sgstRate || 0))) / 100) * 100) / 100;
  const taxAmt = Math.round((cgstAmt + sgstAmt) * 100) / 100;
  const grandTotal = Math.round((taxableBase + taxAmt) * 100) / 100;
  const paidNum = partialPaid !== "" ? Math.min(grandTotal, Math.max(0, Number(partialPaid))) : markPaid ? grandTotal : 0;
  const pendingBalance = Math.max(0, grandTotal - paidNum);
  const perPersonSplit = splitPeople > 0 ? grandTotal / splitPeople : grandTotal;

  const holdCurrentBill = () => {
    if (cartItems.length === 0) return toast.error("Cart is empty");
    const bill = {
      id: `hold_${Date.now()}`,
      label: `${guestName || "Guest"}${roomOrTable ? ` • ${roomOrTable}` : ""}`,
      cart,
      orderType,
      roomOrTable,
      guestName,
      guestPhone,
      total: grandTotal,
      createdAt: new Date().toISOString(),
    };
    persistHeld([bill, ...heldBills]);
    setCart({});
    setRoomOrTable("");
    toast.success("Bill held! Resume anytime.");
  };

  const resumeBill = (bill) => {
    setCart(bill.cart || {});
    setOrderType(bill.orderType || "dine_in");
    setRoomOrTable(bill.roomOrTable || "");
    setGuestName(bill.guestName || "Guest");
    setGuestPhone(bill.guestPhone || "");
    persistHeld(heldBills.filter((b) => b.id !== bill.id));
    toast.success("Bill resumed");
  };

  const mergeHeldBill = (bill) => {
    setCart((prev) => {
      const merged = { ...prev };
      Object.values(bill.cart || {}).forEach((item) => {
        if (merged[item.id]) {
          merged[item.id] = { ...merged[item.id], quantity: merged[item.id].quantity + item.quantity };
        } else {
          merged[item.id] = item;
        }
      });
      return merged;
    });
    persistHeld(heldBills.filter((b) => b.id !== bill.id));
    toast.success(`Merged "${bill.label}" into current bill`);
  };

  const sendWhatsAppInvoice = (ord) => {
    const cleanPhone = String(ord.guestPhone || guestPhone || "").replace(/\D/g, "");
    const lines = (ord.items || []).map((i) => `${i.quantity}x ${i.name} = ₹${i.lineTotal ?? Number(i.price || 0) * i.quantity}`).join("\n");
    const msg = `🧾 *${hotel?.name || "College Crave POS"} — Invoice*\nBill: #${ord.orderNumber || "OFFLINE"}\nGuest: ${ord.guestName || "Guest"}\n\n${lines}\n\n*Total: ₹${getOrderTotal(ord) || grandTotal}*\nPayment: ${String(ord.paymentMethod || paymentMethod).toUpperCase()}\nThank you for dining with us! 🙏`;
    const url = `https://wa.me/${cleanPhone ? (cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone) : ""}?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const handleCreateBill = async () => {
    if (cartItems.length === 0 || submitting) return;
    setSubmitting(true);
    const payload = {
      items: cartItems.map((i) => ({
        menuItemId: i.id,
        name: i.name,
        price: i.complimentary ? 0 : Number(i.price || 0),
        quantity: i.quantity,
        complimentary: Boolean(i.complimentary),
      })),
      orderType,
      roomOrTable: roomOrTable.trim(),
      guestName: guestName.trim() || "Guest",
      guestPhone: guestPhone.trim(),
      paymentMethod,
      markPaid: pendingBalance === 0 && markPaid,
      discountAmount: discountAmt,
      couponCode: couponCode.trim().toUpperCase(),
      packagingCharge: Number(packagingCharge || 0),
      deliveryCharge: Number(deliveryCharge || 0),
      customCharge: Number(customCharge || 0),
      taxRate: Number(taxRate || 0),
      cgstPercent: Number(cgstRate || 0),
      sgstPercent: Number(sgstRate || 0),
      cgstAmount: cgstAmt,
      sgstAmount: sgstAmt,
      taxAmount: taxAmt,
      paidAmount: paidNum,
      pendingAmount: pendingBalance,
      idempotencyKey: `ht_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    };

    try {
      const res = await hotelApi.post("/orders", payload);
      const created = res.data?.data?.order || { ...payload, orderNumber: "NEW", totalAmount: grandTotal };
      toast.success(`Bill #${created.orderNumber} created!`);
      setReceipt({ order: { ...created, totalAmount: created.totalAmount ?? grandTotal, guestPhone }, isReprint: false });
      resetBill();
      if (onRefresh) onRefresh();
    } catch (err) {
      if (!navigator.onLine || !err?.response) {
        persistOffline([{ ...payload, createdAt: new Date().toISOString(), totalAmount: grandTotal }, ...offlineQueue]);
        toast.success("Offline! Bill saved locally for auto-sync.");
        setReceipt({ order: { ...payload, orderNumber: "OFFLINE", totalAmount: grandTotal }, isReprint: false });
        resetBill();
      } else {
        toast.error(err?.response?.data?.message || "Failed to create bill");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const syncOfflineOrders = async () => {
    if (offlineQueue.length === 0) return;
    let synced = 0;
    const remaining = [];
    for (const o of offlineQueue) {
      try {
        await hotelApi.post("/orders", o);
        synced += 1;
      } catch {
        remaining.push(o);
      }
    }
    persistOffline(remaining);
    if (synced > 0) {
      toast.success(`Synced ${synced} offline bill(s)!`);
      if (onRefresh) onRefresh();
    }
  };

  const handleRefund = async (ord) => {
    try {
      await hotelApi.patch(`/orders/${ord.id}/status`, { paymentStatus: "refunded", status: "cancelled" });
      toast.success(`Bill #${ord.orderNumber} refunded`);
      if (onRefresh) onRefresh();
    } catch {
      toast.error("Refund failed");
    }
  };

  const printThermalReceipt = async (ord, isReprint = false) => {
    if (!ord) return;
    const pStatus = getPrinterStatus();
    if (pStatus.connected) {
      try {
        await sendRawEscPos(buildEscPosBillBytes(ord, hotel, getOrderTotal(ord)));
        toast.success(`Bill printed on ${pStatus.name}!`);
        return;
      } catch (err) {
        toast.error(`Direct print failed (${err.message}), opening system print...`);
      }
    }
    const win = window.open("", "_blank", "width=340,height=600");
    if (!win) {
      toast.error("Please allow popups to print the thermal bill.");
      return;
    }
    const itemsHtml = (ord.items || [])
      .map((i) => {
        const qty = Number(i.quantity || 1);
        const rate = Number(i.price || 0);
        const amt = Number(i.lineTotal ?? rate * qty);
        return `<tr>
          <td style="text-align:left;padding:3px 0">${i.name}${i.note ? `<br/><small style="color:#555">(${i.note})</small>` : ""}</td>
          <td style="text-align:center;padding:3px 4px">${qty}</td>
          <td style="text-align:right;padding:3px 4px">${rate.toFixed(2)}</td>
          <td style="text-align:right;padding:3px 0">${amt.toFixed(2)}</td>
        </tr>`;
      })
      .join("");
    const totalQty = (ord.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0);
    const totalAmt = getOrderTotal(ord);
    const subAmt = Number(ord.subtotal || (ord.items || []).reduce((s, i) => s + Number(i.lineTotal ?? Number(i.price || 0) * Number(i.quantity || 1)), 0));
    const discAmt = Number(ord.discountAmount || 0);
    const pkgAmt = Number(ord.packagingCharges || 0);
    const delAmt = Number(ord.deliveryCharges || 0);
    const customAmt = Number(ord.customCharges || 0);
    const taxableAmt = Math.max(0, subAmt - discAmt);
    const liveCgstPct = hasHotelGst ? Number(ord.cgstPercent ?? hotel?.cgstPercent ?? 2.5) : Number(ord.cgstPercent ?? 0);
    const liveSgstPct = hasHotelGst ? Number(ord.sgstPercent ?? hotel?.sgstPercent ?? 2.5) : Number(ord.sgstPercent ?? 0);
    const cgstAmt = Number(ord.cgstAmount ?? (liveCgstPct > 0 ? Math.round(((taxableAmt * liveCgstPct) / 100) * 100) / 100 : 0));
    const sgstAmt = Number(ord.sgstAmount ?? (liveSgstPct > 0 ? Math.round(((taxableAmt * liveSgstPct) / 100) * 100) / 100 : 0));
    const taxAmt = Number(ord.taxAmount || (cgstAmt + sgstAmt));
    const gstPct = liveCgstPct + liveSgstPct;
    const halfGstPct = gstPct > 0 ? (gstPct / 2).toFixed(gstPct % 2 === 0 ? 0 : 1) : "";
    const preRoundTotal = taxableAmt + pkgAmt + delAmt + customAmt + taxAmt;
    const finalPrintTotal = Number(ord.totalAmount ?? ord.total ?? 0) > 0 && Number(ord.taxAmount || 0) > 0
      ? Number(ord.totalAmount ?? ord.total)
      : Math.round(preRoundTotal * 100) / 100;
    const roundOff = Math.round((finalPrintTotal - preRoundTotal) * 100) / 100;
    const paidAmt = Number(ord.paidAmount ?? (String(ord.paymentStatus || "").toLowerCase() === "paid" ? totalAmt : 0));
    const balanceDue = Math.max(0, totalAmt - paidAmt);
    const isPaid = String(ord.paymentStatus || "").toLowerCase() === "paid";
    const dt = ord.createdAt ? new Date(ord.createdAt).toLocaleString("en-IN") : new Date().toLocaleString("en-IN");
    const outletLine = ord.outletName || hotel?.outletName || "";
    const sourceLabel = ord.orderType === "room_service" ? "ROOM QR" : ord.orderType === "qr" ? "TABLE QR" : String(ord.orderType || "DINE-IN").toUpperCase().replace(/_/g, " ");

    win.document.write(`<!doctype html><html><head><title>Bill #${ord.orderNumber || ""}</title>
      <style>
        @page { margin: 4mm; size: 80mm auto; }
        body { font-family: 'Courier New', Courier, monospace; width: 72mm; margin: 0 auto; padding: 6px; font-size: 11px; color: #000; }
        .center { text-align: center; }
        .bold { font-weight: 700; }
        .line { border-top: 1px dashed #000; margin: 5px 0; }
        .solid { border-top: 1.5px solid #000; margin: 5px 0; }
        table { width: 100%; border-collapse: collapse; font-size: 10.5px; }
        th { border-bottom: 1px dashed #000; padding: 3px 0; font-size: 9.5px; }
        .row { display: flex; justify-content: space-between; margin: 2px 0; }
        .grand { display: flex; justify-content: space-between; font-size: 14px; font-weight: 900; margin: 4px 0; }
        .badge { display: inline-block; border: 1px solid #000; padding: 1px 6px; font-size: 9.5px; font-weight: 700; margin-top: 4px; }
      </style></head>
      <body onload="setTimeout(function(){window.print();},150)">
        <div class="center">
          <div class="bold" style="font-size:15px">${(hotel?.name || "College Crave POS").toUpperCase()}</div>
          ${outletLine && outletLine !== hotel?.name ? `<div class="bold" style="font-size:11px">Outlet: ${outletLine}</div>` : ""}
          ${hotel?.address ? `<div>${hotel.address}${hotel?.city ? `, ${hotel.city}` : ""}${hotel?.state ? `, ${hotel.state}` : ""}${hotel?.pincode ? ` - ${hotel.pincode}` : ""}</div>` : ""}
          ${hotel?.phone ? `<div>Ph: +${hotel.phone}</div>` : ""}
          ${hotel?.email ? `<div>${hotel.email}</div>` : ""}
          ${hotel?.gstNumber ? `<div class="bold">GSTIN: ${hotel.gstNumber}</div>` : ""}
          ${hotel?.fssaiNumber ? `<div>FSSAI: ${hotel.fssaiNumber}</div>` : ""}
          <div class="badge">${isPaid ? "TAX INVOICE - PAID" : "PROFORMA BILL - UNPAID"}</div>
        </div>
        <div class="line"></div>
        <div class="row"><span>Bill #: <b>${ord.orderNumber || "-"}</b></span><span><b>${sourceLabel}</b></span></div>
        <div class="row"><span>Date: ${dt}</span></div>
        ${ord.roomOrTable ? `<div class="row"><span><b>Table/Room:</b></span><span><b>${ord.roomOrTable}</b></span></div>` : ""}
        <div class="row"><span>Guest: ${ord.guestName || "Guest"}</span><span>${ord.maskedPhone || ""}</span></div>
        ${ord.cashierName ? `<div class="row"><span>Cashier: ${ord.cashierName}</span></div>` : ""}
        <div class="line"></div>
        <table>
          <thead><tr><th style="text-align:left">ITEM</th><th style="text-align:center">QTY</th><th style="text-align:right">RATE</th><th style="text-align:right">AMT</th></tr></thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <div class="line"></div>
        <div class="row"><span>Items: ${(ord.items || []).length} | Qty: ${totalQty}</span><span>Subtotal: <b>₹${subAmt.toFixed(2)}</b></span></div>
        ${discAmt > 0 ? `<div class="row"><span>Discount</span><span>-₹${discAmt.toFixed(2)}</span></div>` : ""}
        <div class="row"><span>Taxable Value</span><span>₹${taxableAmt.toFixed(2)}</span></div>
        ${pkgAmt > 0 ? `<div class="row"><span>Packaging Charge</span><span>₹${pkgAmt.toFixed(2)}</span></div>` : ""}
        ${delAmt > 0 ? `<div class="row"><span>Delivery Charge</span><span>₹${delAmt.toFixed(2)}</span></div>` : ""}
        ${customAmt > 0 ? `<div class="row"><span>Service / Other Charge</span><span>₹${customAmt.toFixed(2)}</span></div>` : ""}
        ${taxAmt > 0 ? `
          <div class="row"><span>CGST (${liveCgstPct}%)</span><span>₹${cgstAmt.toFixed(2)}</span></div>
          <div class="row"><span>SGST (${liveSgstPct}%)</span><span>₹${sgstAmt.toFixed(2)}</span></div>
        ` : ""}
        ${Math.abs(roundOff) >= 0.01 ? `<div class="row"><span>Round Off</span><span>${roundOff >= 0 ? "+" : ""}₹${roundOff.toFixed(2)}</span></div>` : ""}
        <div class="solid"></div>
        <div class="grand"><span>GRAND TOTAL</span><span>₹${finalPrintTotal.toFixed(2)}</span></div>
        <div class="line"></div>
        <div class="center" style="margin-top:6px">
          <div class="bold">Thank you for dining with us!</div>
          <div>Visit Again</div>
          <div style="font-size:9px;margin-top:3px">Powered by College Crave Private Limited</div>
        </div>
      </body></html>`);
    win.document.close();
  };

  const resetBill = () => {
    setCart({});
    setRoomOrTable("");
    setDiscountVal(0);
    setCouponCode("");
    setPackagingCharge(0);
    setDeliveryCharge(0);
    setCustomCharge(0);
    setPartialPaid("");
  };

  return (
    <div className="space-y-4">
      {/* Top Bar: Search + Printer Status + Held Bills + Offline Queue */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Quick search menu item..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>
        <ThermalPrinterBar />
        {offlineQueue.length > 0 && (
          <button
            onClick={syncOfflineOrders}
            className="px-3 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <WifiOff className="w-3.5 h-3.5" /> Sync {offlineQueue.length} Offline Bill(s)
            <RefreshCw className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Category Chips */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {categories.map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold whitespace-nowrap cursor-pointer ${category === c ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"
              }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Menu Grid */}
        <div className="xl:col-span-2 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {filteredMenu.map((item) => {
              const qty = cart[item.id]?.quantity || 0;
              const out = item.isAvailable === false;
              return (
                <button
                  key={item.id}
                  disabled={out}
                  onClick={() => changeQty(item, 1)}
                  className={`p-3 rounded-2xl border text-left cursor-pointer transition-colors ${out ? "opacity-50 bg-slate-100" : qty > 0 ? "bg-orange-50 border-orange-400" : "bg-white border-slate-200 hover:border-orange-300"
                    }`}
                >
                  <p className="text-xs font-bold text-slate-900 line-clamp-2">{item.name}</p>
                  <p className="text-sm font-black text-orange-600 mt-1">₹{item.price}</p>
                  {qty > 0 && <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-orange-600 text-white text-[10px] font-black">{qty}x</span>}
                </button>
              );
            })}
            {filteredMenu.length === 0 && (
              <p className="col-span-full p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">
                No items found. Add items in Menu &amp; Stock.
              </p>
            )}
          </div>

          {/* Held / Multiple Running Bills */}
          {heldBills.length > 0 && (
            <div className="p-4 rounded-2xl bg-orange-50/50 border border-orange-200 space-y-2">
              <p className="text-[10px] font-black uppercase text-orange-800">Held / Running Bills ({heldBills.length})</p>
              <div className="flex flex-wrap gap-2">
                {heldBills.map((b) => (
                  <div key={b.id} className="p-2.5 rounded-xl bg-white border border-orange-200 flex items-center gap-2 text-xs">
                    <span className="font-bold text-slate-800">{b.label} ({inr(b.total)})</span>
                    <button onClick={() => resumeBill(b)} className="px-2 py-1 rounded-lg bg-orange-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                      <PlayCircle className="w-3 h-3" /> Resume
                    </button>
                    <button onClick={() => mergeHeldBill(b)} className="px-2 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                      <Merge className="w-3 h-3" /> Merge
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent Bills (Reprint / WhatsApp / Refund) */}
          {orders.length > 0 && (
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2 text-xs">
              <p className="text-[10px] font-black uppercase text-slate-400">Recent Bills (Reprint / WhatsApp / Refund)</p>
              <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {orders.slice(0, 8).map((o) => (
                  <div key={o.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-black text-slate-900">#{o.orderNumber}</span>
                      <span className="ml-2 text-slate-500">{o.guestName} • ₹{getOrderTotal(o).toFixed(2)} • <b className="uppercase">{o.paymentStatus}</b></span>
                    </div>
                    <div className="flex gap-1.5">
                      <button onClick={() => setReceipt({ order: o, isReprint: true })} className="px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                        <Printer className="w-3 h-3" /> Print / Reprint
                      </button>
                      <button onClick={() => sendWhatsAppInvoice(o)} className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                        <MessageCircle className="w-3 h-3" /> WA
                      </button>
                      {o.paymentStatus !== "refunded" && (
                        <button onClick={() => handleRefund(o)} className="px-2 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold inline-flex items-center gap-1 cursor-pointer text-[10px]">
                          <RotateCcw className="w-3 h-3" /> Refund
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Cart & Checkout Panel */}
        <div className="bg-white rounded-3xl border border-slate-200 p-4 sm:p-5 space-y-3 h-fit text-xs">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-slate-900">Current Bill</h3>
            <div className="flex items-center gap-2">
              {cartItems.length > 0 && (
                <>
                  <button onClick={holdCurrentBill} className="text-[11px] font-bold text-orange-600 flex items-center gap-1 cursor-pointer">
                    <PauseCircle className="w-3.5 h-3.5" /> Hold
                  </button>
                  <button onClick={resetBill} className="text-[11px] font-bold text-rose-600 flex items-center gap-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" /> Clear
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
            {[{ id: "dine_in", l: "Dine-in" }, { id: "takeaway", l: "Takeaway" }, { id: "room_service", l: "Room" }].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setOrderType(t.id);
                  setRoomOrTable("");
                }}
                className={`py-1.5 rounded-xl border cursor-pointer ${orderType === t.id ? "bg-orange-600 border-orange-600 text-white" : "bg-slate-50 text-slate-600 border-slate-200"}`}
              >
                {t.l}
              </button>
            ))}
          </div>

          <div className={`grid gap-2 ${orderType === "takeaway" ? "grid-cols-1" : "grid-cols-2"}`}>
            {orderType === "dine_in" && (
              <select
                value={roomOrTable}
                onChange={(e) => setRoomOrTable(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
              >
                <option value="">-- Select Table --</option>
                {dbTables.map((t) => {
                  const lbl = String(t.label || t.name || t.tableNumber || "").trim();
                  if (!lbl) return null;
                  return (
                    <option key={t.id || lbl} value={lbl}>
                      {lbl}{t.floor ? ` (${t.floor})` : ""}
                    </option>
                  );
                })}
              </select>
            )}
            {orderType === "room_service" && (
              <select
                value={roomOrTable}
                onChange={(e) => setRoomOrTable(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
              >
                <option value="">-- Select Room --</option>
                {dbRooms.map((r) => {
                  const num = String(r.roomNumber || "").trim();
                  if (!num) return null;
                  return (
                    <option key={r.id || num} value={`Room ${num}`}>
                      Room {num}{r.floor ? ` (Floor ${r.floor})` : ""}
                    </option>
                  );
                })}
              </select>
            )}
            <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Guest name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          </div>
          <input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="Customer WhatsApp (optional, for WA invoice)" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />

          {/* Cart Items */}
          <div className="divide-y divide-slate-100 max-h-48 overflow-y-auto">
            {cartItems.map((i) => (
              <div key={i.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-slate-800 truncate">{i.name}</p>
                  <button onClick={() => toggleComplimentary(i.id)} className={`text-[9px] font-bold inline-flex items-center gap-0.5 cursor-pointer ${i.complimentary ? "text-emerald-700" : "text-slate-400"}`}>
                    <Gift className="w-2.5 h-2.5" /> {i.complimentary ? "FREE (Complimentary)" : "Mark Free"}
                  </button>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button onClick={() => changeQty(i, -1)} className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                  <span className="font-black w-4 text-center">{i.quantity}</span>
                  <button onClick={() => changeQty(i, 1)} className="w-6 h-6 rounded bg-orange-100 text-orange-700 flex items-center justify-center cursor-pointer"><Plus className="w-3 h-3" /></button>
                </div>
              </div>
            ))}
          </div>

          {/* Toggle Charges / Discount / Tax / Split */}
          <button type="button" onClick={() => setShowAdvanced((v) => !v)} className="w-full py-1.5 rounded-xl bg-slate-50 border border-slate-200 font-bold text-slate-600 cursor-pointer">
            {showAdvanced ? "Hide" : "Show"} Discount, Coupon, Charges, Tax &amp; Split
          </button>

          {showAdvanced && (
            <div className="space-y-2 p-3 rounded-2xl bg-slate-50 border border-slate-100">
              <div className="grid grid-cols-2 gap-2">
                <select value={discountType} onChange={(e) => setDiscountType(e.target.value)} className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-bold">
                  <option value="flat">Discount ₹</option>
                  <option value="percent">Discount %</option>
                </select>
                <input type="number" min="0" value={discountVal} onChange={(e) => setDiscountVal(e.target.value)} placeholder="Value" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg" />
                <input value={couponCode} onChange={(e) => setCouponCode(e.target.value.toUpperCase())} placeholder="Coupon code" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg font-mono uppercase" />
                <input type="number" min="0" step="0.1" value={cgstRate} onChange={(e) => setCgstRate(Number(e.target.value))} placeholder="CGST %" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg" />
                <input type="number" min="0" step="0.1" value={sgstRate} onChange={(e) => setSgstRate(Number(e.target.value))} placeholder="SGST %" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg" />
                <input type="number" min="0" value={packagingCharge} onChange={(e) => setPackagingCharge(e.target.value)} placeholder="Packaging ₹" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg" />
                <input type="number" min="0" value={deliveryCharge} onChange={(e) => setDeliveryCharge(e.target.value)} placeholder="Delivery ₹" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg" />
                <input type="number" min="0" value={customCharge} onChange={(e) => setCustomCharge(e.target.value)} placeholder="Custom charge ₹" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg" />
                <input type="number" min="1" value={splitPeople} onChange={(e) => setSplitPeople(Number(e.target.value || 1))} placeholder="Split by" className="px-2 py-1.5 bg-white border border-slate-200 rounded-lg" />
              </div>
              <p className="text-[10px] font-bold text-orange-700 flex items-center gap-1">
                <Split className="w-3 h-3" /> Split ({splitPeople} ppl): {inr(perPersonSplit)} each
              </p>
            </div>
          )}

          {/* Payment */}
          <div className="grid grid-cols-2 gap-2">
            <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="px-3 py-2 font-bold bg-slate-50 border border-slate-200 rounded-xl">
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="credit">Customer Credit</option>
              <option value="room_folio">Room Folio</option>
              <option value="split">Multi / Split</option>
            </select>
            <input type="number" min="0" value={partialPaid} onChange={(e) => setPartialPaid(e.target.value)} placeholder="Partial paid ₹" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          </div>

          <label className="flex items-center gap-2 font-semibold text-slate-700">
            <input type="checkbox" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} className="accent-orange-600" />
            Mark Paid in Full
          </label>

          {/* Summary */}
          <div className="space-y-1 pt-2 border-t border-slate-100 text-[11px]">
            <div className="flex justify-between text-slate-500"><span>Subtotal</span><span>{inr(subTotal)}</span></div>
            {discountAmt > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{inr(discountAmt)}</span></div>}
            {extraCharges > 0 && <div className="flex justify-between text-slate-500"><span>Charges</span><span>{inr(extraCharges)}</span></div>}
            <div className="flex justify-between text-slate-500"><span>CGST ({cgstRate}%)</span><span>{inr(cgstAmt)}</span></div>
            <div className="flex justify-between text-slate-500"><span>SGST ({sgstRate}%)</span><span>{inr(sgstAmt)}</span></div>
            <div className="flex justify-between text-base font-black text-slate-900 pt-1"><span>Grand Total</span><span>{inr(grandTotal)}</span></div>
            {pendingBalance > 0 && <div className="flex justify-between text-rose-600 font-bold"><span>Pending Balance</span><span>{inr(pendingBalance)}</span></div>}
          </div>

          <button disabled={cartItems.length === 0 || submitting} onClick={handleCreateBill} className="w-full py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-sm font-black cursor-pointer shadow-xs">
            {submitting ? "Creating..." : "Create Bill & Print"}
          </button>
        </div>
      </div>

      {/* Receipt Preview / Print Modal */}
      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-sm p-5 space-y-3 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <p className="font-black text-orange-600 text-[10px] uppercase">{receipt.isReprint ? "REPRINT BILL" : "TAX RECEIPT"}</p>
                <h4 className="font-black text-base text-slate-900">{hotel?.name || "College Crave POS"}</h4>
                <p className="font-mono text-[10px] text-slate-500">#{receipt.order?.orderNumber}</p>
              </div>
              <button onClick={() => setReceipt(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <div className="border-y border-dashed border-slate-200 py-2 space-y-1">
              {(receipt.order?.items || []).map((i, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>{i.quantity}x {i.name}</span>
                  <span>{inr(i.lineTotal ?? Number(i.price || 0) * i.quantity)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between font-black text-sm">
              <span>Total</span>
              <span>{inr(getOrderTotal(receipt.order))}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <button onClick={() => printThermalBill(receipt.order, hotel)} className="py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print Bill / KOT
              </button>
              <button onClick={() => sendWhatsAppInvoice(receipt.order)} className="py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
