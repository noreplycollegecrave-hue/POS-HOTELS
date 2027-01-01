"use client";

import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { Printer, Usb, Bluetooth, Cable, Wifi, CheckCircle2, X, Zap, Unplug } from "lucide-react";
import {
  getPrinterStatus,
  subscribePrinterStatus,
  autoDetectPairedPrinter,
  connectUsbPrinter,
  connectBluetoothPrinter,
  connectSerialPrinter,
  disconnectPrinter,
  savePrinterPrefs,
  sendRawEscPos,
  buildTestPrintBytes,
} from "@/lib/thermalPrinter";

export default function ThermalPrinterBar() {
  const [status, setStatus] = useState(() => getPrinterStatus());
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    setStatus(getPrinterStatus());
    autoDetectPairedPrinter().then(setStatus).catch(() => {});
    return subscribePrinterStatus(setStatus);
  }, []);

  const handleConnect = async (mode) => {
    setBusy(mode);
    try {
      let next;
      if (mode === "usb") next = await connectUsbPrinter();
      else if (mode === "bluetooth") next = await connectBluetoothPrinter();
      else if (mode === "serial") next = await connectSerialPrinter();
      if (next) {
        setStatus(next);
        toast.success(`Printer connected: ${next.name}`);
      }
    } catch (err) {
      if (err?.name !== "NotFoundError") {
        toast.error(err?.message || "Could not connect printer");
      }
    } finally {
      setBusy("");
    }
  };

  const handleDisconnect = async () => {
    setBusy("disconnect");
    try {
      const next = await disconnectPrinter();
      setStatus(next);
      toast.success("Printer disconnected (using System Print)");
    } finally {
      setBusy("");
    }
  };

  const handleTestPrint = async () => {
    setBusy("test");
    try {
      if (status.connected) {
        await sendRawEscPos(buildTestPrintBytes(status.paperWidthMm));
        toast.success(`Test slip printed on ${status.name}!`);
      } else {
        window.print();
      }
    } catch (err) {
      toast.error(err?.message || "Test print failed");
    } finally {
      setBusy("");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-[11px] font-bold cursor-pointer transition whitespace-nowrap ${
          status.connected
            ? "bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100"
            : "bg-white border-slate-200 text-slate-700 hover:border-orange-300 hover:bg-orange-50/40"
        }`}
      >
        <span className={`w-2 h-2 rounded-full ${status.connected ? "bg-emerald-500 animate-pulse" : "bg-slate-300"}`} />
        <Printer className="w-3.5 h-3.5" />
        {status.connected
          ? `${status.name} (${status.type.toUpperCase()} • ${status.paperWidthMm}mm)`
          : `Printer: System (${status.paperWidthMm}mm)`}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl p-5 space-y-4 text-xs">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-black text-slate-900 flex items-center gap-1.5">
                  <Printer className="w-4 h-4 text-orange-600" /> Thermal Printer Setup
                </h3>
                <p className="text-slate-500 mt-0.5">USB, Bluetooth, Serial ya Wi-Fi/System printer connect karein.</p>
              </div>
              <button onClick={() => setOpen(false)} className="p-1 rounded-lg hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            {/* Live Status Card */}
            <div className={`p-3.5 rounded-2xl border flex items-center justify-between gap-2 ${status.connected ? "bg-emerald-50 border-emerald-200" : "bg-slate-50 border-slate-200"}`}>
              <div className="min-w-0">
                <p className={`font-black text-[11px] uppercase flex items-center gap-1 ${status.connected ? "text-emerald-700" : "text-slate-500"}`}>
                  {status.connected ? <><CheckCircle2 className="w-3.5 h-3.5" /> Connected (Direct ESC/POS)</> : "No Direct Printer Connected"}
                </p>
                <p className="font-bold text-slate-900 truncate mt-0.5">
                  {status.connected ? `${status.name} • ${status.type.toUpperCase()}` : "Using Browser / OS System Print Dialog"}
                </p>
              </div>
              {status.connected && (
                <button onClick={handleDisconnect} disabled={Boolean(busy)} className="px-2.5 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-600 font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer">
                  <Unplug className="w-3 h-3" /> Disconnect
                </button>
              )}
            </div>

            {/* Paper Size */}
            <div className="space-y-1.5">
              <p className="text-[10px] font-black uppercase text-slate-400">Paper Roll Width</p>
              <div className="grid grid-cols-2 gap-2">
                {[80, 58].map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => savePrinterPrefs({ paperWidthMm: w })}
                    className={`py-2 rounded-xl font-black border cursor-pointer ${
                      status.paperWidthMm === w ? "bg-orange-600 border-orange-600 text-white" : "bg-slate-50 border-slate-200 text-slate-700"
                    }`}
                  >
                    {w}mm Roll {w === 80 ? "(Standard)" : "(Compact)"}
                  </button>
                ))}
              </div>
            </div>

            {/* Connection Methods */}
            <div className="space-y-2">
              <p className="text-[10px] font-black uppercase text-slate-400">Connect Printer Directly</p>
              <div className="grid grid-cols-1 gap-2">
                <button
                  type="button"
                  disabled={!status.capabilities?.usb || Boolean(busy)}
                  onClick={() => handleConnect("usb")}
                  className="p-3 rounded-2xl border border-slate-200 hover:border-orange-300 hover:bg-orange-50/40 disabled:opacity-40 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-bold text-slate-800">
                    <Usb className="w-4 h-4 text-orange-600" /> USB Thermal Printer
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {busy === "usb" ? "Connecting..." : status.capabilities?.usb ? "Connect" : "Use Chrome/Edge"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!status.capabilities?.bluetooth || Boolean(busy)}
                  onClick={() => handleConnect("bluetooth")}
                  className="p-3 rounded-2xl border border-slate-200 hover:border-orange-300 hover:bg-orange-50/40 disabled:opacity-40 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-bold text-slate-800">
                    <Bluetooth className="w-4 h-4 text-blue-600" /> Bluetooth Thermal Printer
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {busy === "bluetooth" ? "Connecting..." : status.capabilities?.bluetooth ? "Connect" : "Use Chrome/Edge"}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!status.capabilities?.serial || Boolean(busy)}
                  onClick={() => handleConnect("serial")}
                  className="p-3 rounded-2xl border border-slate-200 hover:border-orange-300 hover:bg-orange-50/40 disabled:opacity-40 flex items-center justify-between cursor-pointer"
                >
                  <span className="flex items-center gap-2 font-bold text-slate-800">
                    <Cable className="w-4 h-4 text-slate-700" /> Serial / COM Printer
                  </span>
                  <span className="text-[10px] font-bold text-slate-400">
                    {busy === "serial" ? "Connecting..." : status.capabilities?.serial ? "Connect" : "Desktop Chrome"}
                  </span>
                </button>
              </div>
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2 text-[10.5px]">
                <Wifi className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
                <span>
                  <b>Wi-Fi / LAN / AirPrint / iPhone / Safari:</b> Printer ko device settings mein pair karein — humara <b>Print Bill / KOT</b> button automatically aapke system printer dialog se <b>{status.paperWidthMm}mm</b> format mein print karega.
                </span>
              </div>
            </div>

            {status.connected && (
              <button
                type="button"
                onClick={handleTestPrint}
                disabled={Boolean(busy)}
                className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-orange-400" /> {busy === "test" ? "Printing..." : "Print Test Slip"}
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
