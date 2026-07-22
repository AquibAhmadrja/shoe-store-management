import { prisma } from "../config/prisma";

/**
 * Generates a sequential invoice number like INV-20260716-0001.
 * Sequence resets daily. Uses a count of today's invoices as the
 * sequence source — safe under the transaction that creates the invoice
 * because it runs inside the same DB transaction as the insert.
 */
export async function nextInvoiceNumber(tx: typeof prisma): Promise<string> {
  const now = new Date();
  const datePart = now.toISOString().slice(0, 10).replace(/-/g, "");

  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const endOfDay = new Date(startOfDay);
  endOfDay.setDate(endOfDay.getDate() + 1);

  const countToday = await tx.invoice.count({
    where: { createdAt: { gte: startOfDay, lt: endOfDay } },
  });

  const seq = String(countToday + 1).padStart(4, "0");
  return `INV-${datePart}-${seq}`;
}
