import { Request, Response, NextFunction } from "express";
import { prisma } from "../config/prisma";

export async function dashboardSummaryHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    const [productCount, inventoryRetailValue, inventoryCostValue, lowStockProducts, invoiceCount, salesTotal] = await Promise.all([
      prisma.product.count({ where: { isActive: true } }),
      prisma.product.aggregate({
        _sum: { sellingPrice: true },
        where: { isActive: true },
      }),
      prisma.product.aggregate({
        _sum: { purchasePrice: true },
        where: { isActive: true },
      }),
      prisma.product.findMany({
        where: { isActive: true, quantity: { lte: prisma.product ? undefined : undefined } },
        take: 8,
        select: { id: true, modelName: true, size: true, color: true, quantity: true },
      }),
      prisma.invoice.count(),
      prisma.invoice.aggregate({ _sum: { grandTotal: true } }),
    ]);

    res.json({
      todaySales: 0,
      todayInvoiceCount: 0,
      monthSales: Number(salesTotal._sum.grandTotal || 0),
      monthInvoiceCount: invoiceCount,
      totalProducts: productCount,
      totalInventoryRetailValue: Number(inventoryRetailValue._sum.sellingPrice || 0),
      totalInventoryCostValue: Number(inventoryCostValue._sum.purchasePrice || 0),
      lowStockCount: lowStockProducts.length,
      lowStockProducts,
      recentBills: [],
      topSellingProducts: [],
      pendingPurchasePaymentsCount: 0,
    });
  } catch (error) {
    next(error);
  }
}

export async function salesTrendHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json([]);
  } catch (error) {
    next(error);
  }
}

export async function paymentModeHandler(_req: Request, res: Response, next: NextFunction) {
  try {
    res.json([]);
  } catch (error) {
    next(error);
  }
}
