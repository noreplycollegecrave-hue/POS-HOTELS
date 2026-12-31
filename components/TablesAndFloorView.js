"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import toast from "react-hot-toast";
import {
  Grid2x2,
  Plus,
  QrCode,
  ArrowRightLeft,
  Merge,
  Split,
  UserCheck,
  Clock,
  CalendarClock,
  Users,
  Trash2,
  X,
  Printer,
  Download,
} from "lucide-react";
import { hotelApi } from "@/lib/hotelApi";

const STATUS_STYLE = {
  available: { label: "Available", cls: "bg-emerald-50 border-emerald-300 text-emerald-800", dot: "bg-emerald-500" },
  occupied: { label: "Occupied", cls: "bg-rose-50 border-rose-300 text-rose-800", dot: "bg-rose-500" },
  reserved: { label: "Reserved", cls: "bg-amber-50 border-amber-300 text-amber-800", dot: "bg-amber-400" },
  food_served: { label: "Served", cls: "bg-blue-50 border-blue-300 text-blue-800", dot: "bg-blue-500" },
  bill_requested: { label: "Bill Req", cls: "bg-purple-50 border-purple-300 text-purple-800", dot: "bg-purple-500" },
  cleaning: { label: "Cleaning", cls: "bg-orange-50 border-orange-300 text-orange-800", dot: "bg-orange-500" },
  out_of_service: { label: "Out", cls: "bg-slate-100 border-slate-300 text-slate-600", dot: "bg-slate-400" },
};

const WAITLIST_KEY = "hotel_pos_waiting_list";
const FLOORS_KEY = "hotel_pos_floors";
const LAYOUT_KEY = "hotel_pos_table_positions";

