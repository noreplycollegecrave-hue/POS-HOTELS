import {
  getPrinterStatus,
  getPrinterPrefs,
  sendRawEscPos,
  buildEscPosKotBytes,
} from "./thermalPrinter";

/**
 * Prints a clean black-and-white Kitchen Order Ticket (KOT).
 * If a USB / Bluetooth / Serial thermal printer is connected, sends raw ESC/POS
 * bytes directly (zero dialog). Otherwise uses a hidden iframe formatted for
 * 80mm or 58mm thermal printers.
 */
export async function printThermalKot(order, options = {}) {
  if (typeof window === "undefined" || !order) return;

  const status = getPrinterStatus();
  const prefs = getPrinterPrefs();
  const widthMm = Number(options.paperWidthMm || prefs.paperWidthMm || 80) === 58 ? 58 : 80;

  if (status.connected) {
    try {
      const bytes = buildEscPosKotBytes(order, { ...options, paperWidthMm: widthMm });
      await sendRawEscPos(bytes);
      return { mode: "direct", printer: status.name };
    } catch (err) {
      console.warn("[printThermalKot] Direct ESC/POS failed, falling back to system print:", err.message);
    }
  }

  const bodyWidthMm = widthMm === 58 ? 48 : 72;
  const prefix = String(options.kotPrefix || "KOT").trim();
  const token =
    order.tokenNumber ||
    String(order.orderNumber || order.id || "").replace(/\D/g, "").slice(-3) ||
    "1";
  const kotNumber = `${prefix}-${token}`;
  const dt = order.createdAt
    ? new Date(order.createdAt).toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : new Date().toLocaleString("en-IN");

  const sourceLabel =
    order.orderType === "room_service"
      ? "ROOM QR"
      : order.orderType === "qr"
      ? "TABLE QR"
      : String(order.orderType || "DINE-IN").toUpperCase().replace(/_/g, " ");

  const tableOrRoom = String(order.roomOrTable || "").trim();
  const esc = (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const itemsHtml = (order.items || [])
    .map((item) => {
      const qty = Number(item.quantity || 1);
      const name = esc(item.name || "Item");
      const variant = item.variantName || item.variant ? `<div class="sub">Variant: ${esc(item.variantName || item.variant)}</div>` : "";
      const note = item.note ? `<div class="sub bold">Note: ${esc(item.note)}</div>` : "";
      return `
        <tr>
          <td class="qty">${qty}x</td>
          <td class="item">${name}${variant}${note}</td>
        </tr>
      `;
    })
    .join("");

  const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${esc(kotNumber)}</title>
  <style>
    @page { size: ${widthMm}mm auto; margin: 2mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      width: ${bodyWidthMm}mm;
      margin: 0 auto;
      padding: 4px 2px;
      color: #000;
      background: #fff;
      font-size: ${widthMm === 58 ? "11px" : "12px"};
      line-height: 1.3;
    }
    .center { text-align: center; }
    .bold { font-weight: 800; }
    .kot-title { font-size: ${widthMm === 58 ? "15px" : "18px"}; font-weight: 900; letter-spacing: 0.5px; }
    .target-box {
      border: 2px solid #000;
      padding: 4px 6px;
      margin: 5px 0;
      text-align: center;
      font-size: ${widthMm === 58 ? "15px" : "18px"};
      font-weight: 900;
      text-transform: uppercase;
    }
    .meta-row { display: flex; justify-content: space-between; font-size: 11px; margin: 2px 0; }
    .dash { border-top: 1px dashed #000; margin: 5px 0; }
    .solid { border-top: 1.5px solid #000; margin: 5px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 4px; }
    th {
      text-align: left;
      border-bottom: 1px dashed #000;
      padding-bottom: 3px;
      font-size: 10.5px;
      text-transform: uppercase;
    }
    td { padding: 5px 0; vertical-align: top; border-bottom: 1px dotted #999; }
    td.qty {
      width: ${widthMm === 58 ? "30px" : "38px"};
      font-size: ${widthMm === 58 ? "13px" : "15px"};
      font-weight: 900;
      white-space: nowrap;
    }
    td.item {
      font-size: ${widthMm === 58 ? "12px" : "14px"};
      font-weight: 800;
    }
    .sub { font-size: 10.5px; font-weight: 600; margin-top: 2px; }
    .note-box {
      border: 1.5px dashed #000;
      padding: 5px;
      margin-top: 6px;
      font-size: 11.5px;
      font-weight: 800;
    }
    .footer {
      text-align: center;
      font-size: 9.5px;
      margin-top: 6px;
      padding-top: 4px;
      border-top: 1px dashed #000;
    }
  </style>
</head>
<body>
  <div class="center">
    <div class="kot-title">** KOT **</div>
    ${options.hotelName ? `<div class="bold" style="font-size:11px">${esc(options.hotelName)}</div>` : ""}
    ${options.stationName ? `<div class="sub">Station: ${esc(options.stationName)}</div>` : ""}
  </div>
  ${tableOrRoom ? `<div class="target-box">${esc(tableOrRoom)}</div>` : `<div class="target-box">${esc(sourceLabel)}</div>`}
  <div class="meta-row"><span><b>${esc(kotNumber)}</b></span><span><b>${esc(sourceLabel)}</b></span></div>
  <div class="meta-row"><span>Order: #${esc(order.orderNumber || "-")}</span><span>${esc(dt)}</span></div>
  ${order.guestName ? `<div class="meta-row"><span>Guest: ${esc(order.guestName)}</span></div>` : ""}
  <div class="solid"></div>
  <table>
    <thead>
      <tr><th>Qty</th><th>Item</th></tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>
  ${order.note ? `<div class="note-box">INSTRUCTION: ${esc(order.note)}</div>` : ""}
  <div class="meta-row" style="margin-top:5px">
    <span>Total Items: <b>${(order.items || []).reduce((s, i) => s + Number(i.quantity || 1), 0)}</b></span>
    <span>Printed: ${esc(new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }))}</span>
  </div>
  <div class="footer">Kitchen Copy • Do Not Give To Guest</div>
</body>
</html>`;

  // Hidden iframe printing avoids popup blockers on POS terminals & tablets
  try {
    const existing = document.getElementById("cc-kot-print-frame");
    if (existing) existing.remove();

    const iframe = document.createElement("iframe");
    iframe.id = "cc-kot-print-frame";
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
        // Fallback to popup window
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
