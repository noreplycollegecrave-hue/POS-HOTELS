"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Building2, Phone, Lock, User, Loader2, ShieldCheck } from "lucide-react";
import toast from "react-hot-toast";
import { hotelApi } from "@/lib/hotelApi";
import { setHotelSession } from "@/lib/hotelAuth";

export default function HotelLoginPage() {
  const router = useRouter();
  const googleBtnRef = useRef(null);
  const [mode, setMode] = useState("login"); // "login" | "register"
  const [name, setName] = useState("");
  const [hotelName, setHotelName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const googleClientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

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
            const data = res.data?.data || res.data;
            setHotelSession(data.token, data.user);
            if (!data.user?.phoneVerified) {
              toast("Please verify your WhatsApp number once.");
              router.replace("/verify-whatsapp");
            } else {
              toast.success("Welcome back!");
              router.replace("/");
            }
          } catch (err) {
            toast.error(err?.response?.data?.message || "Google sign-in failed");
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
  }, [googleClientId, router]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    try {
      const endpoint = mode === "register" ? "/auth/register" : "/auth/login";
      const payload =
        mode === "register"
          ? { name: name.trim(), hotelName: hotelName.trim(), phone: phone.trim(), password }
          : { phone: phone.trim(), password };
      const res = await hotelApi.post(endpoint, payload);
      const data = res.data?.data || res.data;
      setHotelSession(data.token, data.user);

      if (!data.user?.phoneVerified) {
        toast.success(
          mode === "register"
            ? "Account created! Enter the WhatsApp OTP to verify."
            : "Please verify your WhatsApp number once."
        );
        router.replace("/verify-whatsapp");
      } else {
        toast.success("Signed in!");
        router.replace("/");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.response?.data?.error || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-orange-50 via-white to-slate-100">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 shadow-xl p-7 space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-900 text-white flex items-center justify-center">
            <Building2 className="w-6 h-6 text-orange-400" />
          </div>
          <div>
            <h1 className="text-xl font-black text-slate-900">College Crave Hotel POS</h1>
            <p className="text-xs text-slate-500 font-medium">Room Service, Dining & Kitchen Terminal</p>
          </div>
        </div>

        {/* Mode Toggle */}
        <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode("login")}
            className={`py-2 rounded-xl cursor-pointer transition-all ${
              mode === "login" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
            }`}
          >
            Login
          </button>
          <button
            type="button"
            onClick={() => setMode("register")}
            className={`py-2 rounded-xl cursor-pointer transition-all ${
              mode === "register" ? "bg-white text-slate-900 shadow-xs" : "text-slate-500"
            }`}
          >
            Create Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {mode === "register" && (
            <>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Owner full name"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="relative">
                <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={hotelName}
                  onChange={(e) => setHotelName(e.target.value)}
                  placeholder="Hotel name (e.g. Royal Inn)"
                  className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </>
          )}

          <div className="relative">
            <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              required
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="10-digit WhatsApp phone number"
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <div className="relative">
            <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              required
              type="password"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-black text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === "register" ? "Create Account & Send WhatsApp OTP" : "Login with Phone"}
          </button>
        </form>

        {/* Divider */}
        <div className="flex items-center gap-3">
          <div className="h-px bg-slate-200 flex-1" />
          <span className="text-[10px] font-bold uppercase text-slate-400">Or continue with</span>
          <div className="h-px bg-slate-200 flex-1" />
        </div>

        {/* Google Login */}
        <div className="flex justify-center min-h-[42px]">
          {googleClientId ? (
            <div ref={googleBtnRef} />
          ) : (
            <p className="text-[11px] text-slate-400 text-center">
              Set <code className="font-mono font-bold">NEXT_PUBLIC_GOOGLE_CLIENT_ID</code> to enable Google Sign-In.
            </p>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-400">
          <ShieldCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span>One-time WhatsApp OTP verification is required once for every Hotel POS owner.</span>
        </div>
      </div>
    </div>
  );
}
