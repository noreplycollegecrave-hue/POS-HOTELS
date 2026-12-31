"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Lock,
  Phone,
  MonitorSmartphone,
  LogOut,
  History,
  BadgeCheck,
  Loader2,
  Trash2,
  ShieldAlert,
  Save,
} from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";
import { getHotelToken, setHotelSession, clearHotelSession } from "@/lib/hotelAuth";

export default function AccountSecurityView({ user, onUserUpdated }) {
  const router = useRouter();
  const [name, setName] = useState(user?.name || "");
  const [savingProfile, setSavingProfile] = useState(false);

  // Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [logoutOthers, setLogoutOthers] = useState(true);
  const [savingPass, setSavingPass] = useState(false);

  // Change phone state
  const [newPhone, setNewPhone] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");
  const [phoneOtpSent, setPhoneOtpSent] = useState(false);
  const [phoneBusy, setPhoneBusy] = useState(false);

  // Sessions & history
  const [sessions, setSessions] = useState([]);
  const [history, setHistory] = useState([]);
  const [loadingSec, setLoadingSec] = useState(true);

  const loadSecurityData = useCallback(async () => {
    setLoadingSec(true);
    try {
      const [sRes, hRes] = await Promise.allSettled([
        hotelApi.get("/account/sessions"),
        hotelApi.get("/account/login-history"),
      ]);
      if (sRes.status === "fulfilled") setSessions(sRes.value.data?.data?.sessions || []);
      if (hRes.status === "fulfilled") setHistory(hRes.value.data?.data?.history || []);
    } finally {
      setLoadingSec(false);
    }
  }, []);

  useEffect(() => {
    setName(user?.name || "");
    loadSecurityData();
  }, [user?.name, loadSecurityData]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await hotelApi.patch("/account/profile", { name: name.trim() });
      const updated = res.data?.data?.user;
      if (updated) {
        setHotelSession(getHotelToken(), updated);
        onUserUpdated?.(updated);
      }
      toast.success("Profile updated!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update profile");
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSavingPass(true);
    try {
      const res = await hotelApi.post("/account/password/change", {
        currentPassword,
        newPassword,
        logoutOthers,
      });
      const freshToken = res.data?.data?.token;
      if (freshToken) setHotelSession(freshToken, user);
      setCurrentPassword("");
      setNewPassword("");
      toast.success("Password updated!");
      loadSecurityData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Password change failed");
    } finally {
      setSavingPass(false);
    }
  };

  const handleSendPhoneOtp = async () => {
    if (!newPhone.trim() || phoneBusy) return;
    setPhoneBusy(true);
    try {
      const res = await hotelApi.post("/account/phone/send-otp", { newPhone: newPhone.trim() });
      setPhoneOtpSent(true);
      toast.success(res.data?.message || "OTP sent to new WhatsApp number!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send OTP");
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleVerifyPhoneChange = async (e) => {
    e.preventDefault();
    if (phoneOtp.length !== 6 || phoneBusy) return;
    setPhoneBusy(true);
    try {
      const res = await hotelApi.post("/account/phone/verify-otp", {
        newPhone: newPhone.trim(),
        otp: phoneOtp.trim(),
      });
      const data = res.data?.data || res.data;
      if (data?.token && data?.user) {
        setHotelSession(data.token, data.user);
        onUserUpdated?.(data.user);
      }
      setNewPhone("");
      setPhoneOtp("");
      setPhoneOtpSent(false);
      toast.success("Mobile number changed & verified!");
      loadSecurityData();
    } catch (err) {
      toast.error(err?.response?.data?.message || "OTP verification failed");
    } finally {
      setPhoneBusy(false);
    }
  };

  const handleRevokeSession = async (sessionId, isCurrent) => {
    try {
      await hotelApi.delete(`/account/sessions/${sessionId}`);
      if (isCurrent) {
        clearHotelSession();
        router.replace("/login");
        return;
      }
      toast.success("Device logged out!");
      loadSecurityData();
    } catch {
      toast.error("Failed to logout device");
    }
  };

  const handleLogoutAll = async () => {
    if (!window.confirm("Log out from ALL devices including this one?")) return;
    try {
      await hotelApi.post("/account/logout-all", {});
    } catch {}
    clearHotelSession();
    toast.success("Logged out from all devices.");
    router.replace("/login");
  };

  return (
    <div className="space-y-5 max-w-4xl">
      <div>
        <h2 className="text-xl font-black text-slate-900">Account &amp; Security</h2>
        <p className="text-xs text-slate-500">
          Manage your profile, password, WhatsApp number, active devices, and login history.
        </p>
      </div>

      {/* Connected Methods Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center gap-3">
          <Lock className="w-5 h-5 text-orange-600" />
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">ID &amp; Password</p>
            <p className="font-bold text-slate-900">Active</p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center gap-3">
          <BadgeCheck className={`w-5 h-5 ${user?.phoneVerified ? "text-emerald-600" : "text-slate-300"}`} />
          <div>
            <p className="text-[10px] font-bold uppercase text-slate-400">WhatsApp Number</p>
            <p className="font-bold text-slate-900">{user?.phone ? `+${user.phone}` : "Not set"}</p>
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-white border border-slate-200 flex items-center gap-3">
          <BadgeCheck className={`w-5 h-5 ${user?.googleLinked ? "text-blue-600" : "text-slate-300"}`} />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase text-slate-400">Google ID</p>
            <p className="font-bold text-slate-900 truncate">{user?.email || "Not linked"}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Profile Management */}
        <form onSubmit={handleSaveProfile} className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3 text-xs">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <User className="w-4 h-4 text-orange-600" /> Profile Management
          </h3>
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">Owner Full Name</label>
            <input required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          </div>
          <button disabled={savingProfile} type="submit" className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold flex items-center gap-1.5 cursor-pointer">
            <Save className="w-3.5 h-3.5" /> {savingProfile ? "Saving..." : "Save Profile"}
          </button>
        </form>

        {/* Change Password */}
        <form onSubmit={handleChangePassword} className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3 text-xs">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Lock className="w-4 h-4 text-orange-600" /> Change Password
          </h3>
          <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} placeholder="Current password" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input required minLength={6} type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="New password (min 6 chars)" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <label className="flex items-center gap-2 text-[11px] font-semibold text-slate-600">
            <input type="checkbox" checked={logoutOthers} onChange={(e) => setLogoutOthers(e.target.checked)} className="accent-orange-600" />
            Log out all other devices after password change
          </label>
          <button disabled={savingPass} type="submit" className="px-4 py-2 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">
            {savingPass ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>

      {/* Change Mobile Number */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3 text-xs">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <Phone className="w-4 h-4 text-emerald-600" /> Change WhatsApp Mobile Number
        </h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input type="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="New 10-digit WhatsApp number" className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <button type="button" disabled={phoneBusy || !newPhone.trim()} onClick={handleSendPhoneOtp} className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-bold cursor-pointer">
            {phoneBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : phoneOtpSent ? "Resend OTP" : "Send OTP to New Number"}
          </button>
        </div>
        {phoneOtpSent && (
          <form onSubmit={handleVerifyPhoneChange} className="flex gap-2">
            <input maxLength={6} value={phoneOtp} onChange={(e) => setPhoneOtp(e.target.value.replace(/\D/g, ""))} placeholder="6-digit OTP" className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold tracking-widest text-center" />
            <button type="submit" disabled={phoneBusy || phoneOtp.length !== 6} className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">Verify &amp; Update</button>
          </form>
        )}
      </div>

      {/* Active Sessions (Multi-Device) */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <MonitorSmartphone className="w-4 h-4 text-blue-600" /> Active Devices &amp; Sessions ({sessions.length})
          </h3>
          <button onClick={handleLogoutAll} className="px-3.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold flex items-center gap-1.5 cursor-pointer">
            <ShieldAlert className="w-3.5 h-3.5" /> Logout All Devices
          </button>
        </div>

        {loadingSec ? (
          <p className="text-slate-400">Loading sessions...</p>
        ) : sessions.length === 0 ? (
          <p className="text-slate-400">No tracked sessions yet (sign out &amp; back in to track this device).</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <div key={s.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">
                    {s.device}{" "}
                    {s.isCurrent && <span className="ml-1.5 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[9px] font-black uppercase">This Device</span>}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {s.ip} • via {s.method?.replace(/_/g, " ")} • Active {s.lastActiveAt ? new Date(s.lastActiveAt).toLocaleString("en-IN") : "—"}
                  </p>
                </div>
                <button onClick={() => handleRevokeSession(s.id, s.isCurrent)} className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-700 font-bold flex items-center gap-1 cursor-pointer">
                  {s.isCurrent ? <LogOut className="w-3.5 h-3.5" /> : <Trash2 className="w-3.5 h-3.5" />}
                  {s.isCurrent ? "Logout" : "Revoke"}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Login History */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3 text-xs">
        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
          <History className="w-4 h-4 text-slate-600" /> Login &amp; Security History
        </h3>
        {history.length === 0 ? (
          <p className="text-slate-400">No login history recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
            {history.map((h) => (
              <div key={h.id} className="py-2.5 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-800">
                    <span className={`mr-1.5 px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${h.status === "success" ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"}`}>
                      {h.status}
                    </span>
                    {String(h.method || "").replace(/_/g, " ")} — {h.device}
                  </p>
                  <p className="text-[10px] text-slate-400">{h.ip}{h.reason ? ` • ${h.reason}` : ""}</p>
                </div>
                <span className="text-[10px] text-slate-500 whitespace-nowrap font-mono">
                  {h.createdAt ? new Date(h.createdAt).toLocaleString("en-IN") : "—"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
