"use client";

/**
 * Universal Thermal Printer Engine for College Crave POS.
 * Supports:
 * - WebUSB (direct ESC/POS USB printers on Chrome/Edge Desktop & Android)
 * - Web Bluetooth (direct ESC/POS BLE printers on Chrome/Edge Android & Desktop)
 * - Web Serial (COM / USB-Serial printers on Chrome/Edge Desktop)
 * - System / Wi-Fi / LAN / AirPrint fallback (every browser & OS, 58mm/80mm)
 */

const PREF_KEY = "cc_pos_thermal_printer_pref";

// Common BLE thermal printer service UUIDs
const BT_SERVICE_UUIDS = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000fee7-0000-1000-8000-00805f9b34fb",
];

// Active in-memory hardware handle
let activeHandle = {
  type: "none", // "usb" | "bluetooth" | "serial" | "none"
  name: "",
  device: null,
  endpointOut: null,
  interfaceNumber: null,
  btCharacteristic: null,
  serialPort: null,
  connected: false,
};

const listeners = new Set();
function emitChange() {
  const snap = getPrinterStatus();
  listeners.forEach((fn) => {
    try {
      fn(snap);
    } catch {}
  });
}

export function subscribePrinterStatus(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function getPrinterPrefs() {
  if (typeof window === "undefined") return { paperWidthMm: 80, preferredName: "", preferredType: "system" };
  try {
    const raw = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
    return {
      paperWidthMm: Number(raw.paperWidthMm) === 58 ? 58 : 80,
      preferredName: String(raw.preferredName || ""),
      preferredType: raw.preferredType || "system",
    };
  } catch {
    return { paperWidthMm: 80, preferredName: "", preferredType: "system" };
  }
}

export function savePrinterPrefs(partial) {
  if (typeof window === "undefined") return;
  const next = { ...getPrinterPrefs(), ...partial };
  localStorage.setItem(PREF_KEY, JSON.stringify(next));
  emitChange();
  return next;
}

export function getBrowserCapabilities() {
  if (typeof window === "undefined") {
    return { usb: false, bluetooth: false, serial: false, system: true };
  }
  return {
    usb: Boolean(navigator?.usb),
    bluetooth: Boolean(navigator?.bluetooth),
    serial: Boolean(navigator?.serial),
    system: true,
  };
}

export function getPrinterStatus() {
  const prefs = getPrinterPrefs();
  return {
    connected: Boolean(activeHandle.connected && activeHandle.type !== "none"),
    type: activeHandle.connected ? activeHandle.type : "system",
    name: activeHandle.connected ? activeHandle.name : "",
    paperWidthMm: prefs.paperWidthMm,
    preferredName: prefs.preferredName,
    preferredType: prefs.preferredType,
    capabilities: getBrowserCapabilities(),
  };
}

// ─── Auto-detect already authorized USB / Serial printers ───────────────────
export async function autoDetectPairedPrinter() {
  if (typeof window === "undefined") return getPrinterStatus();
  if (activeHandle.connected) return getPrinterStatus();

  const prefs = getPrinterPrefs();

  // 1. Check previously authorized USB devices
  if (navigator?.usb) {
    try {
      const devices = await navigator.usb.getDevices();
      if (devices.length > 0) {
        const match =
          devices.find((d) => prefs.preferredName && d.productName === prefs.preferredName) ||
          devices[0];
        await openUsbDevice(match);
        return getPrinterStatus();
      }
    } catch {}
  }

  // 2. Check previously authorized Serial ports
  if (navigator?.serial) {
    try {
      const ports = await navigator.serial.getPorts();
      if (ports.length > 0) {
        await openSerialPort(ports[0], prefs.preferredName || "Serial Thermal Printer");
        return getPrinterStatus();
      }
    } catch {}
  }

  return getPrinterStatus();
}

async function openUsbDevice(device) {
  await device.open();
  if (device.configuration === null && device.configurations?.length > 0) {
    await device.selectConfiguration(device.configurations[0].configurationValue);
  }
  let foundInterface = null;
  let foundOut = null;
  for (const iface of device.configuration?.interfaces || []) {
    for (const alt of iface.alternates || []) {
      const outEp = (alt.endpoints || []).find((e) => e.direction === "out");
      if (outEp) {
        foundInterface = iface.interfaceNumber;
        foundOut = outEp.endpointNumber;
        break;
      }
    }
    if (foundOut !== null) break;
  }
  if (foundInterface === null || foundOut === null) {
    throw new Error("Printer USB OUT endpoint not found.");
  }
  await device.claimInterface(foundInterface);

  const name = device.productName || device.manufacturerName || "USB Thermal Printer";
  activeHandle = {
    type: "usb",
    name,
    device,
    endpointOut: foundOut,
    interfaceNumber: foundInterface,
    btCharacteristic: null,
    serialPort: null,
    connected: true,
  };
  savePrinterPrefs({ preferredName: name, preferredType: "usb" });
  emitChange();
  return getPrinterStatus();
}

export async function connectUsbPrinter() {
  if (!navigator?.usb) {
    throw new Error("WebUSB is not supported on this browser. Please use Chrome/Edge or System Print.");
  }
  const device = await navigator.usb.requestDevice({ filters: [] });
  return openUsbDevice(device);
}

export async function connectBluetoothPrinter() {
  if (!navigator?.bluetooth) {
    throw new Error("Web Bluetooth is not supported on this browser. Please use Android/Desktop Chrome or System Print.");
  }
  const device = await navigator.bluetooth.requestDevice({
    acceptAllDevices: true,
    optionalServices: BT_SERVICE_UUIDS,
  });
  const server = await device.gatt.connect();
  let writableChar = null;

  for (const uuid of BT_SERVICE_UUIDS) {
    try {
      const svc = await server.getPrimaryService(uuid);
      const chars = await svc.getCharacteristics();
      const found = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
      if (found) {
        writableChar = found;
        break;
      }
    } catch {}
  }

  if (!writableChar) {
    // Generic fallback: enumerate all available primary services
    try {
      const svcs = await server.getPrimaryServices();
      for (const svc of svcs) {
        const chars = await svc.getCharacteristics();
        const found = chars.find((c) => c.properties.write || c.properties.writeWithoutResponse);
        if (found) {
          writableChar = found;
          break;
        }
      }
    } catch {}
  }

  if (!writableChar) {
    throw new Error("Could not find a writable print characteristic on this Bluetooth device.");
  }

  device.addEventListener("gattserverdisconnected", () => {
    if (activeHandle.type === "bluetooth" && activeHandle.device?.id === device.id) {
      activeHandle.connected = false;
      activeHandle.btCharacteristic = null;
      emitChange();
    }
  });

  const name = device.name || "Bluetooth Thermal Printer";
  activeHandle = {
    type: "bluetooth",
    name,
    device,
    endpointOut: null,
    interfaceNumber: null,
    btCharacteristic: writableChar,
    serialPort: null,
    connected: true,
  };
  savePrinterPrefs({ preferredName: name, preferredType: "bluetooth" });
  emitChange();
  return getPrinterStatus();
}

async function openSerialPort(port, label = "Serial Thermal Printer") {
  try {
    await port.open({ baudRate: 9600 });
  } catch (e) {
    // Already open is fine
    if (!String(e?.message || "").toLowerCase().includes("already open")) throw e;
  }
  activeHandle = {
    type: "serial",
    name: label,
    device: port,
    endpointOut: null,
    interfaceNumber: null,
    btCharacteristic: null,
    serialPort: port,
    connected: true,
  };
  savePrinterPrefs({ preferredName: label, preferredType: "serial" });
  emitChange();
  return getPrinterStatus();
}

export async function connectSerialPrinter() {
  if (!navigator?.serial) {
    throw new Error("Web Serial is not supported on this browser. Please use Desktop Chrome/Edge or System Print.");
  }
  const port = await navigator.serial.requestPort();
  const info = port.getInfo?.() || {};
  const label = info.usbProductId ? `Serial Printer (${info.usbProductId})` : "Serial Thermal Printer";
  return openSerialPort(port, label);
}

export async function disconnectPrinter() {
  try {
    if (activeHandle.type === "usb" && activeHandle.device?.opened) {
      await activeHandle.device.close();
    } else if (activeHandle.type === "bluetooth" && activeHandle.device?.gatt?.connected) {
      activeHandle.device.gatt.disconnect();
    } else if (activeHandle.type === "serial" && activeHandle.serialPort) {
      await activeHandle.serialPort.close();
    }
  } catch {}
  activeHandle = {
    type: "none",
    name: "",
    device: null,
    endpointOut: null,
    interfaceNumber: null,
    btCharacteristic: null,
    serialPort: null,
    connected: false,
  };
  emitChange();
  return getPrinterStatus();
}

// ─── ESC/POS Byte Writer ─────────────────────────────────────────────────────
export async function sendRawEscPos(bytes) {
  if (!activeHandle.connected) throw new Error("No direct thermal printer connected.");
  const data = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);

  if (activeHandle.type === "usb") {
    await activeHandle.device.transferOut(activeHandle.endpointOut, data);
    return true;
  }
  if (activeHandle.type === "bluetooth") {
    const chunkSize = 180; // Safe BLE MTU chunk
    const ch = activeHandle.btCharacteristic;
    for (let i = 0; i < data.length; i += chunkSize) {
      const slice = data.slice(i, i + chunkSize);
      if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) {
        await ch.writeValueWithoutResponse(slice);
      } else {
        await ch.writeValue(slice);
      }
      await new Promise((r) => setTimeout(r, 20));
    }
    return true;
  }
  if (activeHandle.type === "serial") {
    const writer = activeHandle.serialPort.writable.getWriter();
    try {
      await writer.write(data);
    } finally {
      writer.releaseLock();
    }
    return true;
  }
  throw new Error("Unsupported printer handle.");
}

