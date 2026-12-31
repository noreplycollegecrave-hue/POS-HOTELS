"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle, Loader2, ShieldCheck, LogOut, CheckCircle2, ArrowRight } from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";
import { getHotelToken, setHotelSession, clearHotelSession } from "@/lib/hotelAuth";

export default function CompleteSetupPage() {
  const router = useRouter();
  const googleBtnRef = useRef(null);
  const [user, setUser] = useState(null);
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

  const refreshProfile = useCallback(async () => {
    try {
      const res = await hotelApi.get("/auth/me");
      const data = res.data?.data || res.data;
      const u = data?.user;
      if (!u) {
        router.replace("/login");
        return;
      }
      setUser(u);
      setHotelSession(getHotelToken(), u);
      if (u.phone && !phone) setPhone(u.phone.replace(/^91/, ""));
      if (u.phoneVerified && u.googleLinked) {
        router.replace("/");
      }
    } catch {
      router.replace("/login");
    }
  }, [router, phone]);

  useEffect(() => {
    if (!getHotelToken()) {
      router.replace("/login");
      return;
    }
    refreshProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setInterval(() => setCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(id);
  }, [cooldown]);

  // Render Google Sign-In button for Step 2 (Merge Google ID)
  useEffect(() => {
    if (!googleClientId || !user || user.googleLinked) return;
    const scriptId = "google-gsi-link-pos";
    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setLinkingGoogle(true);
          try {
            const res = await hotelApi.post("/auth/google/link", { idToken: response.credential });
            const data = res.data?.data || res.data;
            setHotelSession(data.token, data.user);
            setUser(data.user);
            toast.success("Google ID merged successfully!");
            if (data.user?.phoneVerified && data.user?.googleLinked) {
              router.replace("/");
            }
          } catch (err) {
            toast.error(err?.response?.data?.message || "Failed to link Google ID");
          } finally {
            setLinkingGoogle(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: "outline",
        size: "large",
        width: 320,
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
  }, [googleClientId, user, router]);

  const handleSendOtp = async () => {
    if (!phone.trim() || sending || cooldown > 0) return;
    setSending(true);
    try {
      const res = await hotelApi.post("/auth/otp/send", { phone: phone.trim() });
      const data = res.data?.data || res.data;
      setOtpSent(true);
      setCooldown(data.cooldownSeconds || 45);
      toast.success(data.simulated ? "OTP generated (test mode)." : "6-digit OTP sent to your WhatsApp!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to send OTP");
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    if (!otp.trim() || verifying) return;
    setVerifying(true);
    try {
      const res = await hotelApi.post("/auth/otp/verify", { phone: phone.trim(), otp: otp.trim() });
      const data = res.data?.data || res.data;
      setHotelSession(data.token, data.user);
      setUser(data.user);
      toast.success("WhatsApp number verified!");
      if (data.user?.phoneVerified && data.user?.googleLinked) {
        router.replace("/");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Incorrect OTP");
    } finally {
      setVerifying(false);
    }
  };

  const handleLogout = () => {
    clearHotelSession();
    router.replace("/login");
  };

  const phoneDone = Boolean(user?.phoneVerified);
  const googleDone = Boolean(user?.googleLinked);

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-emerald-50 via-white to-slate-100">
      <div className="max-w-lg w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-7 space-y-5">
        <div className="flex items-start justify-between">
          <div>
            <h1 className="text-xl font-black text-slate-900">One-Time Account Setup</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Complete both steps to unlock Hotel POS &amp; enable login via ID, WhatsApp OTP, or Google.
            </p>
          </div>
          <button onClick={handleLogout} className="p-2 rounded-xl text-slate-400 hover:text-rose-600 cursor-pointer" title="Logout">
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* STEP 1: Verify WhatsApp Number */}
        <div className={`p-5 rounded-2xl border-2 space-y-3 ${phoneDone ? "bg-emerald-50/70 border-emerald-300" : "bg-slate-50 border-slate-200"}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900">
              {phoneDone ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <MessageCircle className="w-5 h-5 text-emerald-600" />
              )}
              <span>1. Verify Phone with WhatsApp OTP</span>
            </div>
            {phoneDone && <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white">Verified</span>}
          </div>

          {!phoneDone ? (
            <div className="space-y-2.5 text-xs">
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit WhatsApp number"
                  className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl"
                />
                <button
                  type="button"
                  disabled={sending || cooldown > 0 || !phone.trim()}
                  onClick={handleSendOtp}
                  className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold whitespace-nowrap cursor-pointer"
                >
                  {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : cooldown > 0 ? `${cooldown}s` : otpSent ? "Resend" : "Send OTP"}
                </button>
              </div>
              <form onSubmit={handleVerifyOtp} className="flex gap-2">
                <input
                  type="text"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit OTP"
                  className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-xl font-mono font-bold tracking-widest text-center"
                />
                <button
                  type="submit"
                  disabled={verifying || otp.length !== 6}
                  className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold cursor-pointer"
                >
                  {verifying ? "..." : "Verify"}
                </button>
              </form>
            </div>
          ) : (
            <p className="text-xs text-emerald-800 font-semibold">WhatsApp verified: +{user?.phone}</p>
          )}
        </div>

        {/* STEP 2: Merge Google ID */}
        <div className={`p-5 rounded-2xl border-2 space-y-3 ${googleDone ? "bg-emerald-50/70 border-emerald-300" : "bg-slate-50 border-slate-200"}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-black text-slate-900">
              {googleDone ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              ) : (
                <ShieldCheck className="w-5 h-5 text-blue-600" />
              )}
              <span>2. Merge Your Google ID</span>
            </div>
            {googleDone && <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-600 text-white">Linked</span>}
          </div>

          {!googleDone ? (
            <div className="space-y-2 flex flex-col items-center">
              <p className="text-xs text-slate-600 w-full">
                Link your Google account so you can log in with Google anytime without a password.
              </p>
              {linkingGoogle ? (
                <Loader2 className="w-6 h-6 text-blue-600 animate-spin" />
              ) : googleClientId ? (
                <div ref={googleBtnRef} />
              ) : (
                <p className="text-[11px] text-amber-700">Set NEXT_PUBLIC_GOOGLE_CLIENT_ID in Vercel to enable Google merge.</p>
              )}
            </div>
          ) : (
            <p className="text-xs text-emerald-800 font-semibold">Linked Google ID: {user?.email}</p>
          )}
        </div>

        {phoneDone && googleDone && (
          <button
            onClick={() => router.replace("/")}
            className="w-full py-3 rounded-2xl bg-orange-600 text-white text-sm font-black flex items-center justify-center gap-2 cursor-pointer"
          >
            Open Hotel POS <ArrowRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}
