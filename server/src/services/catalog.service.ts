import { prisma } from "../config/prisma";

// -------- Brands --------
export async function listBrands() {
  return prisma.brand.findMany({ orderBy: { name: "asc" } });
}

export async function createBrand(name: string) {
  return prisma.brand.create({ data: { name } });
}

// -------- Categories --------
export async function listCategories() {
  return prisma.category.findMany({ orderBy: { name: "asc" } });
}

export async function createCategory(name: string) {
  return prisma.category.create({ data: { name } });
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
