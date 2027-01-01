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
  Flame,
  FlaskConical,
  Truck,
  CreditCard,
  CalendarClock,
  ShieldCheck,
  BedDouble,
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
import BusinessSettingsView from "@/components/BusinessSettingsView";
import SmartPosBillingView from "@/components/SmartPosBillingView";
import OrderManagementView from "@/components/OrderManagementView";
import TablesAndFloorView from "@/components/TablesAndFloorView";
import MenuManagementView from "@/components/MenuManagementView";
import KitchenManagementView from "@/components/KitchenManagementView";
import InventoryManagementView from "@/components/InventoryManagementView";
import RecipeCostingView from "@/components/RecipeCostingView";
import PurchaseSuppliersView from "@/components/PurchaseSuppliersView";
import StaffManagementFullView from "@/components/StaffManagementFullView";
import CustomerManagementView from "@/components/CustomerManagementView";
import MarketingWhatsAppView from "@/components/MarketingWhatsAppView";
import FinanceAccountingView from "@/components/FinanceAccountingView";
import AntiTheftSecurityView from "@/components/AntiTheftSecurityView";
import ReportsAnalyticsView from "@/components/ReportsAnalyticsView";
import SubscriptionSettingsView from "@/components/SubscriptionSettingsView";
import { DeliveryExecutiveView, ReceptionistView, RoleMatrixView } from "@/components/StaffRoleViews";
import HotelPmsView from "@/components/HotelPmsView";
import QrManagerView from "@/components/QrManagerView";
import { POS_ROLES, getRoleConfig, canRoleAccessTab } from "@/lib/posRoles";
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
  const [tab, setTab] = useState(() => {
    if (typeof window !== "undefined") {
      const fromUrl = new URLSearchParams(window.location.search).get("tab");
      if (fromUrl) return fromUrl;
      const fromStore = sessionStorage.getItem("hotelPosActiveTab");
      if (fromStore) return fromStore;
    }
    return "dashboard";
  });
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
  const [outletsList, setOutletsList] = useState([]);
  const [selectedOutletId, setSelectedOutletId] = useState("all");
  const [activeRole, setActiveRole] = useState("owner");
  const [customPermissions, setCustomPermissions] = useState(null);
  const [roleOverrides, setRoleOverrides] = useState({});
  const [activeStaffName, setActiveStaffName] = useState(null);
  const [isStaffLocked, setIsStaffLocked] = useState(false);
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
      if (typeof window !== "undefined" && meData.hotel) {
        const portalSlug = meData.hotel.slug || meData.hotel.id;
        if (portalSlug && window.location.pathname === "/") {
          window.history.replaceState(null, "", `/${portalSlug}${window.location.search}`);
        }
      }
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

      const [dRes, mRes, oRes, outRes] = await Promise.allSettled([
        hotelApi.get("/dashboard"),
        hotelApi.get("/menu"),
        hotelApi.get("/orders"),
        hotelApi.get("/outlets"),
      ]);
      if (dRes.status === "fulfilled") setDashboard(dRes.value.data?.data || null);
      if (mRes.status === "fulfilled") setMenu(mRes.value.data?.data?.items || []);
      if (oRes.status === "fulfilled") setOrders(oRes.value.data?.data?.orders || []);
      if (outRes.status === "fulfilled") setOutletsList(outRes.value.data?.data?.outlets || []);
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

    // Realtime background sync every 8 seconds when tab is active
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) {
        loadAll();
      }
    }, 8000);
    return () => clearInterval(interval);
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
        { id: "kitchen", label: "Kitchen & Printers", icon: Flame, show: isFeatureOn("kot") || isFeatureOn("kds") },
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
        { id: "recipes", label: "Recipe & Costing", icon: FlaskConical, show: isFeatureOn("inventory") },
        { id: "suppliers", label: "Suppliers & Purchase", icon: Truck, show: isFeatureOn("inventory") },
      ],
    },
    {
      id: "channels",
      label: "Orders & Channels",
      items: [
        { id: "qr", label: "QR Ordering", icon: QrCode, show: isFeatureOn("qrOrdering") },
        { id: "online", label: "Online Ordering", icon: Globe, show: isFeatureOn("onlineOrdering") },
        { id: "deliveries", label: "Deliveries", icon: Truck, show: true },
        { id: "reservations", label: "Reservations", icon: CalendarClock, show: true },
        { id: "pms", label: "Hotel Rooms (PMS)", icon: BedDouble, show: true },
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
        { id: "roles", label: "Roles & Access", icon: ShieldCheck, show: true },
        { id: "payroll", label: "Payroll", icon: Wallet, show: isFeatureOn("payroll") },
        { id: "audit", label: "Anti-Theft Log", icon: ShieldAlert, show: true },
      ],
    },
    {
      id: "business",
      label: "Business & Settings",
      items: [
        { id: "outlets", label: "Outlets", icon: Store, show: isFeatureOn("multiOutlet") },
        { id: "subscription", label: "Subscription & Plan", icon: CreditCard, show: true },
        { id: "account", label: "Account & Security", icon: UserCog, show: true },
        { id: "settings", label: "Settings", icon: Settings, show: true },
      ],
    },
  ]
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => i.show && canRoleAccessTab(i.id, activeRole, customPermissions, roleOverrides)),
    }))
    .filter((g) => g.items.length > 0);

  const handleSwitchRole = (roleId, perms = null, staffName = null, locked = false) => {
    setActiveRole(roleId);
    setCustomPermissions(perms);
    setActiveStaffName(staffName);
    setIsStaffLocked(locked);
    const overrideList = roleOverrides?.[roleId];
    const cfg = getRoleConfig(roleId, perms || overrideList || null);
    if (cfg?.defaultTab && canRoleAccessTab(cfg.defaultTab, roleId, perms, roleOverrides)) {
      setTab(cfg.defaultTab);
    } else if (Array.isArray(perms || overrideList) && (perms || overrideList)[0]) {
      setTab((perms || overrideList)[0]);
    }
    toast.success(`Switched to ${staffName ? `${staffName} (${cfg.label})` : cfg.label}`);
  };

  const tabs = navGroups.flatMap((g) => g.items);
  const activeTabLabel = tabs.find((t) => t.id === tab)?.label || "Dashboard";

  const handleSelectTab = (id) => {
    setTab(id);
    setMobileMenuOpen(false);
    if (typeof window !== "undefined") {
      sessionStorage.setItem("hotelPosActiveTab", id);
      const url = new URL(window.location.href);
      url.searchParams.set("tab", id);
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
      window.scrollTo({ top: 0 });
    }
  };

  const sidebarContent = (
    <>
      {/* College Crave Platform Brand Strip */}
      <div className="px-4 py-2.5 bg-gradient-to-r from-orange-500 to-orange-600 text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/logo.jpg"
            alt="College Crave"
            className="w-7 h-7 rounded-lg object-cover border border-white/40 flex-shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <p className="text-xs font-black tracking-tight truncate">College Crave</p>
            <p className="text-[9px] font-bold text-orange-100 uppercase tracking-wider">POS Platform</p>
          </div>
        </div>
        <button
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-lg hover:bg-white/20 text-white cursor-pointer flex-shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Active Hotel / Business Header */}
      <div className="p-3.5 border-b border-slate-100 flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-orange-50 border border-orange-200 text-orange-600 flex items-center justify-center flex-shrink-0">
          <Building2 className="w-4.5 h-4.5" />
        </div>
        <div className="min-w-0">
          <h1 className="text-sm font-black text-slate-900 truncate">{hotel?.name || "My Restaurant"}</h1>
          <p className="text-[10px] font-bold text-emerald-600 flex items-center gap-1">
            <BadgeCheck className="w-3 h-3 flex-shrink-0" />
            <span>Verified</span>
            <span className="inline-flex items-center gap-1 ml-1 text-emerald-700">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Live
            </span>
          </p>
        </div>
      </div>

      {!online && (
        <div className="mx-3 mt-2 p-2 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold flex items-center gap-1.5">
          <WifiOff className="w-3.5 h-3.5 flex-shrink-0" /> Offline Mode — Reconnect to sync
        </div>
      )}

      {/* Live Role-wise Access Switcher (locked when staff logs in via PIN) */}
      <div className="px-3 pt-2 pb-1">
        <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">
          Staff Role View {activeStaffName ? `(${activeStaffName})` : ""}
        </label>
        {isStaffLocked ? (
          <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 text-[11px] font-bold bg-orange-50 border border-orange-200 text-orange-800 rounded-xl">
            <span className="truncate">{activeStaffName} • {getRoleConfig(activeRole).label}</span>
            <button
              onClick={() => handleSwitchRole("owner", null, null, false)}
              className="text-[10px] underline font-black cursor-pointer whitespace-nowrap"
            >
              Exit
            </button>
          </div>
        ) : (
          <select
            value={activeRole}
            onChange={(e) => handleSwitchRole(e.target.value, null, null, false)}
            className="w-full px-2.5 py-1.5 text-[11px] font-bold bg-orange-50 border border-orange-200 text-orange-800 rounded-xl cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          >
            {POS_ROLES.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        )}
      </div>

      {/* Live Outlet Switcher */}
      {outletsList.length > 0 && (
        <div className="px-3 pt-2.5 pb-1">
          <label className="block text-[9px] font-black uppercase text-slate-400 mb-1">Active Outlet</label>
          <select
            value={selectedOutletId}
            onChange={(e) => setSelectedOutletId(e.target.value)}
            className="w-full px-2.5 py-1.5 text-[11px] font-bold bg-orange-50/70 border border-orange-200 text-slate-800 rounded-xl cursor-pointer focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          >
            <option value="all">All Outlets (Centralised)</option>
            {outletsList.map((o) => (
              <option key={o.id} value={o.id}>{o.name}</option>
            ))}
          </select>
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
          <img
            src="/logo.jpg"
            alt="College Crave"
            className="w-7 h-7 rounded-lg object-cover border border-orange-200 flex-shrink-0"
          />
          <div className="min-w-0">
            <p className="text-xs font-black text-slate-900 truncate">{hotel?.name || "College Crave POS"}</p>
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
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Desktop Sticky Full-Height Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:h-screen lg:sticky lg:top-0 bg-white border-r border-slate-200 flex-col flex-shrink-0">
        {sidebarContent}
      </aside>

      <main className="flex-1 min-w-0 p-3 sm:p-5 lg:p-6 overflow-x-hidden">
        {tab === "dashboard" && <RmsDashboardView data={dashboard} onRefresh={loadAll} />}
        {tab === "tables" && <TablesAndFloorView />}
        {tab === "inventory" && <InventoryManagementView />}
        {tab === "recipes" && <RecipeCostingView />}
        {tab === "suppliers" && <PurchaseSuppliersView />}
        {tab === "expenses" && <FinanceAccountingView />}
        {tab === "shifts" && <ShiftsView />}
        {tab === "crm" && <CustomerManagementView />}
        {tab === "qr" && <QrManagerView hotel={hotel} orders={orders} onRefresh={loadAll} />}
        {tab === "online" && <ConfigSectionView section="onlineOrdering" />}
        {tab === "whatsapp" && <MarketingWhatsAppView />}
        {tab === "staff" && <StaffManagementFullView />}
        {tab === "payroll" && <PayrollView />}
        {tab === "loyalty" && <LoyaltyView />}
        {tab === "reports" && <ReportsAnalyticsView />}
        {tab === "ai" && <ReportsAndAiView mode="ai" />}
        {tab === "offline" && <OfflineBillingView />}
        {tab === "integrations" && <ConfigSectionView section="integrations" />}
        {tab === "audit" && <AntiTheftSecurityView />}
        {tab === "outlets" && <OutletsManagerView />}
        {tab === "deliveries" && <DeliveryExecutiveView />}
        {tab === "reservations" && <ReceptionistView />}
        {tab === "pms" && <HotelPmsView />}
        {tab === "roles" && (
          <RoleMatrixView
            activeRole={activeRole}
            onSwitchRole={(r) => handleSwitchRole(r, null, null, false)}
            onOverridesUpdated={(ov) => setRoleOverrides(ov || {})}
            onPinLoginSuccess={(staff) =>
              handleSwitchRole(staff.roleKey || "custom", staff.customPermissions || null, staff.name, true)
            }
          />
        )}
        {tab === "subscription" && <SubscriptionSettingsView />}
        {tab === "account" && <AccountSecurityView user={user} onUserUpdated={(u) => setUser(u)} />}

        {tab === "pos" && (
          <SmartPosBillingView hotel={hotel} menu={menu} orders={orders} onRefresh={loadAll} />
        )}

        {tab === "orders" && (
          <OrderManagementView orders={orders} hotel={hotel} onRefresh={loadAll} />
        )}
        {tab === "kitchen" && (
          <KitchenManagementView orders={orders} hotel={hotel} onRefresh={loadAll} />
        )}

        {tab === "menu" && (
          <MenuManagementView hotel={hotel} menu={menu} onRefresh={loadAll} />
        )}

        {tab === "settings" && (
          <BusinessSettingsView
            hotel={hotel}
            onSaved={(h) => {
              setHotel(h);
              if (typeof window !== "undefined" && (h?.slug || h?.id)) {
                window.history.replaceState(null, "", `/${h.slug || h.id}`);
              }
            }}
          />
        )}
      </main>
    </div>
  );
}
