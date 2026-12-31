"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, ShieldAlert } from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";
import { getHotelToken } from "@/lib/hotelAuth";
import HotelPosDashboard from "@/app/page";

export default function HotelSlugPortalPage() {
  const { slug } = useParams();
  const router = useRouter();
  const [allowed, setAllowed] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function verifyAccess() {
      const token = getHotelToken();
      if (!token) {
        router.replace(`/login?hotel=${encodeURIComponent(String(slug || ""))}`);
        return;
      }
      try {
        const res = await hotelApi.get("/auth/me");
        const me = res.data?.data || res.data;
        const mySlug = String(me?.hotel?.slug || "").toLowerCase();
        const myId = String(me?.hotel?.id || "").toLowerCase();
        const target = String(slug || "").toLowerCase();

        if (target === mySlug || target === myId) {
          if (typeof window !== "undefined") {
            sessionStorage.setItem("activeHotelSlug", me?.hotel?.slug || me?.hotel?.id || target);
          }
          if (active) setAllowed(true);
          return;
        }
        if (active) {
          setError(`Your account does not have access to "${slug}".`);
        }
      } catch {
        router.replace(`/login?hotel=${encodeURIComponent(String(slug || ""))}`);
      }
    }
    verifyAccess();
    return () => {
      active = false;
    };
  }, [slug, router]);

  if (allowed) {
    return <HotelPosDashboard />;
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 max-w-md w-full text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-rose-500 mx-auto" />
          <h2 className="text-lg font-black text-slate-900">Access Denied</h2>
          <p className="text-xs text-slate-500">{error}</p>
          <button
            onClick={() => router.replace("/")}
            className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold cursor-pointer"
          >
            Go to My POS Portal
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 gap-2 text-xs text-slate-500 font-bold">
      <Loader2 className="w-6 h-6 text-orange-600 animate-spin" />
      Opening /{slug} portal...
    </div>
  );
}
