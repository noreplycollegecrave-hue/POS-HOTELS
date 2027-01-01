import {
  getPrinterStatus,
  getPrinterPrefs,
  sendRawEscPos,
  buildEscPosBillBytes,
} from "./thermalPrinter";

function getOrderTotal(ord) {
  if (!ord) return 0;
  const direct = Number(ord.totalAmount ?? ord.total ?? 0);
  if (direct > 0) return direct;
  const sub = Number(ord.subtotal ?? 0);
  const tax = Number(ord.taxAmount ?? 0);
  if (sub > 0) return sub + tax;
  return (ord.items || []).reduce(
    (s, i) => s + Number(i.lineTotal ?? Number(i.price || 0) * Number(i.quantity || 1)),
    0
  );
}

function formatTableOrRoom(raw, orderType) {
  let val = String(raw || "").trim();
  if (!val) return "";
  // Collapse accidental double prefixes like "Table Table 5" or "Room Room 101"
  val = val.replace(/^(table\s+)+/i, "Table ").replace(/^(room\s+)+/i, "Room ").trim();
  // Never print useless "Table: Table" or "Room: Room" on legacy orders missing a number
  if (/^(table|room)$/i.test(val)) return "";
  // Add clear prefix when only a bare number/code is stored (e.g. "5" -> "Table 5")
  if (!/^(table|room)\b/i.test(val)) {
    if (orderType === "room_service") return `Room ${val}`;
    if (orderType === "dine_in" || orderType === "qr") return `Table ${val}`;
  }
  return val;
}

/**
 * Single unified thermal receipt renderer for BOTH Bill & KOT.
 * Fixed thermal paper width: 80mm (default, 72mm printable) or 58mm (48mm printable).
 * Uses direct ESC/POS bytes if USB/Bluetooth/Serial printer is connected,
 * otherwise prints via a hidden iframe (no popup blocker issues).
 */
