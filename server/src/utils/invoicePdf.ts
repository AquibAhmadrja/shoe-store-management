import PDFDocument from "pdfkit";
import { PassThrough } from "stream";

export type InvoiceFormat = "thermal58" | "thermal80" | "a4";

interface StoreDetails {
  name: string;
  gstNumber?: string;
  address?: string;
  phone?: string;
}

interface InvoiceItemLine {
  name: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  gstPercent: number;
  lineTotal: number;
}

export interface InvoicePdfData {
  invoiceNumber: string;
  createdAt: Date;
  cashierName: string;
  customerName?: string;
  customerPhone?: string;
  paymentMode: string;
  items: InvoiceItemLine[];
  subtotal: number;
  discountTotal: number;
  gstTotal: number;
  grandTotal: number;
}

const STORE: StoreDetails = {
  name: process.env.STORE_NAME || "Lucky Shoe Store",
  gstNumber: process.env.STORE_GST_NUMBER || undefined,
  address: process.env.STORE_ADDRESS || "Daudnagar, Bihar, India",
  phone: process.env.STORE_PHONE || "9386644955",
};

// Points per mm, used for thermal roll widths
const MM = 2.8346;

function estimateThermalHeight(itemCount: number): number {
  // header + footer chrome plus ~3 lines per item, generous padding
  return 260 + itemCount * 42;
}

export function generateInvoicePdf(data: InvoicePdfData, format: InvoiceFormat): PassThrough {
  const stream = new PassThrough();

  let doc: PDFKit.PDFDocument;

  if (format === "a4") {
    doc = new PDFDocument({ size: "A4", margin: 40 });
  } else {
    const widthMm = format === "thermal58" ? 58 : 80;
    const width = widthMm * MM;
    const height = estimateThermalHeight(data.items.length);
    doc = new PDFDocument({ size: [width, height], margin: format === "thermal58" ? 8 : 12 });
  }

  doc.pipe(stream);

  if (format === "a4") {
    renderA4(doc, data);
  } else {
    renderThermal(doc, data, format);
  }

  doc.end();
  return stream;
}

function money(n: number): string {
  return `Rs. ${n.toFixed(2)}`;
}

function renderA4(doc: PDFKit.PDFDocument, data: InvoicePdfData) {
  doc.fontSize(18).font("Helvetica-Bold").text(STORE.name, { align: "left" });
  doc.fontSize(9).font("Helvetica");
  if (STORE.address) doc.text(STORE.address);
  if (STORE.phone) doc.text(`Phone: ${STORE.phone}`);
  if (STORE.gstNumber) doc.text(`GSTIN: ${STORE.gstNumber}`);

  doc.moveDown(0.5);
  doc.fontSize(14).font("Helvetica-Bold").text("TAX INVOICE", { align: "right" });
  doc.fontSize(9).font("Helvetica");
  doc.text(`Invoice #: ${data.invoiceNumber}`, { align: "right" });
  doc.text(`Date: ${data.createdAt.toLocaleString("en-IN")}`, { align: "right" });
  doc.text(`Cashier: ${data.cashierName}`, { align: "right" });

  doc.moveDown(1);
  if (data.customerName || data.customerPhone) {
    doc.font("Helvetica-Bold").text("Bill To:");
    doc.font("Helvetica");
    if (data.customerName) doc.text(data.customerName);
    if (data.customerPhone) doc.text(data.customerPhone);
    doc.moveDown(0.5);
  }

  const tableTop = doc.y + 10;
  const colX = { item: 40, qty: 260, price: 310, disc: 370, gst: 430, total: 490 };

  doc.font("Helvetica-Bold").fontSize(9);
  doc.text("Item", colX.item, tableTop);
  doc.text("Qty", colX.qty, tableTop);
  doc.text("Price", colX.price, tableTop);
  doc.text("Disc%", colX.disc, tableTop);
  doc.text("GST%", colX.gst, tableTop);
  doc.text("Total", colX.total, tableTop);
  doc.moveTo(40, tableTop + 14).lineTo(555, tableTop + 14).stroke();

  let y = tableTop + 22;
  doc.font("Helvetica").fontSize(9);
  for (const item of data.items) {
    const label = `${item.name} (${item.size}, ${item.color})`;
    doc.text(label, colX.item, y, { width: 210 });
    doc.text(String(item.quantity), colX.qty, y);
    doc.text(item.unitPrice.toFixed(2), colX.price, y);
    doc.text(item.discountPercent.toFixed(1), colX.disc, y);
    doc.text(item.gstPercent.toFixed(1), colX.gst, y);
    doc.text(item.lineTotal.toFixed(2), colX.total, y);
    y += 20;
  }

  doc.moveTo(40, y + 4).lineTo(555, y + 4).stroke();
  y += 16;

  doc.font("Helvetica").fontSize(10);
  doc.text(`Subtotal: ${money(data.subtotal)}`, 400, y, { align: "right", width: 155 });
  y += 16;
  doc.text(`Discount: -${money(data.discountTotal)}`, 400, y, { align: "right", width: 155 });
  y += 16;
  doc.text(`GST: ${money(data.gstTotal)}`, 400, y, { align: "right", width: 155 });
  y += 16;
  doc.font("Helvetica-Bold").fontSize(12);
  doc.text(`Grand Total: ${money(data.grandTotal)}`, 400, y, { align: "right", width: 155 });
  y += 24;

  doc.font("Helvetica").fontSize(9);
  doc.text(`Payment Mode: ${data.paymentMode}`, 40, y);
  y += 30;
  doc.fontSize(8).fillColor("gray").text("Thank you for shopping with us!", 40, y, { align: "center", width: 515 });
}