// ─── ESC/POS Formatting Helpers ──────────────────────────────────────────────
function encodeText(str) {
  // Replace rupee symbol (non-ASCII) with "Rs." for universal ESC/POS thermal compatibility
  const safe = String(str ?? "").replace(/₹/g, "Rs.").replace(/[^\x20-\x7E\n]/g, "");
  const arr = [];
  for (let i = 0; i < safe.length; i++) arr.push(safe.charCodeAt(i));
  return arr;
}

function line(ch, width) {
  return `${ch.repeat(width)}\n`;
}

function rowText(left, right, width) {
  const l = String(left ?? "");
  const r = String(right ?? "");
  const space = Math.max(1, width - l.length - r.length);
  return `${l.slice(0, width - r.length - 1)}${" ".repeat(space)}${r}\n`;
}

function escPosWrap(buildFn) {
  const buf = [0x1b, 0x40]; // ESC @ Initialize
  buildFn(buf);
  buf.push(0x0a, 0x0a, 0x0a); // Feed 3 lines
  buf.push(0x1d, 0x56, 0x42, 0x00); // GS V B 0 Partial cut
  return new Uint8Array(buf);
}

const ALIGN_LEFT = [0x1b, 0x61, 0x00];
const ALIGN_CENTER = [0x1b, 0x61, 0x01];
const BOLD_ON = [0x1b, 0x45, 0x01];
const BOLD_OFF = [0x1b, 0x45, 0x00];
const SIZE_DOUBLE = [0x1d, 0x21, 0x11];
const SIZE_NORMAL = [0x1d, 0x21, 0x00];

