"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Building2,
  LayoutDashboard,
  ShoppingCart,
  ChefHat,
  Grid2x2,
  UtensilsCrossed,
  Boxes,
  ReceiptText,
  Banknote,
  Users,
  ShieldAlert,
  Settings,
  LogOut,
  Plus,
  Minus,
  Trash2,
  RefreshCw,
  Loader2,
  Save,
  BadgeCheck,
  WifiOff,
  XCircle,
  UserCog,
  Store,
  QrCode,
  Globe,
  MessageSquareText,
  Users2,
  Wallet,
  Gift,
  BarChart3,
  Sparkles,
  PlugZap,
  ChevronDown,
  Menu,
  X,
} from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";
import { getHotelToken, clearHotelSession, setHotelSession } from "@/lib/hotelAuth";
import RmsDashboardView from "@/components/RmsDashboardView";
import {
  TablesFloorView,
  InventoryView,
  ExpensesView,
  ShiftsView,
  CustomersCrmView,
  AuditTrailView,
} from "@/components/RmsOperationsViews";
import AccountSecurityView from "@/components/AccountSecurityView";
import OutletsManagerView from "@/components/OutletsManagerView";
import {
  StaffManagementView,
  PayrollView,
  LoyaltyView,
  ConfigSectionView,
  ReportsAndAiView,
  OfflineBillingView,
} from "@/components/FeatureModulesViews";

