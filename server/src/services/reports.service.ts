import { prisma } from "../config/prisma";
import { InvoiceStatus, StockMovementType } from "@prisma/client";

export type SalesPeriod = "daily" | "weekly" | "monthly" | "yearly";

const notCancelled = { status: { not: InvoiceStatus.CANCELLED } };

function dateTruncUnit(period: SalesPeriod): string {
  switch (period) {
    case "daily":
      return "day";
    case "weekly":
      return "week";
    case "monthly":
      return "month";
    case "yearly":
      return "year";
    default:
      return "day";
  }
}

function defaultRange(days: number): { from: Date; to: Date } {
  const to = new Date();
  const from = new Date();
  from.setDate(from.getDate() - days);
  return { from, to };
}

// ------------------------------------------------------------------
// 1. Sales report (daily / weekly / monthly / yearly buckets)
// ------------------------------------------------------------------
export async function salesReport(period: SalesPeriod, from?: Date, to?: Date) {
  const range = from && to ? { from, to } : defaultRange(90);
  const unit = dateTruncUnit(period);

  // date_trunc bucketing requires raw SQL — Prisma has no built-in grouping by
  // truncated timestamp. Values come back as Decimal/bigint strings from pg.
  const rows = await prisma.$queryRawUnsafe<
    { bucket: Date; total: string; invoice_count: string }[]
  >(
    `SELECT date_trunc('${unit}', "createdAt") AS bucket,
            SUM("grandTotal") AS total,
            COUNT(*) AS invoice_count
     FROM invoices
     WHERE "createdAt" BETWEEN $1 AND $2 AND status != 'CANCELLED'
     GROUP BY bucket
     ORDER BY bucket ASC`,
    range.from,
    range.to
  );

  return rows.map((r) => ({
    period: r.bucket,
    totalSales: Number(r.total),
    invoiceCount: Number(r.invoice_count),
  }));
}

// ------------------------------------------------------------------
// 2. GST report
// ------------------------------------------------------------------
export async function gstReport(from?: Date, to?: Date) {
  const range = from && to ? { from, to } : defaultRange(30);

  const invoices = await prisma.invoice.findMany({
    where: { createdAt: { gte: range.from, lte: range.to }, ...notCancelled },
    include: { items: true },
  });

  const byRate: Record<string, { taxable: number; gst: number; count: number }> = {};
  for (const inv of invoices) {
    for (const item of inv.items) {
      const rate = Number(item.gstPercent).toFixed(1);
      const lineBeforeGst =
        Number(item.unitPrice) * item.quantity * (1 - Number(item.discountPercent) / 100);
      const lineGst = lineBeforeGst * (Number(item.gstPercent) / 100);
      if (!byRate[rate]) byRate[rate] = { taxable: 0, gst: 0, count: 0 };
      byRate[rate].taxable += lineBeforeGst;
      byRate[rate].gst += lineGst;
      byRate[rate].count += 1;
    }
  }

  const totalGstCollected = invoices.reduce((sum, i) => sum + Number(i.gstTotal), 0);

  return {
    from: range.from,
    to: range.to,
    totalGstCollected,
    invoiceCount: invoices.length,
    breakdownByRate: Object.entries(byRate).map(([rate, v]) => ({
      gstPercent: Number(rate),
      taxableAmount: v.taxable,
      gstAmount: v.gst,
      lineItemCount: v.count,
    })),
  };
}