export function buildTestPrintBytes(paperWidthMm = 80) {
  const cols = paperWidthMm === 58 ? 32 : 42;
  return escPosWrap((b) => {
    b.push(...ALIGN_CENTER, ...BOLD_ON, ...SIZE_DOUBLE);
    b.push(...encodeText("COLLEGE CRAVE\n"));
    b.push(...SIZE_NORMAL);
    b.push(...encodeText("THERMAL PRINTER TEST\n"));
    b.push(...BOLD_OFF);
    b.push(...encodeText(line("-", cols)));
    b.push(...ALIGN_LEFT);
    b.push(...encodeText(`Printer : ${activeHandle.name || "Thermal"}\n`));
    b.push(...encodeText(`Mode    : ${activeHandle.type.toUpperCase()}\n`));
    b.push(...encodeText(`Width   : ${paperWidthMm}mm (${cols} cols)\n`));
    b.push(...encodeText(`Time    : ${new Date().toLocaleString("en-IN")}\n`));
    b.push(...encodeText(line("-", cols)));
    b.push(...ALIGN_CENTER, ...BOLD_ON);
    b.push(...encodeText("PRINTER CONNECTED OK!\n"));
    b.push(...BOLD_OFF);
  });
}

export function buildEscPosKotBytes(order, options = {}) {
  const widthMm = Number(options.paperWidthMm || getPrinterPrefs().paperWidthMm) === 58 ? 58 : 80;
  const cols = widthMm === 58 ? 32 : 42;
  const prefix = String(options.kotPrefix || "KOT").trim();
  const token =
    order.tokenNumber ||
    String(order.orderNumber || order.id || "").replace(/\D/g, "").slice(-3) ||
    "1";
  const sourceLabel =
    order.orderType === "room_service"
      ? "ROOM QR"
      : order.orderType === "qr"
      ? "TABLE QR"
      : String(order.orderType || "DINE-IN").toUpperCase().replace(/_/g, " ");
  const target = String(order.roomOrTable || sourceLabel).toUpperCase();

  return escPosWrap((b) => {
    b.push(...ALIGN_CENTER, ...BOLD_ON, ...SIZE_DOUBLE);
    b.push(...encodeText("** KOT **\n"));
    b.push(...SIZE_NORMAL);
    if (options.hotelName) b.push(...encodeText(`${options.hotelName}\n`));
    b.push(...encodeText(line("=", cols)));
    b.push(...SIZE_DOUBLE);
    b.push(...encodeText(`${target}\n`));
    b.push(...SIZE_NORMAL, ...BOLD_OFF);
    b.push(...encodeText(line("-", cols)));
    b.push(...ALIGN_LEFT);
    b.push(...encodeText(rowText(`${prefix}-${token}`, sourceLabel, cols)));
    b.push(...encodeText(rowText(`Order: #${order.orderNumber || "-"}`, new Date(order.createdAt || Date.now()).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }), cols)));
    if (order.guestName) b.push(...encodeText(`Guest: ${order.guestName}\n`));
    b.push(...encodeText(line("-", cols)));
    b.push(...BOLD_ON);
    b.push(...encodeText(rowText("ITEM", "QTY", cols)));
    b.push(...BOLD_OFF);
    for (const i of order.items || []) {
      b.push(...BOLD_ON);
      b.push(...encodeText(rowText(i.name || "Item", `x${Number(i.quantity || 1)}`, cols)));
      b.push(...BOLD_OFF);
      if (i.variantName || i.variant) {
        b.push(...encodeText(`  Var: ${i.variantName || i.variant}\n`));
      }
      if (i.note) b.push(...encodeText(`  Note: ${i.note}\n`));
    }
    if (order.note) {
      b.push(...encodeText(line("-", cols)));
      b.push(...BOLD_ON);
      b.push(...encodeText(`INSTRUCTION: ${order.note}\n`));
      b.push(...BOLD_OFF);
    }
    b.push(...encodeText(line("-", cols)));
    b.push(...ALIGN_CENTER);
    b.push(...encodeText("Kitchen Copy\n"));
  });
}

