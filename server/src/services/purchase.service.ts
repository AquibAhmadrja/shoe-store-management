import { StockMovementType } from "@prisma/client";
import { prisma } from "../config/prisma";
import { ApiError } from "../middleware/errorHandler";

export interface PurchaseItemInput {
  productId: string;
  quantity: number;
  unitCost: number;
}

export interface CreatePurchaseOrderInput {
  supplierId: string;
  billNumber?: string;
  items: PurchaseItemInput[];
  paidAmount?: number;
  userId: string;
}

export async function createPurchaseOrder(input: CreatePurchaseOrderInput) {
  const { supplierId, billNumber, items, paidAmount = 0, userId } = input;

  if (!items.length) {
    throw new ApiError(400, "Add at least one product to the purchase order");
  }

  return prisma.$transaction(async (tx) => {
    const supplier = await tx.supplier.findUnique({ where: { id: supplierId } });
    if (!supplier) throw new ApiError(404, "Supplier not found");

    let totalAmount = 0;
    const itemsData = [];

    for (const item of items) {
      if (item.quantity <= 0) throw new ApiError(400, "Quantity must be positive");
      if (item.unitCost < 0) throw new ApiError(400, "Unit cost cannot be negative");

      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product) throw new ApiError(404, `Product not found: ${item.productId}`);

      totalAmount += item.quantity * item.unitCost;
      itemsData.push({ productId: item.productId, quantity: item.quantity, unitCost: item.unitCost });

      // Stock-in: increase quantity immediately
      await tx.product.update({
        where: { id: item.productId },
        data: { quantity: { increment: item.quantity } },
      });

      await tx.stockMovement.create({
        data: {
          productId: item.productId,
          type: StockMovementType.PURCHASE_IN,
          quantity: item.quantity,
          userId,
          reason: billNumber ? `Purchase bill ${billNumber}` : "Purchase order stock-in",
        },
      });
    }

    if (paidAmount > totalAmount) {
      throw new ApiError(400, "Paid amount cannot exceed the purchase order total");
    }

    const purchaseOrder = await tx.purchaseOrder.create({
      data: {
        supplierId,
        billNumber,
        totalAmount,
        paidAmount,
        items: { create: itemsData },
      },
      include: {
        supplier: true,
        items: { include: { product: true } },
      },
    });

    // Whatever wasn't paid up front adds to what the store owes this supplier.
    await tx.supplier.update({
      where: { id: supplierId },
      data: { outstandingBalance: { increment: totalAmount - paidAmount } },
    });

    return purchaseOrder;
  });
}

export async function listPurchaseOrders(params: { supplierId?: string; page?: number; pageSize?: number }) {
  const { supplierId, page = 1, pageSize = 25 } = params;
  const where: any = {};
  if (supplierId) where.supplierId = supplierId;

  const [items, total] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where,
      include: { supplier: true, items: { include: { product: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.purchaseOrder.count({ where }),
  ]);

  return { items, total, page, pageSize };
}

export async function getPurchaseOrderById(id: string) {
  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: { supplier: true, items: { include: { product: true } } },
  });
  if (!po) throw new ApiError(404, "Purchase order not found");
  return po;
}

export async function recordPayment(id: string, amount: number) {
  if (amount <= 0) throw new ApiError(400, "Payment amount must be positive");

  return prisma.$transaction(async (tx) => {
    const po = await tx.purchaseOrder.findUnique({ where: { id } });
    if (!po) throw new ApiError(404, "Purchase order not found");

    const newPaid = Number(po.paidAmount) + amount;
    if (newPaid > Number(po.totalAmount)) {
      throw new ApiError(400, "Payment would exceed the purchase order total");
    }

    const updated = await tx.purchaseOrder.update({
      where: { id },
      data: { paidAmount: newPaid },
    });

    await tx.supplier.update({
      where: { id: po.supplierId },
      data: { outstandingBalance: { decrement: amount } },
    });

    return updated;
  });
}