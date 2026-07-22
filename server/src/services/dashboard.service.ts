import { prisma } from "../config/prisma";
import { InvoiceStatus } from "@prisma/client";

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfMonth(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export async function getDashboardSummary() {
  const today = startOfToday();
  const monthStart = startOfMonth();
  const notCancelled = { status: { not: InvoiceStatus.CANCELLED } };

  const [
    todayAgg,
    monthAgg,
    totalProducts,
    activeProducts,
    lowStockProducts,
    recentBills,
    topProductsRaw,
  ] = await Promise.all([
    prisma.invoice.aggregate({
      where: { createdAt: { gte: today }, ...notCancelled },
      _sum: { grandTotal: true },
      _count: true,
    }),
    prisma.invoice.aggregate({
      where: { createdAt: { gte: monthStart }, ...notCancelled },
      _sum: { grandTotal: true },
      _count: true,
    }),
    prisma.product.count(),
    prisma.product.findMany({
      where: { isActive: true },
      select: { quantity: true, sellingPrice: true, purchasePrice: true, lowStockThreshold: true },
    }),
    prisma.product.findMany({
      where: { isActive: true },
      orderBy: { quantity: "asc" },
    }).then((all) => all.filter((p) => p.quantity <= p.lowStockThreshold).slice(0, 20)),
    prisma.invoice.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { customer: true, cashier: { select: { name: true } } },
    }),
    prisma.invoiceItem.groupBy({
      by: ["productId"],
      where: { invoice: { createdAt: { gte: monthStart }, ...notCancelled } },
      _sum: { quantity: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);

  const retailValue = activeProducts.reduce((sum, p) => sum + p.quantity * Number(p.sellingPrice), 0);
  const costValue = activeProducts.reduce((sum, p) => sum + p.quantity * Number(p.purchasePrice), 0);

  const topProductIds = topProductsRaw.map((r) => r.productId);
  const topProductDetails = await prisma.product.findMany({ where: { id: { in: topProductIds } } });
  const topSellingProducts = topProductsRaw.map((r) => ({
    product: topProductDetails.find((p) => p.id === r.productId),
    unitsSold: r._sum.quantity || 0,
  }));

  // Purchase orders with an outstanding balance (paidAmount < totalAmount).
  // Computed in JS since Prisma can't compare two columns in a `where` filter.
  const allPurchaseOrders = await prisma.purchaseOrder.findMany({ include: { supplier: true } });
  const pendingPurchasePayments = allPurchaseOrders.filter(
    (po) => Number(po.paidAmount) < Number(po.totalAmount)
  );

  return {
    todaySales: Number(todayAgg._sum.grandTotal || 0),
    todayInvoiceCount: todayAgg._count,
    monthSales: Number(monthAgg._sum.grandTotal || 0),
    monthInvoiceCount: monthAgg._count,
    totalProducts,
    totalInventoryRetailValue: retailValue,
    totalInventoryCostValue: costValue,
    lowStockProducts,
    lowStockCount: lowStockProducts.length,
    recentBills,
    topSellingProducts,
    pendingPurchasePayments: pendingPurchasePayments.slice(0, 10),
    pendingPurchasePaymentsCount: pendingPurchasePayments.length,
  };
}
