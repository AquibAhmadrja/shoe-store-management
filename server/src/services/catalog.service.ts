import { prisma } from "../config/prisma";
import { ApiError } from "../middleware/errorHandler";

// -------- Brands --------
export async function listBrands() {
  return prisma.brand.findMany({ orderBy: { name: "asc" } });
}

export async function createBrand(name: string) {
  return prisma.brand.create({ data: { name } });
}

export async function deleteBrand(id: string) {
  const inUse = await prisma.product.count({ where: { brandId: id } });
  if (inUse > 0) {
    throw new ApiError(
      409,
      `Cannot delete this brand — ${inUse} product(s) still use it. Reassign or delete those products first.`
    );
  }
  return prisma.brand.delete({ where: { id } });
}

// -------- Categories --------
export async function listCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" } });
}

export async function createCategory(name: string) {
  return prisma.category.create({ data: { name } });
}

export async function deleteCategory(id: string) {
  const inUse = await prisma.product.count({ where: { categoryId: id } });
  if (inUse > 0) {
    throw new ApiError(
      409,
      `Cannot delete this category — ${inUse} product(s) still use it. Reassign or delete those products first.`
    );
  }
  return prisma.category.delete({ where: { id } });
}

// -------- Suppliers --------
export async function listSuppliers() {
  return prisma.supplier.findMany({ orderBy: { name: "asc" } });
}

export async function createSupplier(data: {
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  gstNumber?: string;
  address?: string;
}) {
  return prisma.supplier.create({ data });
}

export async function deleteSupplier(id: string) {
  const inUse = await prisma.product.count({ where: { supplierId: id } });
  if (inUse > 0) {
    throw new ApiError(
      409,
      `Cannot delete this supplier — ${inUse} product(s) still reference it. Reassign those products first.`
    );
  }
  return prisma.supplier.delete({ where: { id } });
}