function renderThermal(doc: PDFKit.PDFDocument, data: InvoicePdfData, format: InvoiceFormat) {
  const width = doc.page.width;
  const contentWidth = width - doc.page.margins.left - doc.page.margins.right;
  const small = format === "thermal58";

  doc.font("Helvetica-Bold").fontSize(small ? 9 : 11).text(STORE.name, { align: "center", width: contentWidth });
  doc.font("Helvetica").fontSize(small ? 6.5 : 8);
  if (STORE.address) doc.text(STORE.address, { align: "center", width: contentWidth });
  if (STORE.phone) doc.text(`Ph: ${STORE.phone}`, { align: "center", width: contentWidth });
  if (STORE.gstNumber) doc.text(`GSTIN: ${STORE.gstNumber}`, { align: "center", width: contentWidth });

  doc.moveDown(0.3);
  doc.text("-".repeat(small ? 32 : 42), { width: contentWidth });
  doc.text(`Inv: ${data.invoiceNumber}`);
  doc.text(`Date: ${data.createdAt.toLocaleString("en-IN")}`);
  doc.text(`Cashier: ${data.cashierName}`);
  if (data.customerPhone) doc.text(`Cust: ${data.customerPhone}`);
  doc.text("-".repeat(small ? 32 : 42), { width: contentWidth });

  for (const item of data.items) {
    doc.font("Helvetica-Bold").text(`${item.name}`, { width: contentWidth });
    doc.font("Helvetica").text(`${item.size}/${item.color}  x${item.quantity} @ ${item.unitPrice.toFixed(2)}`);
    if (item.discountPercent > 0) {
      doc.text(`  Disc ${item.discountPercent}%`);
    }
    doc.text(`  GST ${item.gstPercent}%   = ${item.lineTotal.toFixed(2)}`, { align: "right", width: contentWidth });
  }

  doc.text("-".repeat(small ? 32 : 42), { width: contentWidth });
  doc.font("Helvetica").fontSize(small ? 7 : 9);
  doc.text(`Subtotal: ${data.subtotal.toFixed(2)}`, { align: "right", width: contentWidth });
  doc.text(`Discount: -${data.discountTotal.toFixed(2)}`, { align: "right", width: contentWidth });
  doc.text(`GST: ${data.gstTotal.toFixed(2)}`, { align: "right", width: contentWidth });
  doc.font("Helvetica-Bold").fontSize(small ? 9 : 11);
  doc.text(`TOTAL: ${data.grandTotal.toFixed(2)}`, { align: "right", width: contentWidth });
  doc.font("Helvetica").fontSize(small ? 7 : 9);
  doc.moveDown(0.3);
  doc.text(`Payment: ${data.paymentMode}`, { width: contentWidth });
  doc.moveDown(0.5);
  doc.fontSize(small ? 6.5 : 8).text("Thank you, visit again!", { align: "center", width: contentWidth });
}
