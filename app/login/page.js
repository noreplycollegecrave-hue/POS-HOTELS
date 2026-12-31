"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Building2, Phone, Lock, Loader2, ShieldCheck, MessageCircle } from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";
import { setHotelSession } from "@/lib/hotelAuth";

export default function HotelLoginPage() {
  const router = useRouter();
  const googleBtnRef = useRef(null);
  const [mode, setMode] = useState("password"); // "password" | "whatsapp" | "forgot"
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [loading, setLoading] = useState(false);

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  const routeAfterAuth = (data) => {
    setHotelSession(data.token, data.user);
    if (!data.user?.phoneVerified || !data.user?.googleLinked) {
      toast("Complete your one-time setup (WhatsApp OTP + Google ID).");
      router.replace("/verify-whatsapp");
    } else {
      toast.success("Welcome back!");
      router.replace("/");
    }
  };

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  useEffect(() => {
    if (!googleClientId) return;
    const scriptId = "google-gsi-hotel-pos";
    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          try {
            setLoading(true);
            const res = await hotelApi.post("/auth/google", { idToken: response.credential });
            routeAfterAuth(res.data?.data || res.data);
          } catch (err) {
            toast.error(
              err?.response?.data?.message ||
                "This Google account is not linked. Login with your Admin-provided ID & Password first."
            );
          } finally {
            setLoading(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        width: 340,
        text: "continue_with",
      });
    };

    if (document.getElementById(scriptId)) {
      initGoogle();
      return;
    }
    const script = document.createElement("script");
    script.id = scriptId;
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.body.appendChild(script);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [googleClientId]);

  const handlePasswordLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const res = await hotelApi.post("/auth/login", { phone: phone.trim(), password });
      routeAfterAuth(res.data?.data || res.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || "Invalid ID or password");
    } finally {
      setLoading(false);
    }
  };

  const handleSendLoginOtp = async () => {
    if (!phone.trim() || loading || cooldown > 0) return;
    setLoading(true);
    try {
      const res = await hotelApi.post("/auth/otp-login/send", { phone: phone.trim() });
      const data = res.data?.data || res.data;
      setOtpSent(true);
      setCooldown(data.cooldownSeconds || 45);
      toast.success(data.simulated ? "OTP generated (test mode)." : "OTP sent to your WhatsApp!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not send WhatsApp OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLoginOtp = async (e) => {
    e.preventDefault();
    if (otp.length !== 6 || loading) return;
    setLoading(true);
    try {
      const res = await hotelApi.post("/auth/otp-login/verify", { phone: phone.trim(), otp });
      routeAfterAuth(res.data?.data || res.data);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Invalid OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetOtp = async () => {
    if (!phone.trim() || loading || cooldown > 0) return;
    setLoading(true);
    try {
      const res = await hotelApi.post("/auth/forgot-password/send", { phone: phone.trim() });
      const data = res.data?.data || res.data;
      setOtpSent(true);
      setCooldown(data.cooldownSeconds || 45);
      toast.success(data.simulated ? "Reset OTP generated (test mode)." : "Password reset OTP sent to WhatsApp!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not send reset OTP");
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (otp.length !== 6 || newPassword.length < 6 || loading) return;
    setLoading(true);
    try {
      await hotelApi.post("/auth/forgot-password/reset", {
        phone: phone.trim(),
        otp,
        newPassword,
        logoutAllDevices: true,
      });
      toast.success("Password reset! Please login with your new password.");
      setMode("password");
      setPassword("");
      setNewPassword("");
      setOtp("");
      setOtpSent(false);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Reset failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-orange-50 via-white to-slate-100">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 text-white flex items-center justify-center shadow-sm">
            <Building2 className="w-6 h-6 text-orange-400" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900">College Crave Hotel POS</h1>
            <p className="text-xs text-slate-500 font-medium">Partner Login Portal (ID, WhatsApp or Google)</p>
          </div>
        </div>

        {/* 2 Form Login Modes: ID+Password | WhatsApp OTP */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode("password")}
            className={`py-2 rounded-xl cursor-pointer transition-all ${
              mode === "password" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
            }`}
          >
            ID &amp; Password
          </button>
          <button
            type="button"
            onClick={() => setMode("whatsapp")}
            className={`py-2 rounded-xl cursor-pointer transition-all flex items-center justify-center gap-1 ${
              mode === "whatsapp" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-500"
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp OTP
          </button>
        </div>

        {mode === "password" ? (
          <form onSubmit={handlePasswordLogin} className="space-y-3 text-xs">
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                required
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit registered phone number"
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                required
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password"
                className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Login with ID &amp; Password
            </button>

            <div className="text-right">
              <button
                type="button"
                onClick={() => { setMode("forgot"); setOtp(""); setOtpSent(false); }}
                className="text-[11px] font-bold text-orange-600 hover:underline cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>
          </form>
        ) : mode === "forgot" ? (
          <form onSubmit={handleResetPassword} className="space-y-3 text-xs">
            <p className="text-[11px] text-slate-500">Reset your password using a 6-digit OTP sent to your WhatsApp number.</p>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Registered WhatsApp number"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <button
                type="button"
                disabled={loading || cooldown > 0 || !phone.trim()}
                onClick={handleSendResetOtp}
                className="px-3.5 py-2.5 rounded-xl bg-emerald-600 disabled:opacity-50 text-white font-bold whitespace-nowrap cursor-pointer"
              >
                {cooldown > 0 ? `${cooldown}s` : otpSent ? "Resend" : "Send OTP"}
              </button>
            </div>
            <input
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="6-digit WhatsApp OTP"
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-center font-mono font-bold tracking-widest"
            />
            <input
              required
              type="password"
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
            />
            <button
              type="submit"
              disabled={loading || otp.length !== 6 || newPassword.length < 6}
              className="w-full py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-black text-sm cursor-pointer shadow-xs"
            >
              {loading ? "Resetting..." : "Reset Password"}
            </button>
            <div className="text-center">
              <button type="button" onClick={() => setMode("password")} className="text-[11px] font-bold text-slate-500 hover:underline cursor-pointer">
                ← Back to Login
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyLoginOtp} className="space-y-3 text-xs">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Verified WhatsApp number"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <button
                type="button"
                disabled={loading || cooldown > 0 || !phone.trim()}
                onClick={handleSendLoginOtp}
                className="px-3.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold whitespace-nowrap cursor-pointer"
              >
                {cooldown > 0 ? `${cooldown}s` : otpSent ? "Resend" : "Send OTP"}
              </button>
            </div>

            <input
              type="text"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
              placeholder="Enter 6-digit WhatsApp OTP"
              className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center font-mono text-lg font-black tracking-widest"
            />

            <button
              type="submit"
              disabled={loading || otp.length !== 6}
              className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Login with WhatsApp OTP
            </button>
          </form>
        )}

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="h-px bg-slate-200 flex-1" />
          <span className="text-[10px] font-bold uppercase text-slate-400">Or continue with</span>
          <div className="h-px bg-slate-200 flex-1" />
        </div>

        {/* Google Login (Linked Accounts Only) */}
        <div className="flex justify-center min-h-[42px]">
          {googleClientId ? (
            <div ref={googleBtnRef} />
          ) : (
            <p className="text-[11px] text-slate-400 text-center">
              Google Sign-In unavailable (Client ID not configured).
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-start gap-2 text-[11px] text-slate-500 leading-relaxed">
          <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
          <span>
            Accounts are provisioned by <b className="text-slate-800">College Crave Admin</b>. After first login,
            verify WhatsApp &amp; link Google to sign in with any of the 3 methods.
          </span>
        </div>
      </div>
    </div>
  );
}