export function buildEscPosBillBytes(ord, hotel = {}, totalAmt = 0) {
  const widthMm = getPrinterPrefs().paperWidthMm;
  const cols = widthMm === 58 ? 32 : 42;
  const isPaid = String(ord.paymentStatus || "").toLowerCase() === "paid";
  const subAmt = Number(ord.subtotal || totalAmt || 0);
  const discAmt = Number(ord.discountAmount || 0);
  const cgstAmt = Number(ord.cgstAmount || 0);
  const sgstAmt = Number(ord.sgstAmount || 0);
  const cgstPct = Number(ord.cgstPercent ?? 0);
  const sgstPct = Number(ord.sgstPercent ?? 0);

  return escPosWrap((b) => {
    b.push(...ALIGN_CENTER, ...BOLD_ON);
    b.push(...encodeText(`${(hotel?.name || "College Crave POS").toUpperCase()}\n`));
    b.push(...BOLD_OFF);
    if (hotel?.address) b.push(...encodeText(`${hotel.address}${hotel?.city ? `, ${hotel.city}` : ""}\n`));
    if (hotel?.phone) b.push(...encodeText(`Ph: +${hotel.phone}\n`));
    if (hotel?.gstNumber) b.push(...encodeText(`GSTIN: ${hotel.gstNumber}\n`));
    if (hotel?.fssaiNumber) b.push(...encodeText(`FSSAI: ${hotel.fssaiNumber}\n`));
    b.push(...BOLD_ON);
    b.push(...encodeText(isPaid ? "[TAX INVOICE - PAID]\n" : "[PROFORMA BILL]\n"));
    b.push(...BOLD_OFF);
    b.push(...encodeText(line("-", cols)));
    b.push(...ALIGN_LEFT);
    const cleanLoc = String(ord.roomOrTable || "")
      .trim()
      .replace(/^(table\s+)+/i, "Table ")
      .replace(/^(room\s+)+/i, "Room ");
    const locDisplay =
      !cleanLoc || /^(table|room)$/i.test(cleanLoc)
        ? ""
        : !/^(table|room)\b/i.test(cleanLoc)
        ? ord.orderType === "room_service"
          ? `Room ${cleanLoc}`
          : `Table ${cleanLoc}`
        : cleanLoc;
    b.push(...encodeText(rowText(`Bill: #${ord.orderNumber || "-"}`, locDisplay, cols)));
    b.push(...encodeText(`Guest: ${ord.guestName || "Guest"}\n`));
    b.push(...encodeText(`Date: ${new Date(ord.createdAt || Date.now()).toLocaleString("en-IN")}\n`));
    b.push(...encodeText(line("-", cols)));
    for (const i of ord.items || []) {
      const qty = Number(i.quantity || 1);
      const lineT = Number(i.lineTotal ?? Number(i.price || 0) * qty);
      b.push(...encodeText(rowText(`${qty}x ${i.name}`, lineT.toFixed(2), cols)));
    }
    b.push(...encodeText(line("-", cols)));
    b.push(...encodeText(rowText("Subtotal", `Rs.${subAmt.toFixed(2)}`, cols)));
    if (discAmt > 0) b.push(...encodeText(rowText("Discount", `-Rs.${discAmt.toFixed(2)}`, cols)));
    if (cgstAmt > 0) b.push(...encodeText(rowText(`CGST (${cgstPct}%)`, `Rs.${cgstAmt.toFixed(2)}`, cols)));
    if (sgstAmt > 0) b.push(...encodeText(rowText(`SGST (${sgstPct}%)`, `Rs.${sgstAmt.toFixed(2)}`, cols)));
    b.push(...encodeText(line("=", cols)));
    b.push(...BOLD_ON, ...SIZE_DOUBLE);
    b.push(...encodeText(rowText("TOTAL", `Rs.${Number(totalAmt).toFixed(2)}`, Math.floor(cols / 2))));
    b.push(...SIZE_NORMAL, ...BOLD_OFF);
    b.push(...encodeText(line("-", cols)));
    b.push(...ALIGN_CENTER);
    b.push(...encodeText("Thank you for dining with us!\n"));
    b.push(...encodeText("Powered by College Crave Pvt Ltd\n"));
  });
}

// Listen for physical USB unplug events
if (typeof window !== "undefined" && navigator?.usb) {
  navigator.usb.addEventListener("disconnect", (ev) => {
    if (activeHandle.type === "usb" && activeHandle.device === ev.device) {
      activeHandle.connected = false;
      activeHandle.device = null;
      emitChange();
    }
  });
}
