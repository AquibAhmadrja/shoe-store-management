import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import * as invoiceService from "../services/invoice.service";
import { generateInvoicePdf, InvoiceFormat } from "../utils/invoicePdf";
import { Role } from "@prisma/client";

const cartItemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  discountPercent: z.number().min(0).max(100).optional(),
});

const createInvoiceSchema = z.object({
  items: z.array(cartItemSchema).min(1),
  paymentMode: z.enum(["CASH", "UPI", "DEBIT_CARD", "CREDIT_CARD", "MIXED"]),
  customerPhone: z.string().optional(),
  customerName: z.string().optional(),
  managerApprovalGiven: z.boolean().optional(),
});

export async function createInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createInvoiceSchema.parse(req.body);

    // A Cashier can never self-authorize an over-limit discount.
    const managerApprovalGiven =
      req.user!.role === Role.CASHIER ? false : parsed.managerApprovalGiven;

    const invoice = await invoiceService.createInvoice({
      items: parsed.items,
      paymentMode: parsed.paymentMode,
      cashierId: req.user!.sub,
      cashierRole: req.user!.role,
      customerPhone: parsed.customerPhone,
      customerName: parsed.customerName,
      managerApprovalGiven,
    });

    res.status(201).json(invoice);
  } catch (err) {
    next(err);
  }
}

export async function getInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const invoice = await invoiceService.getInvoiceById(req.params.id);
    res.json(invoice);
  } catch (err) {
    next(err);
  }
}

export async function listInvoicesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to, cashierId, page, pageSize } = req.query;

    // Same fix as reports.controller.ts: a date-only "to" string parses to
    // midnight UTC (start of day), which would silently exclude every sale
    // made later that day. Push it to end-of-day so the whole day is included.
    let toDate: Date | undefined;
    if (to) {
      toDate = new Date(to as string);
      toDate.setUTCHours(23, 59, 59, 999);
    }

    const result = await invoiceService.listInvoices({
      from: from ? new Date(from as string) : undefined,
      to: toDate,
      cashierId: cashierId as string,
      page: page ? parseInt(page as string, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function invoicePdfHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const format = (req.query.format as InvoiceFormat) || "thermal80";
    if (!["thermal58", "thermal80", "a4"].includes(format)) {
      return res.status(400).json({ error: "format must be thermal58, thermal80, or a4" });
    }

    const invoice = await invoiceService.getInvoiceById(req.params.id);

    const pdfStream = generateInvoicePdf(
      {
        invoiceNumber: invoice.invoiceNumber,
        createdAt: invoice.createdAt,
        cashierName: invoice.cashier.name,
        customerName: invoice.customer?.name || undefined,
        customerPhone: invoice.customer?.phone || undefined,
        paymentMode: invoice.paymentMode,
        items: invoice.items.map((i) => ({
          name: i.product.modelName,
          size: i.product.size,
          color: i.product.color,
          quantity: i.quantity,
          unitPrice: Number(i.unitPrice),
          discountPercent: Number(i.discountPercent),
          gstPercent: Number(i.gstPercent),
          lineTotal: Number(i.lineTotal),
        })),
        subtotal: Number(invoice.subtotal),
        discountTotal: Number(invoice.discountTotal),
        gstTotal: Number(invoice.gstTotal),
        grandTotal: Number(invoice.grandTotal),
      },
      format
    );

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${invoice.invoiceNumber}.pdf"`);
    pdfStream.pipe(res);
  } catch (err) {
    next(err);
  }
}

export async function cancelInvoiceHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const invoice = await invoiceService.cancelInvoice(req.params.id);
    res.json(invoice);
  } catch (err) {
    next(err);
  }
}