export default function HotelPosDashboard() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState(null);
  const [hotel, setHotel] = useState(null);
  const [features, setFeatures] = useState(null);
  const [tab, setTab] = useState("dashboard");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState({
    overview: true,
    billing: true,
    menu: true,
    channels: false,
    growth: false,
    finance: true,
    team: false,
    business: false,
  });
  const toggleGroup = (id) =>
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }));
  const [dashboard, setDashboard] = useState(null);
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [online, setOnline] = useState(true);

  // POS cart state
  const [cart, setCart] = useState({});
  const [orderType, setOrderType] = useState("room_service");
  const [roomOrTable, setRoomOrTable] = useState("");
  const [guestName, setGuestName] = useState("Guest");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [markPaid, setMarkPaid] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Menu form
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [itemCategory, setItemCategory] = useState("Room Service");

  // Settings form
  const [settingsForm, setSettingsForm] = useState({
    name: "",
    address: "",
    city: "",
    gstNumber: "",
    gstDocUrl: "",
    fssaiNumber: "",
    fssaiDocUrl: "",
    operatingHours: "24 Hours",
    isOpen: true,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const meRes = await hotelApi.get("/auth/me");
      const meData = meRes.data?.data || meRes.data;
      if (!meData?.user?.phoneVerified || !meData?.user?.googleLinked) {
        setHotelSession(getHotelToken(), meData.user);
        router.replace("/verify-whatsapp");
        return;
      }
      setUser(meData.user);
      setHotel(meData.hotel);
      if (meData.features && typeof meData.features === "object") {
        setFeatures(meData.features);
        const f = meData.features;
        setTab((cur) => {
          if (cur === "pos" && f.pos === false) return "dashboard";
          if (cur === "orders" && f.kot === false && f.kds === false) return "dashboard";
          if (cur === "tables" && f.tables === false) return "dashboard";
          if (cur === "inventory" && f.inventory === false) return "dashboard";
          if (cur === "expenses" && f.expenses === false) return "dashboard";
          if (cur === "shifts" && f.shifts === false) return "dashboard";
          if (cur === "crm" && f.crm === false) return "dashboard";
          return cur;
        });
      }
      if (meData.hotel) {
        setSettingsForm({
          name: meData.hotel.name || "",
          address: meData.hotel.address || "",
          city: meData.hotel.city || "",
          gstNumber: meData.hotel.gstNumber || "",
          gstDocUrl: meData.hotel.gstDocUrl || "",
          fssaiNumber: meData.hotel.fssaiNumber || "",
          fssaiDocUrl: meData.hotel.fssaiDocUrl || "",
          operatingHours: meData.hotel.operatingHours || "24 Hours",
          isOpen: meData.hotel.isOpen !== false,
        });
      }

      const [dRes, mRes, oRes] = await Promise.allSettled([
        hotelApi.get("/dashboard"),
        hotelApi.get("/menu"),
        hotelApi.get("/orders"),
      ]);
      if (dRes.status === "fulfilled") setDashboard(dRes.value.data?.data || null);
      if (mRes.status === "fulfilled") setMenu(mRes.value.data?.data?.items || []);
      if (oRes.status === "fulfilled") setOrders(oRes.value.data?.data?.orders || []);
    } catch {
      clearHotelSession();
      router.replace("/login");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    if (!getHotelToken()) {
      router.replace("/login");
      return;
    }
    loadAll();
  }, [router, loadAll]);

  const handleLogout = async () => {
    try {
      await hotelApi.post("/auth/logout", {});
    } catch {}
    clearHotelSession();
    router.replace("/login");
  };

  const changeQty = (item, delta) => {
    setCart((prev) => {
      const cur = prev[item.id]?.quantity || 0;
      const next = cur + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      }
      return { ...prev, [item.id]: { ...item, quantity: next } };
    });
  };

  const cartItems = Object.values(cart);
  const total = cartItems.reduce((s, i) => s + Number(i.price || 0) * i.quantity, 0);

  const handleCreateOrder = async () => {
    if (cartItems.length === 0 || submitting) return;
    setSubmitting(true);
    try {
      const res = await hotelApi.post("/orders", {
        items: cartItems.map((i) => ({ menuItemId: i.id, quantity: i.quantity })),
        orderType,
        roomOrTable: roomOrTable.trim(),
        guestName: guestName.trim() || "Guest",
        paymentMethod,
        markPaid,
        idempotencyKey: `ht_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      });
      toast.success(`Order #${res.data?.data?.order?.orderNumber} created!`);
      setCart({});
      setRoomOrTable("");
      loadAll();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Order failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateOrder = async (orderId, updates) => {
    try {
      await hotelApi.patch(`/orders/${orderId}/status`, updates);
      toast.success("Order updated");
      loadAll();
    } catch {
      toast.error("Failed to update order");
    }
  };

  const handleCancelWithAlert = async (orderId) => {
    const reason = window.prompt("Cancellation reason (Owner will receive WhatsApp alert):");
    if (!reason) return;
    try {
      const res = await hotelApi.post(`/orders/${orderId}/cancel`, { reason });
      toast.success(
        res.data?.data?.whatsappAlertSent
          ? "Cancelled & WhatsApp fraud alert sent!"
          : "Order cancelled & logged in audit trail."
      );
      loadAll();
    } catch {
      toast.error("Cancellation failed");
    }
  };

  const handleAddMenu = async (e) => {
    e.preventDefault();
    try {
      await hotelApi.post("/menu", { name: itemName, price: Number(itemPrice), category: itemCategory });
      setItemName("");
      setItemPrice("");
      toast.success("Item added");
      loadAll();
    } catch {
      toast.error("Failed to add item");
    }
  };

  const handleToggleStock = async (id) => {
    try {
      await hotelApi.patch(`/menu/${id}/toggle`, {});
      loadAll();
    } catch {
      toast.error("Failed to toggle stock");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      const res = await hotelApi.patch("/hotel", settingsForm);
      setHotel(res.data?.data?.hotel || hotel);
      toast.success("Hotel settings saved");
    } catch {
      toast.error("Failed to save settings");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 text-orange-600 animate-spin" />
      </div>
    );
  }

  const isFeatureOn = (key) => {
    if (!features) return true; // Safe fallback before /auth/me resolves or on older backend
    return features[key] !== false;
  };

  const navGroups = [
    {
      id: "overview",
      label: "Overview",
      items: [
        { id: "dashboard", label: "Dashboard", icon: LayoutDashboard, show: true },
      ],
    },
    {
      id: "billing",
      label: "Billing & Kitchen",
      items: [
        { id: "pos", label: "Smart POS", icon: ShoppingCart, show: isFeatureOn("pos") },
        { id: "orders", label: "Orders & KDS", icon: ChefHat, show: isFeatureOn("kot") || isFeatureOn("kds") },
        { id: "tables", label: "Tables & Floor", icon: Grid2x2, show: isFeatureOn("tables") },
        { id: "offline", label: "Offline Billing", icon: WifiOff, show: isFeatureOn("offlineBilling") },
      ],
    },
    {
      id: "menu",
      label: "Menu & Stock",
      items: [
        { id: "menu", label: "Menu & Stock", icon: UtensilsCrossed, show: true },
        { id: "inventory", label: "Inventory", icon: Boxes, show: isFeatureOn("inventory") },
      ],
    },
    {
      id: "channels",
      label: "Orders & Channels",
      items: [
        { id: "qr", label: "QR Ordering", icon: QrCode, show: isFeatureOn("qrOrdering") },
        { id: "online", label: "Online Ordering", icon: Globe, show: isFeatureOn("onlineOrdering") },
        { id: "whatsapp", label: "WhatsApp Auto", icon: MessageSquareText, show: isFeatureOn("whatsappReports") },
        { id: "integrations", label: "Integrations", icon: PlugZap, show: isFeatureOn("thirdPartyIntegrations") },
      ],
    },
    {
      id: "growth",
      label: "Customers & Growth",
      items: [
        { id: "crm", label: "Customers CRM", icon: Users, show: isFeatureOn("crm") },
        { id: "loyalty", label: "Loyalty", icon: Gift, show: isFeatureOn("loyalty") },
      ],
    },
    {
      id: "finance",
      label: "Finance & Analytics",
      items: [
        { id: "expenses", label: "Expenses", icon: ReceiptText, show: isFeatureOn("expenses") },
        { id: "shifts", label: "Cash & Shifts", icon: Banknote, show: isFeatureOn("shifts") },
        { id: "reports", label: "Advanced Reports", icon: BarChart3, show: isFeatureOn("advancedReports") },
        { id: "ai", label: "AI Features", icon: Sparkles, show: isFeatureOn("aiAnalytics") },
      ],
    },
    {
      id: "team",
      label: "Team & Security",
      items: [
        { id: "staff", label: "Staff", icon: Users2, show: isFeatureOn("staffManagement") },
        { id: "payroll", label: "Payroll", icon: Wallet, show: isFeatureOn("payroll") },
        { id: "audit", label: "Anti-Theft Log", icon: ShieldAlert, show: true },
      ],
    },
    {
      id: "business",
      label: "Business & Settings",
      items: [
        { id: "outlets", label: "Outlets", icon: Store, show: isFeatureOn("multiOutlet") },
        { id: "account", label: "Account & Security", icon: UserCog, show: true },
        { id: "settings", label: "Settings", icon: Settings, show: true },
      ],
    },
  ]
    .map((g) => ({ ...g, items: g.items.filter((i) => i.show) }))
    .filter((g) => g.items.length > 0);

  const tabs = navGroups.flatMap((g) => g.items);
  const activeTabLabel = tabs.find((t) => t.id === tab)?.label || "Dashboard";

  const handleSelectTab = (id) => {
    setTab(id);
    setMobileMenuOpen(false);
  };

  const SidebarContent = () => (
    <>
      <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-white flex items-center justify-center flex-shrink-0 shadow-xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-sm font-black text-slate-900 truncate">{hotel?.name || "College Crave RMS"}</h1>
            <p className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
              <BadgeCheck className="w-3 h-3 flex-shrink-0" /> WhatsApp Verified
            </p>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-2 rounded-xl hover:bg-slate-100 text-slate-500 cursor-pointer flex-shrink-0"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {!online && (
        <div className="mx-3 mt-2 p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold flex items-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5 flex-shrink-0" /> Offline Mode — Reconnect to sync
        </div>
      )}

      <nav className="p-2 flex-1 overflow-y-auto">
        <div className="flex flex-col gap-2">
          {navGroups.map((group) => {
            const hasActive = group.items.some((i) => i.id === tab);
            const isOpen = openGroups[group.id] || hasActive;
            return (
              <div key={group.id} className="space-y-0.5">
                <button
                  onClick={() => toggleGroup(group.id)}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <span>{group.label}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </button>

                {isOpen && (
                  <div className="space-y-0.5 pl-1">
                    {group.items.map((t) => {
                      const Icon = t.icon;
                      return (
                        <button
                          key={t.id}
                          onClick={() => handleSelectTab(t.id)}
                          className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                            tab === t.id
                              ? "bg-orange-600 text-white shadow-xs"
                              : "text-slate-600 hover:bg-slate-100"
                          }`}
                        >
                          <Icon className="w-4 h-4 flex-shrink-0" />
                          <span className="truncate">{t.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </nav>

      <div className="p-3 border-t border-slate-100 flex items-center justify-between gap-2 bg-white">
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-800 truncate">{user?.name}</p>
          <p className="text-[10px] text-slate-400 truncate">+{user?.phone}</p>
        </div>
        <button
          onClick={handleLogout}
          aria-label="Logout"
          className="p-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 cursor-pointer flex-shrink-0"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Mobile / Tablet Sticky Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 cursor-pointer flex-shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <p className="text-xs font-black text-slate-900 truncate">{hotel?.name || "College Crave RMS"}</p>
            <p className="text-[10px] font-bold text-orange-600 truncate">{activeTabLabel}</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {!online && (
            <span className="px-2 py-1 rounded-lg bg-amber-100 text-amber-800 text-[10px] font-bold flex items-center gap-1">
              <WifiOff className="w-3 h-3" /> Offline
            </span>
          )}
          <button
            onClick={handleLogout}
            aria-label="Logout"
            className="p-2 rounded-xl bg-slate-100 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full bg-white shadow-2xl flex flex-col z-10">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Desktop Sticky Full-Height Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:h-screen lg:sticky lg:top-0 bg-white border-r border-slate-200 flex-col flex-shrink-0">
        <SidebarContent />
      </aside>

      <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-6 overflow-x-hidden">
        {tab === "dashboard" && <RmsDashboardView data={dashboard} onRefresh={loadAll} />}
        {tab === "tables" && <TablesFloorView />}
        {tab === "inventory" && <InventoryView />}
        {tab === "expenses" && <ExpensesView />}
        {tab === "shifts" && <ShiftsView />}
        {tab === "crm" && <CustomersCrmView />}
        {tab === "qr" && <ConfigSectionView section="qrOrdering" />}
        {tab === "online" && <ConfigSectionView section="onlineOrdering" />}
        {tab === "whatsapp" && <ConfigSectionView section="whatsappAutomation" />}
        {tab === "staff" && <StaffManagementView />}
        {tab === "payroll" && <PayrollView />}
        {tab === "loyalty" && <LoyaltyView />}
        {tab === "reports" && <ReportsAndAiView mode="reports" />}
        {tab === "ai" && <ReportsAndAiView mode="ai" />}
        {tab === "offline" && <OfflineBillingView />}
        {tab === "integrations" && <ConfigSectionView section="integrations" />}
        {tab === "audit" && <AuditTrailView />}
        {tab === "outlets" && <OutletsManagerView />}
        {tab === "account" && <AccountSecurityView user={user} onUserUpdated={(u) => setUser(u)} />}

        {tab === "pos" && (
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
            <div className="xl:col-span-2 space-y-4">
              <h2 className="text-xl font-black text-slate-900">Smart POS Billing</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {menu.map((item) => {
                  const qty = cart[item.id]?.quantity || 0;
                  const out = item.isAvailable === false;
                  return (
                    <button
                      key={item.id}
                      disabled={out}
                      onClick={() => changeQty(item, 1)}
                      className={`p-3.5 rounded-2xl border text-left cursor-pointer ${
                        out ? "opacity-50 bg-slate-100" : qty > 0 ? "bg-orange-50 border-orange-300" : "bg-white border-slate-200 hover:border-orange-300"
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900 line-clamp-2">{item.name}</p>
                      <p className="text-sm font-black text-orange-600 mt-1">₹{item.price}</p>
                      {qty > 0 && <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-orange-600 text-white text-[10px] font-black">{qty}x</span>}
                    </button>
                  );
                })}
                {menu.length === 0 && <p className="col-span-full p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">Add items in Menu & Stock first.</p>}
              </div>
            </div>

            <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-4 h-fit">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-slate-900">Current Bill</h3>
                {cartItems.length > 0 && (
                  <button onClick={() => setCart({})} className="text-[11px] font-bold text-rose-600 flex items-center gap-1 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" /> Clear
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                {[{ id: "room_service", l: "Room" }, { id: "dine_in", l: "Dine-in" }, { id: "takeaway", l: "Takeaway" }].map((t) => (
                  <button key={t.id} onClick={() => setOrderType(t.id)} className={`py-1.5 rounded-xl border cursor-pointer ${orderType === t.id ? "bg-orange-600 border-orange-600 text-white" : "bg-slate-50 text-slate-600 border-slate-200"}`}>
                    {t.l}
                  </button>
                ))}
              </div>

              <input value={roomOrTable} onChange={(e) => setRoomOrTable(e.target.value)} placeholder={orderType === "room_service" ? "Room number (e.g. 204)" : "Table / reference"} className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl" />
              <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Guest name" className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl" />

              <div className="divide-y divide-slate-100 max-h-56 overflow-y-auto">
                {cartItems.map((i) => (
                  <div key={i.id} className="py-2 flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800">{i.name}</span>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => changeQty(i, -1)} className="w-6 h-6 rounded bg-slate-100 flex items-center justify-center cursor-pointer"><Minus className="w-3 h-3" /></button>
                      <span className="font-black w-4 text-center">{i.quantity}</span>
                      <button onClick={() => changeQty(i, 1)} className="w-6 h-6 rounded bg-orange-100 text-orange-700 flex items-center justify-center cursor-pointer"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>
                ))}
              </div>

              <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)} className="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-200 rounded-xl">
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="room_folio">Charge to Room Folio</option>
              </select>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input type="checkbox" checked={markPaid} onChange={(e) => setMarkPaid(e.target.checked)} className="accent-orange-600" />
                Mark Paid
              </label>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                <span className="text-xs font-bold text-slate-500">Total</span>
                <span className="text-xl font-black text-slate-900">₹{total.toFixed(2)}</span>
              </div>

              <button disabled={cartItems.length === 0 || submitting} onClick={handleCreateOrder} className="w-full py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white text-sm font-black cursor-pointer">
                {submitting ? "Creating..." : "Create Order & KOT"}
              </button>
            </div>
          </div>
        )}

        {tab === "orders" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-black text-slate-900">Live Orders & KDS</h2>
              <button onClick={loadAll} className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {orders.map((o) => (
                <div key={o.id} className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-black text-slate-900">#{o.orderNumber}</span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 text-[10px] font-black uppercase">{o.status}</span>
                  </div>
                  <p className="text-slate-500 font-medium">{o.guestName}{o.roomOrTable ? ` • ${o.roomOrTable}` : ""} • {o.orderType.replace(/_/g, " ")}</p>
                  <div className="border-y border-slate-100 py-2 space-y-1">
                    {(o.items || []).map((i, idx) => <p key={idx} className="font-semibold text-slate-800">{i.quantity}x {i.name}</p>)}
                  </div>
                  <div className="flex items-center justify-between font-bold">
                    <span className="uppercase text-slate-500">{o.paymentMethod} • {o.paymentStatus}</span>
                    <span>₹{o.totalAmount}</span>
                  </div>
                  <div className="flex gap-1.5">
                    {o.status === "confirmed" && <button onClick={() => handleUpdateOrder(o.id, { status: "preparing" })} className="flex-1 py-1.5 rounded-xl bg-amber-500 text-white font-bold cursor-pointer">Prepare</button>}
                    {o.status === "preparing" && <button onClick={() => handleUpdateOrder(o.id, { status: "ready" })} className="flex-1 py-1.5 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">Ready</button>}
                    {o.status === "ready" && <button onClick={() => handleUpdateOrder(o.id, { status: "completed", paymentStatus: "paid" })} className="flex-1 py-1.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">Complete & Paid</button>}
                    {!["cancelled", "completed"].includes(o.status) && (
                      <button onClick={() => handleCancelWithAlert(o.id)} className="px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 font-bold cursor-pointer" title="Cancel & notify owner">
                        <XCircle className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {orders.length === 0 && <p className="col-span-full p-8 text-center text-xs text-slate-400 bg-white rounded-2xl border border-slate-200">No orders yet.</p>}
            </div>
          </div>
        )}

        {tab === "menu" && (
          <div className="space-y-4">
            <h2 className="text-xl font-black text-slate-900">Menu & Stock</h2>
            <form onSubmit={handleAddMenu} className="p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <input required value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="Item name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input required type="number" min="0" step="0.01" value={itemPrice} onChange={(e) => setItemPrice(e.target.value)} placeholder="Price (₹)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input value={itemCategory} onChange={(e) => setItemCategory(e.target.value)} placeholder="Category" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">+ Add Item</button>
            </form>
            <div className="bg-white rounded-3xl border border-slate-200 divide-y divide-slate-100">
              {menu.map((item) => (
                <div key={item.id} className="p-4 flex items-center justify-between text-xs">
                  <div><p className="font-bold text-slate-900">{item.name}</p><p className="text-slate-500">{item.category} • ₹{item.price}</p></div>
                  <button onClick={() => handleToggleStock(item.id)} className={`px-3 py-1.5 rounded-xl font-bold cursor-pointer ${item.isAvailable !== false ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                    {item.isAvailable !== false ? "In Stock" : "Out of Stock"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {tab === "settings" && (
          <form onSubmit={handleSaveSettings} className="max-w-2xl p-6 rounded-3xl bg-white border border-slate-200 space-y-5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-slate-900">Business Settings &amp; Documents</h2>
              <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase ${
                hotel?.verificationStatus === "approved"
                  ? "bg-emerald-100 text-emerald-700"
                  : hotel?.verificationStatus === "rejected"
                  ? "bg-rose-100 text-rose-700"
                  : "bg-amber-100 text-amber-800"
              }`}>
                Verification: {hotel?.verificationStatus || "pending"}
              </span>
            </div>

            {hotel?.verificationNote && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700">
                <b>Admin Note:</b> {hotel.verificationNote}
              </div>
            )}

            <div className="space-y-3">
              <p className="text-[10px] font-black uppercase text-slate-400">Business Profile</p>
              <input value={settingsForm.name} onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })} placeholder="Restaurant / Hotel name" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input value={settingsForm.address} onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })} placeholder="Address" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input value={settingsForm.city} onChange={(e) => setSettingsForm({ ...settingsForm, city: e.target.value })} placeholder="City" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
                <input value={settingsForm.operatingHours} onChange={(e) => setSettingsForm({ ...settingsForm, operatingHours: e.target.value })} placeholder="Operating hours" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <p className="text-[10px] font-black uppercase text-slate-400">GST &amp; FSSAI Documents (For Admin Verification)</p>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">GST Details</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${hotel?.gstVerified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                    {hotel?.gstVerified ? "Verified ✓" : "Pending"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input value={settingsForm.gstNumber} onChange={(e) => setSettingsForm({ ...settingsForm, gstNumber: e.target.value })} placeholder="GST Number (GSTIN)" className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono" />
                  <input value={settingsForm.gstDocUrl} onChange={(e) => setSettingsForm({ ...settingsForm, gstDocUrl: e.target.value })} placeholder="GST Document URL (Drive/PDF link)" className="px-3 py-2 bg-white border border-slate-200 rounded-xl" />
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-800">FSSAI License Details</span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${hotel?.fssaiVerified ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-800"}`}>
                    {hotel?.fssaiVerified ? "Verified ✓" : "Pending"}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input value={settingsForm.fssaiNumber} onChange={(e) => setSettingsForm({ ...settingsForm, fssaiNumber: e.target.value })} placeholder="FSSAI License Number" className="px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono" />
                  <input value={settingsForm.fssaiDocUrl} onChange={(e) => setSettingsForm({ ...settingsForm, fssaiDocUrl: e.target.value })} placeholder="FSSAI Document URL (Drive/PDF link)" className="px-3 py-2 bg-white border border-slate-200 rounded-xl" />
                </div>
              </div>
              <p className="text-[10px] text-slate-400">Note: Editing GST/FSSAI details resets verification to Pending until College Crave Admin reviews them.</p>
            </div>

            <button type="submit" className="px-5 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 cursor-pointer">
              <Save className="w-4 h-4" /> Save Settings &amp; Documents
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
