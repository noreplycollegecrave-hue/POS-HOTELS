import { Suspense } from "react";
import PublicOrderingClient from "@/components/PublicOrderingClient";

export default async function OnlineOrderingPage({ params }) {
  const { hotelId } = await params;
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm font-bold text-orange-600">Loading Menu...</div>}>
      <PublicOrderingClient hotelId={hotelId} mode="online" />
    </Suspense>
  );
}
