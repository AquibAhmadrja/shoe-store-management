import { prisma } from "../config/prisma";
import { InvoiceStatus } from "@prisma/client";

export type NotificationType = "OUT_OF_STOCK" | "LOW_STOCK" | "NEW_STOCK" | "DAILY_SUMMARY";
export type NotificationSeverity = "critical" | "warning" | "info";

export interface Notification {
  id: string;
  type: NotificationType;
  severity: NotificationSeverity;
  title: string;
  message: string;
  createdAt: Date;
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function getNotifications(): Promise<Notification[]> {
  const notifications: Notification[] = [];

  // ---- Out of stock ----
  const outOfStock = await prisma.product.findMany({
    where: { isActive: true, quantity: 0 },
    orderBy: { updatedAt: "desc" },
    take: 20,
  });
  for (const p of outOfStock) {
    notifications.push({
      id: `oos-${p.id}`,
      type: "OUT_OF_STOCK",
      severity: "critical",
      title: "Out of stock",
      message: `${p.modelName} (${p.size}/${p.color}) is completely out of stock.`,
      createdAt: p.updatedAt,
    });
  }

  // ---- Low stock (in stock but at/under threshold) ----
  const lowStockCandidates = await prisma.product.findMany({
    where: { isActive: true, quantity: { gt: 0 } },
    orderBy: { updatedAt: "desc" },
  });
  const lowStock = lowStockCandidates.filter((p) => p.quantity <= p.lowStockThreshold).slice(0, 20);
  for (const p of lowStock) {
    notifications.push({
      id: `low-${p.id}`,
      type: "LOW_STOCK",
      severity: "warning",
      title: "Low stock",
      message: `${p.modelName} (${p.size}/${p.color}) is down to ${p.quantity} unit(s) — reorder threshold is ${p.lowStockThreshold}.`,
      createdAt: p.updatedAt,
    });
  }

  // ---- New stock arrivals (purchase orders in the last 48 hours) ----
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000);
  const recentPurchases = await prisma.purchaseOrder.findMany({
    where: { createdAt: { gte: since } },
    include: { supplier: true, items: { include: { product: true } } },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  for (const po of recentPurchases) {
    const totalUnits = po.items.reduce((sum, i) => sum + i.quantity, 0);
    notifications.push({
      id: `stock-${po.id}`,
      type: "NEW_STOCK",
      severity: "info",
      title: "New stock arrived",
      message: `${totalUnits} unit(s) across ${po.items.length} product(s) received from ${po.supplier.name}${
        po.billNumber ? ` (Bill ${po.billNumber})` : ""
      }.`,
      createdAt: po.createdAt,
    });
  }

  // ---- Daily sales summary (today so far) ----
  const todayAgg = await prisma.invoice.aggregate({
    where: { createdAt: { gte: startOfToday() }, status: { not: InvoiceStatus.CANCELLED } },
    _sum: { grandTotal: true },
    _count: true,
  });
  notifications.push({
    id: `daily-summary-${startOfToday().toISOString().slice(0, 10)}`,
    type: "DAILY_SUMMARY",
    severity: "info",
    title: "Today's sales so far",
    message: `₹${Number(todayAgg._sum.grandTotal || 0).toFixed(2)} across ${todayAgg._count} bill(s) today.`,
    createdAt: new Date(),
  });

  return notifications.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}