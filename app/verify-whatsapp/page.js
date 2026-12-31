"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Loader2, ShieldCheck, LogOut } from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";
import { getHotelToken, getHotelUser, setHotelSession, clearHotelSession } from "@/lib/hotelAuth";

export default function VerifyWhatsAppOtpPage() {
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    const token = getHotelToken();
    if (!token) {
      router.replace("/login");
      return;
    }
    const cached = getHotelUser();
    if (cached?.phoneVerified) {
      router.replace("/");
      return;
    }
    if (cached?.phone) {
      setPhone(cached.phone.replace(/^91/, ""));
    }
  }, [router]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  const handleSendOtp = async () => {
    if (!phone.trim() || sending || cooldown > 0) return;
    setSending(true);
    try {
      const res = await hotelApi.post("/auth/otp/send", { phone: phone.trim() });
      const data = res.data?.data || res.data;
      setOtpSent(true);
      setCooldown(data.cooldownSeconds || 45);
      toast.success(
        data.simulated
          ? "OTP generated (WhatsApp in test mode)."
          : "6-digit OTP sent to your WhatsApp!"
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || "Failed to send OTP");
    } finally {
      setSending(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!otp.trim() || verifying) return;
    setVerifying(true);
    try {
      const res = await hotelApi.post("/auth/otp/verify", {
        phone: phone.trim(),
        otp: otp.trim(),
      });
      const data = res.data?.data || res.data;
      setHotelSession(data.token, data.user);
      toast.success("WhatsApp verified! Opening Hotel POS...");
      router.replace("/");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || "Incorrect OTP");
    } finally {
      setVerifying(false);
    }
  };

  const handleLogout = () => {
    clearHotelSession();
    router.replace("/login");
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-50 via-white to-slate-100">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-7 space-y-5">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center">
              <MessageCircle className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-black text-slate-900">Verify WhatsApp Number</h1>
              <p className="text-xs text-slate-500">One-time verification to unlock Hotel POS</p>
            </div>
          </div>
          <button onClick={handleLogout} className="p-2 rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer" title="Logout">
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="font-bold text-slate-700 block mb-1">WhatsApp Number (India)</label>
            <div className="flex gap-2">
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit WhatsApp number"
                className="flex-1 px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
              />
              <button
                type="button"
                disabled={sending || cooldown > 0 || !phone.trim()}
                onClick={handleSendOtp}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold whitespace-nowrap cursor-pointer"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : cooldown > 0 ? (
                  `Resend (${cooldown}s)`
                ) : otpSent ? (
                  "Resend OTP"
                ) : (
                  "Send OTP"
                )}
              </button>
            </div>
          </div>

          <form onSubmit={handleVerify} className="space-y-3 pt-1">
            <div>
              <label className="font-bold text-slate-700 block mb-1">6-Digit OTP</label>
              <input
                type="text"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                placeholder="Enter 6-digit code from WhatsApp"
                className="w-full px-3 py-3 bg-slate-50 border border-slate-200 rounded-xl text-center font-mono text-lg font-black tracking-widest"
              />
            </div>

            <button
              type="submit"
              disabled={verifying || otp.length !== 6}
              className="w-full py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
              Verify & Unlock Hotel POS
            </button>
          </form>
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>OTP is sent from College Crave's official WhatsApp number and expires in 5 minutes.</span>
        </div>
      </div>
    </div>
  );
}