export async function printThermalBill(ord, hotel = null) {
  if (typeof window === "undefined" || !ord) return;

  const pStatus = getPrinterStatus();
  const prefs = getPrinterPrefs();
  const widthMm = Number(prefs.paperWidthMm || 80) === 58 ? 58 : 80;
  const printWidthMm = widthMm === 58 ? 48 : 72;
  const totalAmt = getOrderTotal(ord);

  // Direct raw ESC/POS printing when USB / Bluetooth / Serial printer is connected
  if (pStatus.connected) {
    try {
      await sendRawEscPos(buildEscPosBillBytes(ord, hotel || {}, totalAmt));
      return { mode: "direct", printer: pStatus.name };
    } catch (err) {
      console.warn("[printThermalBill] Direct ESC/POS failed, falling back to system print:", err.message);
    }
  }

  const hasHotelGst = Boolean(String(hotel?.gstNumber || "").trim());
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const itemsHtml = (ord.items || [])
    .map((i) => {
      const qty = Number(i.quantity || 1);
      const rate = Number(i.price || 0);
      const amt = Number(i.lineTotal ?? rate * qty);
      return `<tr>
        <td class="item-col">${esc(i.name || "Item")}${i.note ? `<br/><small>(${esc(i.note)})</small>` : ""}</td>
        <td class="c">${qty}</td>
        <td class="r">${rate.toFixed(2)}</td>
        <td class="r">${amt.toFixed(2)}</td>
      </tr>`;
    })
    .join("");

  const totalQty = (ord.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0);
  const subAmt = Number(
    ord.subtotal ||
      (ord.items || []).reduce(
        (s, i) => s + Number(i.lineTotal ?? Number(i.price || 0) * Number(i.quantity || 1)),
        0
      )
  );
  const discAmt = Number(ord.discountAmount || 0);
  const pkgAmt = Number(ord.packagingCharges || 0);
  const delAmt = Number(ord.deliveryCharges || 0);
  const customAmt = Number(ord.customCharges || 0);
  const taxableAmt = Math.max(0, subAmt - discAmt);

  const liveCgstPct = hasHotelGst
    ? Number(ord.cgstPercent ?? hotel?.cgstPercent ?? 2.5)
    : Number(ord.cgstPercent ?? 0);
  const liveSgstPct = hasHotelGst
    ? Number(ord.sgstPercent ?? hotel?.sgstPercent ?? 2.5)
    : Number(ord.sgstPercent ?? 0);
  const cgstAmt = Number(
    ord.cgstAmount ?? (liveCgstPct > 0 ? Math.round(((taxableAmt * liveCgstPct) / 100) * 100) / 100 : 0)
  );
  const sgstAmt = Number(
    ord.sgstAmount ?? (liveSgstPct > 0 ? Math.round(((taxableAmt * liveSgstPct) / 100) * 100) / 100 : 0)
  );
  const taxAmt = Number(ord.taxAmount || cgstAmt + sgstAmt);
  const preRoundTotal = taxableAmt + pkgAmt + delAmt + customAmt + taxAmt;
  const finalPrintTotal =
    Number(ord.totalAmount ?? ord.total ?? 0) > 0 && Number(ord.taxAmount || 0) > 0
      ? Number(ord.totalAmount ?? ord.total)
      : Math.round(preRoundTotal * 100) / 100;
  const roundOff = Math.round((finalPrintTotal - preRoundTotal) * 100) / 100;
  const isPaid = String(ord.paymentStatus || "").toLowerCase() === "paid";
  const dt = ord.createdAt
    ? new Date(ord.createdAt).toLocaleString("en-IN")
    : new Date().toLocaleString("en-IN");
  const outletLine = ord.outletName || hotel?.outletName || "";
  const sourceLabel =
    ord.orderType === "room_service"
      ? "ROOM QR"
      : ord.orderType === "qr"
      ? "TABLE QR"
      : String(ord.orderType || "DINE-IN").toUpperCase().replace(/_/g, " ");

  const tableOrRoomDisplay = formatTableOrRoom(ord.roomOrTable, ord.orderType);

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Bill #${esc(ord.orderNumber || "")}</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 0mm; }
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      width: ${widthMm}mm;
      background: #fff;
      color: #000;
    }
    .receipt {
      font-family: 'Courier New', Courier, monospace;
      width: ${printWidthMm}mm;
      margin: 0 auto;
      padding: 2mm 1mm 4mm 1mm;
      font-size: ${widthMm === 58 ? "9.5px" : "10.5px"};
      line-height: 1.3;
    }
    .center { text-align: center; }
    .bold { font-weight: 700; }
    .title { font-size: ${widthMm === 58 ? "12.5px" : "14.5px"}; font-weight: 900; }
    .line { border-top: 1px dashed #000; margin: 4px 0; }
    .solid { border-top: 1.5px solid #000; margin: 4px 0; }
    table { width: 100%; border-collapse: collapse; font-size: ${widthMm === 58 ? "9px" : "10px"}; }
    th { border-bottom: 1px dashed #000; padding: 2px 0; font-size: ${widthMm === 58 ? "8.5px" : "9.5px"}; text-align: left; }
    td { padding: 2.5px 0; vertical-align: top; }
    .item-col { width: 46%; word-break: break-word; padding-right: 2px; }
    .c { text-align: center; }
    .r { text-align: right; white-space: nowrap; }
    .row { display: flex; justify-content: space-between; margin: 1.5px 0; gap: 4px; }
    .grand { display: flex; justify-content: space-between; font-size: ${widthMm === 58 ? "12px" : "13.5px"}; font-weight: 900; margin: 3px 0; }
    .badge { display: inline-block; border: 1px solid #000; padding: 1px 5px; font-size: 9px; font-weight: 700; margin-top: 3px; }
    @media print {
      html, body { width: ${widthMm}mm; }
      .receipt { width: ${printWidthMm}mm; }
    }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="center">
      <div class="title">${esc((hotel?.name || "College Crave POS").toUpperCase())}</div>
      ${outletLine && outletLine !== hotel?.name ? `<div class="bold">Outlet: ${esc(outletLine)}</div>` : ""}
      ${hotel?.address ? `<div>${esc(hotel.address)}${hotel?.city ? `, ${esc(hotel.city)}` : ""}${hotel?.state ? `, ${esc(hotel.state)}` : ""}${hotel?.pincode ? ` - ${esc(hotel.pincode)}` : ""}</div>` : ""}
      ${hotel?.phone ? `<div>Ph: +${esc(hotel.phone)}</div>` : ""}
      ${hotel?.email ? `<div>${esc(hotel.email)}</div>` : ""}
      ${hotel?.gstNumber ? `<div class="bold">GSTIN: ${esc(hotel.gstNumber)}</div>` : ""}
      ${hotel?.fssaiNumber ? `<div>FSSAI: ${esc(hotel.fssaiNumber)}</div>` : ""}
      <div class="badge">${isPaid ? "TAX INVOICE - PAID" : "PROFORMA BILL - UNPAID"}</div>
    </div>
    <div class="line"></div>
    <div class="row"><span>Bill #: <b>${esc(ord.orderNumber || "-")}</b></span><span><b>${esc(sourceLabel)}</b></span></div>
    <div class="row"><span>Date: ${esc(dt)}</span></div>
    ${tableOrRoomDisplay ? `<div class="row"><span><b>${ord.orderType === "room_service" ? "Room:" : "Table:"}</b></span><span><b>${esc(tableOrRoomDisplay)}</b></span></div>` : ""}
    <div class="row"><span>Guest: ${esc(ord.guestName || "Guest")}</span><span>${esc(ord.maskedPhone || "")}</span></div>
    ${ord.cashierName ? `<div class="row"><span>Cashier: ${esc(ord.cashierName)}</span></div>` : ""}
    <div class="line"></div>
    <table>
      <thead>
        <tr>
          <th class="item-col">Item</th>
          <th class="c">Qty</th>
          <th class="r">Rate</th>
          <th class="r">Amt</th>
        </tr>
      </thead>
      <tbody>${itemsHtml}</tbody>
    </table>
    <div class="line"></div>
    ${ord.note ? `<div><b>Instruction:</b> ${esc(ord.note)}</div><div class="line"></div>` : ""}
    <div class="row"><span>Items: ${totalQty}</span><span>Subtotal: ₹${subAmt.toFixed(2)}</span></div>
    ${discAmt > 0 ? `<div class="row"><span>Discount${ord.couponCode ? ` (${esc(ord.couponCode)})` : ""}</span><span>-₹${discAmt.toFixed(2)}</span></div>` : ""}
    ${pkgAmt > 0 ? `<div class="row"><span>Packaging Charges</span><span>₹${pkgAmt.toFixed(2)}</span></div>` : ""}
    ${delAmt > 0 ? `<div class="row"><span>Delivery Charges</span><span>₹${delAmt.toFixed(2)}</span></div>` : ""}
    ${customAmt > 0 ? `<div class="row"><span>Other Charges</span><span>₹${customAmt.toFixed(2)}</span></div>` : ""}
    ${taxAmt > 0 ? `
      <div class="row"><span>CGST (${liveCgstPct}%)</span><span>₹${cgstAmt.toFixed(2)}</span></div>
      <div class="row"><span>SGST (${liveSgstPct}%)</span><span>₹${sgstAmt.toFixed(2)}</span></div>
    ` : ""}
    ${Math.abs(roundOff) >= 0.01 ? `<div class="row"><span>Round Off</span><span>${roundOff >= 0 ? "+" : ""}₹${roundOff.toFixed(2)}</span></div>` : ""}
    <div class="solid"></div>
    <div class="grand"><span>GRAND TOTAL</span><span>₹${finalPrintTotal.toFixed(2)}</span></div>
    <div class="line"></div>
    <div class="center" style="margin-top:5px">
      <div class="bold">Thank you for dining with us!</div>
      <div>Visit Again</div>
      <div style="font-size:8.5px;margin-top:3px">Powered by College Crave Private Limited</div>
    </div>
  </div>
</body>
</html>`;

  // Hidden iframe printing — zero popup blocker issues, exact thermal size
  try {
    const existing = document.getElementById("cc-thermal-bill-frame");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "cc-thermal-bill-frame";
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) throw new Error("Iframe print unavailable");
    doc.open();
    doc.write(html);
    doc.close();

    setTimeout(() => {
      try {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch {
        const win = window.open("", "_blank", "width=340,height=600");
        if (win) {
          win.document.write(html);
          win.document.close();
          setTimeout(() => win.print(), 150);
        }
      }
      setTimeout(() => iframe.remove(), 30000);
    }, 180);
  } catch {
    const win = window.open("", "_blank", "width=340,height=600");
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(() => win.print(), 150);
    }
  }
}

/**
 * KOT button uses the EXACT SAME unified thermal bill layout as Print Bill.
 */
export async function printThermalKot(order, options = {}) {
  return printThermalBill(order, options?.hotel || null);
}
