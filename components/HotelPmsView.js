"use client";

import { useEffect, useState, useCallback } from "react";
import toast from "react-hot-toast";
import { BedDouble, RefreshCw, Plus, Trash2, Sparkles, BellRing, CheckCircle2 } from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export default function HotelPmsView() {
  const [rooms, setRooms] = useState([]);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState({ roomNumber: "", category: "Deluxe", floor: "1", ratePerNight: 2500 });

  const load = useCallback(async () => {
    try {
      const [r1, r2] = await Promise.all([
        hotelApi.get("/pms/rooms"),
        hotelApi.get("/service-requests"),
      ]);
      setRooms(r1.data?.data?.rooms || []);
      setRequests(r2.data?.data?.requests || []);
    } catch {}
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) load();
    }, 10000);
    return () => clearInterval(t);
  }, [load]);

  const addRoom = async (e) => {
    e.preventDefault();
    if (!form.roomNumber.trim()) return;
    try {
      await hotelApi.post("/pms/rooms", form);
      setForm({ roomNumber: "", category: "Deluxe", floor: "1", ratePerNight: 2500 });
      toast.success("Room added!");
      load();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to add room");
    }
  };

  const checkIn = async (room) => {
    const guestName = window.prompt("Guest Name:");
    if (!guestName) return;
    const guestPhone = window.prompt("Guest Phone (optional):") || "";
    try {
      await hotelApi.patch(`/pms/rooms/${room.id}`, {
        status: "occupied",
        guestName,
        guestPhone,
        checkInAt: new Date().toISOString(),
        housekeepingStatus: "occupied",
      });
      toast.success(`Checked in to Room ${room.roomNumber}`);
      load();
    } catch {
      toast.error("Check-in failed");
    }
  };

  const checkOut = async (room) => {
    try {
      await hotelApi.patch(`/pms/rooms/${room.id}`, {
        status: "dirty",
        guestName: "",
        guestPhone: "",
        checkInAt: null,
        housekeepingStatus: "cleaning_required",
      });
      toast.success(`Checked out Room ${room.roomNumber} — marked for housekeeping`);
      load();
    } catch {
      toast.error("Check-out failed");
    }
  };

  const markClean = async (room) => {
    try {
      await hotelApi.patch(`/pms/rooms/${room.id}`, { status: "available", housekeepingStatus: "clean" });
      toast.success(`Room ${room.roomNumber} is clean & available`);
      load();
    } catch {
      toast.error("Failed to update");
    }
  };

  const deleteRoom = async (id) => {
    if (!window.confirm("Delete this room?")) return;
    try {
      await hotelApi.delete(`/pms/rooms/${id}`);
      load();
    } catch {}
  };

  const resolveReq = async (id) => {
    try {
      await hotelApi.patch(`/service-requests/${id}/resolve`, {});
      toast.success("Request resolved");
      load();
    } catch {}
  };

  const openReqs = requests.filter((r) => r.status === "open");

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <BedDouble className="w-5 h-5 text-orange-600" /> Hotel PMS &amp; Guest Requests
          </h2>
          <p className="text-slate-500">Rooms, check-in/out, housekeeping &amp; live QR waiter/water/bill alerts • Live 10s sync</p>
        </div>
        <button onClick={load} className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-orange-50 font-bold inline-flex items-center gap-1 cursor-pointer">
          <RefreshCw className="w-3.5 h-3.5" /> Refresh
        </button>
      </div>

      {openReqs.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3 space-y-2">
          <p className="font-black text-amber-800 flex items-center gap-1.5"><BellRing className="w-4 h-4" /> Live QR Table Requests ({openReqs.length})</p>
          <div className="flex flex-wrap gap-2">
            {openReqs.map((req) => (
              <div key={req.id} className="bg-white border border-amber-200 rounded-xl px-3 py-2 flex items-center gap-2">
                <span className="font-bold capitalize text-slate-900">{req.table}: {req.type}</span>
                <button onClick={() => resolveReq(req.id)} className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                  <CheckCircle2 className="w-3 h-3" /> Done
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form onSubmit={addRoom} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5">
          <h3 className="font-black text-sm text-slate-900">Add Hotel Room</h3>
          <input required placeholder="Room Number (e.g. 101)" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={form.roomNumber} onChange={(e) => setForm({ ...form, roomNumber: e.target.value })} />
          <div className="grid grid-cols-2 gap-2">
            <select className="rounded-xl border border-slate-200 px-3 py-2" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="Standard">Standard</option>
              <option value="Deluxe">Deluxe</option>
              <option value="Super Deluxe">Super Deluxe</option>
              <option value="Suite">Suite</option>
            </select>
            <input placeholder="Floor" className="rounded-xl border border-slate-200 px-3 py-2" value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} />
          </div>
          <input type="number" placeholder="Rate per Night (₹)" className="w-full rounded-xl border border-slate-200 px-3 py-2" value={form.ratePerNight} onChange={(e) => setForm({ ...form, ratePerNight: Number(e.target.value) })} />
          <button type="submit" className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-4 h-4" /> Add Room
          </button>
        </form>

        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {rooms.length === 0 ? (
            <div className="col-span-2 bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-400">
              No rooms added yet.
            </div>
          ) : (
            rooms.map((r) => (
              <div key={r.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-black text-base text-slate-900">Room {r.roomNumber}</p>
                    <p className="text-slate-500">{r.category} • Floor {r.floor} • {inr(r.ratePerNight)}/night</p>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] capitalize ${
                    r.status === "available" ? "bg-emerald-100 text-emerald-700" : r.status === "occupied" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700"
                  }`}>{r.status}</span>
                </div>
                {r.guestName && <p className="text-slate-700 font-bold">Guest: {r.guestName} {r.guestPhone ? `(${r.guestPhone})` : ""}</p>}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {r.status === "available" && (
                    <button onClick={() => checkIn(r)} className="px-3 py-1.5 rounded-lg bg-orange-600 text-white font-bold cursor-pointer">Check-in</button>
                  )}
                  {r.status === "occupied" && (
                    <button onClick={() => checkOut(r)} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer">Check-out</button>
                  )}
                  {r.status === "dirty" && (
                    <button onClick={() => markClean(r)} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold inline-flex items-center gap-1 cursor-pointer">
                      <Sparkles className="w-3 h-3" /> Mark Clean
                    </button>
                  )}
                  <button onClick={() => deleteRoom(r.id)} className="ml-auto p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
