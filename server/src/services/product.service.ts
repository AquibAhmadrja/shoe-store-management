import { prisma } from "../config/prisma";
import { ApiError } from "../middleware/errorHandler";
import { StockMovementType } from "@prisma/client";

export async function listProducts(params: {
  search?: string;
  brandId?: string;
  categoryId?: string;
  lowStockOnly?: boolean;
  page?: number;
  pageSize?: number;
}) {
  const { search, brandId, categoryId, lowStockOnly, page = 1, pageSize = 25 } = params;

  const where: any = { isActive: true };
  if (brandId) where.brandId = brandId;
  if (categoryId) where.categoryId = categoryId;
  if (search) {
    where.OR = [
      { barcode: { equals: search } },
      { productCode: { contains: search, mode: "insensitive" } },
      { modelName: { contains: search, mode: "insensitive" } },
      { color: { contains: search, mode: "insensitive" } },
      { size: { contains: search, mode: "insensitive" } },
      { rackNumber: { contains: search, mode: "insensitive" } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.product.findMany({
      where,
      include: { brand: true, category: true, supplier: true },
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.product.count({ where }),
  ]);

  const filtered = lowStockOnly ? items.filter((p) => p.quantity <= p.lowStockThreshold) : items;

  return { items: filtered, total, page, pageSize };
}

export async function getProductByBarcode(barcode: string) {
  const product = await prisma.product.findUnique({ where: { barcode } });
  if (!product) throw new ApiError(404, "Product not found for this barcode");
  return product;
}

export async function createProduct(data: any) {
  return prisma.product.create({ data });
}

export async function updateProduct(id: string, data: any, userRole: string) {
  // Cashiers can never reach this (blocked at route level), but double-guard
  // price changes for Managers per the spec ("Cannot: Change selling price").
  if (userRole === "MANAGER" && data.sellingPrice !== undefined) {
    throw new ApiError(403, "Managers cannot change selling price");
  }
  return prisma.product.update({ where: { id }, data });
}

export async function deleteProduct(id: string) {
  // Soft delete only — owners can deactivate, hard delete is never exposed
  return prisma.product.update({ where: { id }, data: { isActive: false } });
}

export async function adjustStock(
  productId: string,
  quantityDelta: number,
  type: StockMovementType,
  userId: string,
  reason?: string
) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id: productId } });
    if (!product) throw new ApiError(404, "Product not found");

    const newQty = product.quantity + quantityDelta;
    if (newQty < 0) throw new ApiError(400, "Insufficient stock for this operation");

    await tx.product.update({ where: { id: productId }, data: { quantity: newQty } });

    return tx.stockMovement.create({
      data: { productId, quantity: quantityDelta, type, userId, reason },
    });
  });
}