export default function TablesAndFloorView() {
  const [tables, setTables] = useState([]);
  const [floors, setFloors] = useState(["Ground Floor", "First Floor", "Rooftop"]);
  const [activeFloor, setActiveFloor] = useState("All");
  const [newFloor, setNewFloor] = useState("");
  const [positions, setPositions] = useState({});
  const [draggingId, setDraggingId] = useState(null);

  const [form, setForm] = useState({ label: "", floor: "Ground Floor", section: "AC", capacity: 4 });
  const [waitlist, setWaitlist] = useState([]);
  const [wlForm, setWlForm] = useState({ name: "", phone: "", guests: 2 });

  // Modals
  const [qrTable, setQrTable] = useState(null);
  const [reserveTable, setReserveTable] = useState(null);
  const [transferTable, setTransferTable] = useState(null);
  const [targetTableId, setTargetTableId] = useState("");

  useEffect(() => {
    try {
      const f = JSON.parse(localStorage.getItem(FLOORS_KEY) || "null");
      if (Array.isArray(f) && f.length) setFloors(f);
      setWaitlist(JSON.parse(localStorage.getItem(WAITLIST_KEY) || "[]"));
      setPositions(JSON.parse(localStorage.getItem(LAYOUT_KEY) || "{}"));
    } catch {}
  }, []);

  const loadTables = useCallback(async () => {
    try {
      const res = await hotelApi.get("/tables");
      setTables(res.data?.data?.tables || []);
    } catch {
      toast.error("Failed to load tables");
    }
  }, []);

  useEffect(() => {
    loadTables();
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "visible" && navigator.onLine) {
        loadTables();
      }
    }, 10000);
    return () => clearInterval(timer);
  }, [loadTables]);

  const saveWaitlist = (next) => {
    setWaitlist(next);
    try { localStorage.setItem(WAITLIST_KEY, JSON.stringify(next)); } catch {}
  };

  const addFloor = () => {
    const clean = newFloor.trim();
    if (!clean || floors.includes(clean)) return;
    const next = [...floors, clean];
    setFloors(next);
    setNewFloor("");
    try { localStorage.setItem(FLOORS_KEY, JSON.stringify(next)); } catch {}
    toast.success(`Floor "${clean}" added`);
  };

  const createTable = async (e) => {
    e.preventDefault();
    if (!form.label.trim()) return;
    try {
      await hotelApi.post("/tables", {
        label: form.label.trim(),
        section: `${form.floor} • ${form.section}`,
        capacity: Number(form.capacity || 4),
      });
      setForm({ ...form, label: "" });
      toast.success("Table created!");
      loadTables();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to create table");
    }
  };

  const updateTable = async (id, updates) => {
    try {
      await hotelApi.patch(`/tables/${id}`, updates);
      loadTables();
    } catch {
      toast.error("Failed to update table");
    }
  };

  const deleteTable = async (id) => {
    if (!window.confirm("Delete this table?")) return;
    try {
      await hotelApi.delete(`/tables/${id}`);
      toast.success("Table deleted");
      loadTables();
    } catch {
      toast.error("Failed to delete table");
    }
  };

  const assignWaiter = (t) => {
    const waiterName = window.prompt(`Assign waiter for ${t.label}:`, t.waiterName || "");
    if (waiterName === null) return;
    updateTable(t.id, { waiterName: waiterName.trim() });
    toast.success("Waiter assigned");
  };

  const handleDropOnCanvas = (e) => {
    e.preventDefault();
    if (!draggingId) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(8, Math.min(rect.width - 170, Math.round(e.clientX - rect.left - 75)));
    const y = Math.max(8, Math.min(rect.height - 110, Math.round(e.clientY - rect.top - 45)));
    const next = { ...positions, [draggingId]: { x, y } };
    setPositions(next);
    setDraggingId(null);
    try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(next)); } catch {}
  };

  const handleTransfer = async () => {
    if (!transferTable || !targetTableId || transferTable.id === targetTableId) return;
    await updateTable(targetTableId, {
      status: transferTable.status === "available" ? "occupied" : transferTable.status,
      waiterName: transferTable.waiterName || "",
    });
    await updateTable(transferTable.id, { status: "available", waiterName: "" });
    toast.success("Table transferred!");
    setTransferTable(null);
    setTargetTableId("");
  };

  const handleMerge = async () => {
    if (!transferTable || !targetTableId || transferTable.id === targetTableId) return;
    const target = tables.find((x) => x.id === targetTableId);
    if (!target) return;
    await updateTable(targetTableId, {
      capacity: Number(target.capacity || 4) + Number(transferTable.capacity || 4),
      mergedWith: `${target.label} + ${transferTable.label}`,
    });
    await updateTable(transferTable.id, { status: "out_of_service", mergedInto: target.label });
    toast.success(`Merged ${transferTable.label} into ${target.label}`);
    setTransferTable(null);
    setTargetTableId("");
  };

  const handleSplit = async (t) => {
    await updateTable(t.id, { status: "available", mergedWith: "", mergedInto: "" });
    toast.success(`${t.label} split / freed`);
  };

  const handleReserveSubmit = async (e) => {
    e.preventDefault();
    if (!reserveTable) return;
    await updateTable(reserveTable.id, {
      status: "reserved",
      reservationNote: `${reserveTable.guestName} (${reserveTable.partySize}p) @ ${reserveTable.time}`,
    });
    toast.success("Table reserved!");
    setReserveTable(null);
  };

  const addWaitlist = (e) => {
    e.preventDefault();
    if (!wlForm.name.trim()) return;
    saveWaitlist([{ id: `wl_${Date.now()}`, ...wlForm, createdAt: new Date().toISOString() }, ...waitlist]);
    setWlForm({ name: "", phone: "", guests: 2 });
    toast.success("Added to waiting list");
  };

  const visibleTables = useMemo(() => {
    if (activeFloor === "All") return tables;
    return tables.filter((t) => String(t.section || "").startsWith(activeFloor));
  }, [tables, activeFloor]);

  const occupiedCount = tables.filter((t) => ["occupied", "food_served", "bill_requested"].includes(t.status)).length;
  const qrUrl = (t) => {
    const payload = encodeURIComponent(`https://pos.collegecrave.in/?table=${t.id}&label=${encodeURIComponent(t.label)}`);
    return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${payload}`;
  };

  return (
    <div className="space-y-5 text-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900 flex items-center gap-2">
            <Grid2x2 className="w-5 h-5 text-orange-600" /> Table &amp; Floor Management
          </h2>
          <p className="text-slate-500">
            Occupancy: <b>{occupiedCount} / {tables.length}</b> • Drag tables on the floor layout to rearrange.
          </p>
        </div>
      </div>

      {/* Add Floor + Add Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 flex gap-2">
          <input value={newFloor} onChange={(e) => setNewFloor(e.target.value)} placeholder="New Floor (e.g. Terrace)" className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <button onClick={addFloor} className="px-3.5 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">+ Floor</button>
        </div>

        <form onSubmit={createTable} className="lg:col-span-2 p-4 rounded-2xl bg-white border border-slate-200 grid grid-cols-2 sm:grid-cols-5 gap-2">
          <input required value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} placeholder="Table (e.g. T1)" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <select value={form.floor} onChange={(e) => setForm({ ...form, floor: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
            {floors.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select value={form.section} onChange={(e) => setForm({ ...form, section: e.target.value })} className="px-2 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
            <option value="AC">AC</option>
            <option value="Non-AC">Non-AC</option>
            <option value="Outdoor">Outdoor</option>
          </select>
          <input type="number" min="1" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} placeholder="Seats" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <button type="submit" className="px-3 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> Add
          </button>
        </form>
      </div>

      {/* Floor Filter Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {["All", ...floors].map((f) => (
          <button
            key={f}
            onClick={() => setActiveFloor(f)}
            className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap cursor-pointer ${
              activeFloor === f ? "bg-orange-600 text-white" : "bg-white border border-slate-200 text-slate-600"
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      {/* Visual Drag-and-Drop Floor Layout */}
      <div
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropOnCanvas}
        className="relative min-h-[280px] p-4 rounded-3xl bg-white border-2 border-dashed border-orange-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
      >
        {visibleTables.length === 0 ? (
          <p className="col-span-full py-12 text-center text-slate-400">Add tables above to build your visual floor layout.</p>
        ) : (
          visibleTables.map((t) => {
            const st = STATUS_STYLE[t.status] || STATUS_STYLE.available;
            return (
              <div
                key={t.id}
                draggable
                onDragStart={() => setDraggingId(t.id)}
                className={`p-3.5 rounded-2xl border-2 space-y-2 cursor-move ${st.cls}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-black text-sm text-slate-900">{t.label}</p>
                    <p className="text-[10px] opacity-80">{t.section || "Main"} • {t.capacity || 4} seats</p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/80 text-[9px] font-black uppercase">
                    <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} /> {st.label}
                  </span>
                </div>

                {t.waiterName && <p className="text-[10px] font-bold">Waiter: {t.waiterName}</p>}
                {t.reservationNote && <p className="text-[10px] font-semibold truncate">{t.reservationNote}</p>}
                {t.mergedWith && <p className="text-[10px] font-bold text-purple-700">Merged: {t.mergedWith}</p>}

                <select
                  value={t.status || "available"}
                  onChange={(e) => updateTable(t.id, { status: e.target.value })}
                  className="w-full px-2 py-1 rounded-lg bg-white/90 border border-slate-200 text-[10px] font-bold cursor-pointer"
                >
                  {Object.entries(STATUS_STYLE).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>

                <div className="flex flex-wrap gap-1 pt-1">
                  <button onClick={() => setQrTable(t)} className="px-2 py-1 rounded-lg bg-white text-slate-700 font-bold inline-flex items-center gap-0.5 cursor-pointer text-[10px]" title="Table QR">
                    <QrCode className="w-3 h-3" /> QR
                  </button>
                  <button onClick={() => assignWaiter(t)} className="px-2 py-1 rounded-lg bg-white text-slate-700 font-bold cursor-pointer text-[10px]" title="Assign Waiter">
                    <UserCheck className="w-3 h-3" />
                  </button>
                  <button onClick={() => setReserveTable({ id: t.id, label: t.label, guestName: "", partySize: t.capacity || 4, time: "19:30" })} className="px-2 py-1 rounded-lg bg-white text-slate-700 font-bold cursor-pointer text-[10px]" title="Reserve">
                    <CalendarClock className="w-3 h-3" />
                  </button>
                  <button onClick={() => { setTransferTable(t); setTargetTableId(""); }} className="px-2 py-1 rounded-lg bg-white text-slate-700 font-bold cursor-pointer text-[10px]" title="Transfer / Merge">
                    <ArrowRightLeft className="w-3 h-3" />
                  </button>
                  {(t.mergedWith || t.mergedInto) && (
                    <button onClick={() => handleSplit(t)} className="px-2 py-1 rounded-lg bg-white text-purple-700 font-bold cursor-pointer text-[10px]" title="Split Table">
                      <Split className="w-3 h-3" />
                    </button>
                  )}
                  <button onClick={() => deleteTable(t.id)} className="px-2 py-1 rounded-lg bg-white text-rose-600 cursor-pointer text-[10px] ml-auto" title="Delete">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Waiting List */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 space-y-3">
        <h3 className="text-xs font-black uppercase text-slate-500 flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-orange-600" /> Waiting List ({waitlist.length})
        </h3>
        <form onSubmit={addWaitlist} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
          <input required value={wlForm.name} onChange={(e) => setWlForm({ ...wlForm, name: e.target.value })} placeholder="Guest name" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <input value={wlForm.phone} onChange={(e) => setWlForm({ ...wlForm, phone: e.target.value })} placeholder="Phone" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-mono" />
          <input type="number" min="1" value={wlForm.guests} onChange={(e) => setWlForm({ ...wlForm, guests: e.target.value })} placeholder="Guests" className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-bold cursor-pointer">+ Add to Queue</button>
        </form>
        <div className="divide-y divide-slate-100">
          {waitlist.length === 0 ? (
            <p className="py-3 text-slate-400">No guests waiting.</p>
          ) : (
            waitlist.map((w) => (
              <div key={w.id} className="py-2 flex items-center justify-between gap-2">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-orange-500" /> {w.name} ({w.guests} guests){w.phone ? ` • ${w.phone}` : ""}
                </span>
                <button onClick={() => saveWaitlist(waitlist.filter((x) => x.id !== w.id))} className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 font-bold cursor-pointer">
                  Seat / Done
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Table QR Modal */}
      {qrTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xs p-5 text-center space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900">QR — {qrTable.label}</h4>
              <button onClick={() => setQrTable(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <img src={qrUrl(qrTable)} alt={`QR ${qrTable.label}`} className="w-48 h-48 mx-auto rounded-2xl border border-slate-200 p-2" />
            <p className="text-[10px] text-slate-500">Scan to order directly from {qrTable.label}</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => window.print()} className="py-2 rounded-xl bg-orange-600 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Printer className="w-3.5 h-3.5" /> Print
              </button>
              <a href={qrUrl(qrTable)} download={`table-${qrTable.label}-qr.png`} target="_blank" rel="noreferrer" className="py-2 rounded-xl bg-slate-100 text-slate-700 font-bold inline-flex items-center justify-center gap-1">
                <Download className="w-3.5 h-3.5" /> Save
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Reserve Modal */}
      {reserveTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <form onSubmit={handleReserveSubmit} className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900">Reserve {reserveTable.label}</h4>
              <button type="button" onClick={() => setReserveTable(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <input required value={reserveTable.guestName} onChange={(e) => setReserveTable({ ...reserveTable, guestName: e.target.value })} placeholder="Guest name" className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min="1" value={reserveTable.partySize} onChange={(e) => setReserveTable({ ...reserveTable, partySize: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
              <input type="time" value={reserveTable.time} onChange={(e) => setReserveTable({ ...reserveTable, time: e.target.value })} className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl" />
            </div>
            <button type="submit" className="w-full py-2.5 rounded-xl bg-orange-600 text-white font-bold cursor-pointer">Confirm Reservation</button>
          </form>
        </div>
      )}

      {/* Transfer / Merge Modal */}
      {transferTable && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-xs p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-black text-slate-900">Transfer / Merge {transferTable.label}</h4>
              <button onClick={() => setTransferTable(null)} className="p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"><X className="w-4 h-4 text-slate-500" /></button>
            </div>
            <select value={targetTableId} onChange={(e) => setTargetTableId(e.target.value)} className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-bold">
              <option value="">Select target table...</option>
              {tables.filter((x) => x.id !== transferTable.id).map((x) => (
                <option key={x.id} value={x.id}>{x.label} ({x.capacity} seats)</option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <button disabled={!targetTableId} onClick={handleTransfer} className="py-2 rounded-xl bg-orange-600 disabled:opacity-40 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <ArrowRightLeft className="w-3.5 h-3.5" /> Transfer
              </button>
              <button disabled={!targetTableId} onClick={handleMerge} className="py-2 rounded-xl bg-purple-600 disabled:opacity-40 text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer">
                <Merge className="w-3.5 h-3.5" /> Merge
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