// ------------------------------------------------------------------
// 3. Purchase report
// ------------------------------------------------------------------
export async function purchaseReport(from?: Date, to?: Date) {
  const range = from && to ? { from, to } : defaultRange(30);

  const purchases = await prisma.purchaseOrder.findMany({
    where: { createdAt: { gte: range.from, lte: range.to } },
    include: { supplier: true, items: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
  });

  const totalPurchaseValue = purchases.reduce((sum, p) => sum + Number(p.totalAmount), 0);
  const totalOutstanding = purchases.reduce(
    (sum, p) => sum + (Number(p.totalAmount) - Number(p.paidAmount)),
    0
  );

  return { from: range.from, to: range.to, totalPurchaseValue, totalOutstanding, purchases };
}

// ------------------------------------------------------------------
// 4. Profit report
// Note: profit uses each product's CURRENT purchasePrice as an approximation,
// since historical cost-at-time-of-sale isn't captured on the invoice line.
// For precise margins, extend InvoiceItem with a costPriceAtSale snapshot.
// ------------------------------------------------------------------
export async function profitReport(from?: Date, to?: Date) {
  const range = from && to ? { from, to } : defaultRange(30);

  const items = await prisma.invoiceItem.findMany({
    where: { invoice: { createdAt: { gte: range.from, lte: range.to }, ...notCancelled } },
    include: { product: true },
  });

  let revenue = 0;
  let cost = 0;
  const byProduct: Record<string, { name: string; unitsSold: number; revenue: number; cost: number }> = {};

  for (const item of items) {
    const lineRevenue = Number(item.lineTotal);
    const lineCost = Number(item.product.purchasePrice) * item.quantity;
    revenue += lineRevenue;
    cost += lineCost;

    const key = item.productId;
    if (!byProduct[key]) {
      byProduct[key] = { name: item.product.modelName, unitsSold: 0, revenue: 0, cost: 0 };
    }
    byProduct[key].unitsSold += item.quantity;
    byProduct[key].revenue += lineRevenue;
    byProduct[key].cost += lineCost;
  }

  return {
    from: range.from,
    to: range.to,
    totalRevenue: revenue,
    totalCost: cost,
    grossProfit: revenue - cost,
    marginPercent: revenue > 0 ? ((revenue - cost) / revenue) * 100 : 0,
    byProduct: Object.values(byProduct)
      .map((p) => ({ ...p, profit: p.revenue - p.cost }))
      .sort((a, b) => b.profit - a.profit),
  };
}

// ------------------------------------------------------------------
// 5. Loss report — value lost to damaged/returned stock
// ------------------------------------------------------------------
export async function lossReport(from?: Date, to?: Date) {
  const range = from && to ? { from, to } : defaultRange(30);

  const movements = await prisma.stockMovement.findMany({
    where: {
      createdAt: { gte: range.from, lte: range.to },
      type: { in: [StockMovementType.DAMAGED, StockMovementType.RETURNED] },
    },
    include: { product: true },
  });

  const totalLossValue = movements.reduce(
    (sum, m) => sum + Math.abs(m.quantity) * Number(m.product.purchasePrice),
    0
  );

  return { from: range.from, to: range.to, totalLossValue, movements };
}

// ------------------------------------------------------------------
// 6. Inventory report — current stock valuation
// ------------------------------------------------------------------
export async function inventoryReport() {
  const products = await prisma.product.findMany({
    where: { isActive: true },
    include: { brand: true, category: true },
    orderBy: { quantity: "asc" },
  });

  const totalUnits = products.reduce((sum, p) => sum + p.quantity, 0);
  const totalCostValue = products.reduce((sum, p) => sum + p.quantity * Number(p.purchasePrice), 0);
  const totalRetailValue = products.reduce((sum, p) => sum + p.quantity * Number(p.sellingPrice), 0);

  return { totalUnits, totalCostValue, totalRetailValue, products };
}

// ------------------------------------------------------------------
// 7. Dead stock report — no sale in N days, still in stock
// ------------------------------------------------------------------
export async function deadStockReport(daysThreshold = 60) {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - daysThreshold);

  const candidates = await prisma.product.findMany({
    where: { isActive: true, quantity: { gt: 0 } },
    include: { brand: true, category: true },
  });

  const recentSaleProductIds = new Set(
    (
      await prisma.stockMovement.findMany({
        where: { type: StockMovementType.SALE_OUT, createdAt: { gte: cutoff } },
        select: { productId: true },
        distinct: ["productId"],
      })
    ).map((m) => m.productId)
  );

  const deadStock = candidates.filter((p) => !recentSaleProductIds.has(p.id));
  const tiedUpValue = deadStock.reduce((sum, p) => sum + p.quantity * Number(p.purchasePrice), 0);

  return { daysThreshold, count: deadStock.length, tiedUpValue, products: deadStock };
}

// ------------------------------------------------------------------
// 8 & 9. Top / least selling products
// ------------------------------------------------------------------
export async function topSellingProducts(from?: Date, to?: Date, limit = 10) {
  return sellingRanking(from, to, limit, "desc");
}

export async function leastSellingProducts(from?: Date, to?: Date, limit = 10) {
  return sellingRanking(from, to, limit, "asc");
}

async function sellingRanking(from: Date | undefined, to: Date | undefined, limit: number, dir: "asc" | "desc") {
  const range = from && to ? { from, to } : defaultRange(30);

  const grouped = await prisma.invoiceItem.groupBy({
    by: ["productId"],
    where: { invoice: { createdAt: { gte: range.from, lte: range.to }, ...notCancelled } },
    _sum: { quantity: true, lineTotal: true },
    orderBy: { _sum: { quantity: dir } },
    take: limit,
  });

  const products = await prisma.product.findMany({ where: { id: { in: grouped.map((g) => g.productId) } } });

  return grouped.map((g) => ({
    product: products.find((p) => p.id === g.productId),
    unitsSold: g._sum.quantity || 0,
    revenue: Number(g._sum.lineTotal || 0),
  }));
}

// ------------------------------------------------------------------
// 10. Employee sales report
// ------------------------------------------------------------------
export async function employeeSalesReport(from?: Date, to?: Date) {
  const range = from && to ? { from, to } : defaultRange(30);

  const grouped = await prisma.invoice.groupBy({
    by: ["cashierId"],
    where: { createdAt: { gte: range.from, lte: range.to }, ...notCancelled },
    _sum: { grandTotal: true },
    _count: true,
    orderBy: { _sum: { grandTotal: "desc" } },
  });

  const users = await prisma.user.findMany({ where: { id: { in: grouped.map((g) => g.cashierId) } } });

  return grouped.map((g) => ({
    cashier: users.find((u) => u.id === g.cashierId),
    invoiceCount: g._count,
    totalSales: Number(g._sum.grandTotal || 0),
  }));
}

// ------------------------------------------------------------------
// 11. Payment mode report
// ------------------------------------------------------------------
export async function paymentModeReport(from?: Date, to?: Date) {
  const range = from && to ? { from, to } : defaultRange(30);

  const grouped = await prisma.invoice.groupBy({
    by: ["paymentMode"],
    where: { createdAt: { gte: range.from, lte: range.to }, ...notCancelled },
    _sum: { grandTotal: true },
    _count: true,
  });

  return grouped.map((g) => ({
    paymentMode: g.paymentMode,
    invoiceCount: g._count,
    totalAmount: Number(g._sum.grandTotal || 0),
  }));
}
