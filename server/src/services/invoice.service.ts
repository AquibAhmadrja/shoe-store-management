import { PaymentMode, StockMovementType, Role } from "@prisma/client";
import { prisma } from "../config/prisma";
import { ApiError } from "../middleware/errorHandler";
import { nextInvoiceNumber } from "../utils/invoiceNumber";

export interface CartItemInput {
  productId: string;
  quantity: number;
  discountPercent?: number; // requested discount for this line
}

export interface CreateInvoiceInput {
  items: CartItemInput[];
  paymentMode: PaymentMode;
  cashierId: string;
  cashierRole: Role;
  customerPhone?: string;
  customerName?: string;
  managerApprovalGiven?: boolean; // set true if a Manager/Owner authorized an over-limit discount
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export async function createInvoice(input: CreateInvoiceInput) {
  const { items, paymentMode, cashierId, cashierRole, customerPhone, customerName, managerApprovalGiven } = input;

  if (!items.length) {
    throw new ApiError(400, "Cart is empty");
  }

  return prisma.$transaction(async (tx) => {
    // Resolve / create customer if a phone number was provided
    let customerId: string | undefined;
    if (customerPhone) {
      const customer = await tx.customer.upsert({
        where: { phone: customerPhone },
        update: { name: customerName || undefined },
        create: { phone: customerPhone, name: customerName },
      });
      customerId = customer.id;
    }

    let subtotal = 0;
    let discountTotal = 0;
    let gstTotal = 0;

    const invoiceItemsData = [];

    for (const item of items) {
      if (item.quantity <= 0) {
        throw new ApiError(400, "Quantity must be positive");
      }

      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product || !product.isActive) {
        throw new ApiError(404, `Product not found: ${item.productId}`);
      }
      if (product.quantity < item.quantity) {
        throw new ApiError(400, `Insufficient stock for ${product.modelName} (${product.size}, ${product.color}). Available: ${product.quantity}`);
      }

      const requestedDiscount = item.discountPercent || 0;
      const maxAllowed = Number(product.maxDiscountPercent);

      // Cashiers cannot apply any discount beyond the product's pre-authorized
      // max. Managers/Owners can override, but only when they've explicitly
      // authorized it (managerApprovalGiven) — enforced again at controller level.
      if (requestedDiscount > maxAllowed) {
        if (cashierRole === Role.CASHIER || !managerApprovalGiven) {
          throw new ApiError(
            403,
            `Discount of ${requestedDiscount}% on ${product.modelName} exceeds the authorized limit of ${maxAllowed}% and requires manager approval`
          );
        }
      }

      const unitPrice = Number(product.sellingPrice);
      const lineBeforeDiscount = unitPrice * item.quantity;
      const lineDiscount = round2(lineBeforeDiscount * (requestedDiscount / 100));
      const lineTaxable = lineBeforeDiscount - lineDiscount;
      const gstPercent = Number(product.gstPercent);
      const lineGst = round2(lineTaxable * (gstPercent / 100));
      const lineTotal = round2(lineTaxable + lineGst);

      subtotal += lineBeforeDiscount;
      discountTotal += lineDiscount;
      gstTotal += lineGst;

      invoiceItemsData.push({
        productId: product.id,
        quantity: item.quantity,
        unitPrice: unitPrice,
        discountPercent: requestedDiscount,
        gstPercent: gstPercent,
        lineTotal: lineTotal,
      });

      // Deduct stock
      await tx.product.update({
        where: { id: product.id },
        data: { quantity: { decrement: item.quantity } },
      });

      await tx.stockMovement.create({
        data: {
          productId: product.id,
          type: StockMovementType.SALE_OUT,
          quantity: -item.quantity,
          userId: cashierId,
          reason: "POS sale",
        },
      });
    }

    const grandTotal = round2(subtotal - discountTotal + gstTotal);
    const invoiceNumber = await nextInvoiceNumber(tx as any);

    const invoice = await tx.invoice.create({
      data: {
        invoiceNumber,
        customerId,
        cashierId,
        subtotal: round2(subtotal),
        discountTotal: round2(discountTotal),
        gstTotal: round2(gstTotal),
        grandTotal,
        paymentMode,
        items: { create: invoiceItemsData },
      },
      include: {
        items: { include: { product: true } },
        customer: true,
        cashier: { select: { id: true, name: true } },
      },
    });

    if (customerId) {
      await tx.customer.update({
        where: { id: customerId },
        data: {
          totalSpent: { increment: grandTotal },
          loyaltyPoints: { increment: Math.floor(grandTotal / 100) }, // 1 point per 100 spent
        },
      });
    }

    return invoice;
  });
}

export async function getInvoiceById(id: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      items: { include: { product: true } },
      customer: true,
      cashier: { select: { id: true, name: true } },
    },
  });
  if (!invoice) throw new ApiError(404, "Invoice not found");
  return invoice;
}

export async function listInvoices(params: { from?: Date; to?: Date; cashierId?: string; page?: number; pageSize?: number }) {
  const { from, to, cashierId, page = 1, pageSize = 25 } = params;
  const where: any = {};
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = from;
    if (to) where.createdAt.lte = to;
  }
  if (cashierId) where.cashierId = cashierId;

  const [items, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      include: { customer: true, cashier: { select: { id: true, name: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.invoice.count({ where }),
  ]);

  return { items, total, page, pageSize };
}

export async function cancelInvoice(id: string) {
  return prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({ where: { id }, include: { items: true } });
    if (!invoice) throw new ApiError(404, "Invoice not found");
    if (invoice.status === "CANCELLED") throw new ApiError(400, "Invoice already cancelled");

    // Restore stock for every line item
    for (const item of invoice.items) {
      await tx.product.update({
        where: { id: item.productId },
        data: { quantity: { increment: item.quantity } },
      });
      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: StockMovementType.RETURNED,
          quantity: item.quantity,
          reason: `Invoice ${invoice.invoiceNumber} cancelled`,
        },
      });
    }

    return tx.invoice.update({ where: { id }, data: { status: "CANCELLED" } });
  });
}
