import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import * as catalogService from "../services/catalog.service";

const nameSchema = z.object({ name: z.string().min(1) });

export async function listBrandsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await catalogService.listBrands());
  } catch (err) {
    next(err);
  }
}

export async function createBrandHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { name } = nameSchema.parse(req.body);
    res.status(201).json(await catalogService.createBrand(name));
  } catch (err) {
    next(err);
  }
}

export async function deleteBrandHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await catalogService.deleteBrand(req.params.id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function listCategoriesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await catalogService.listCategories());
  } catch (err) {
    next(err);
  }
}

export async function createCategoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { name } = nameSchema.parse(req.body);
    res.status(201).json(await catalogService.createCategory(name));
  } catch (err) {
    next(err);
  }
}

export async function deleteCategoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await catalogService.deleteCategory(req.params.id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

const supplierSchema = z.object({
  name: z.string().min(1),
  contactPerson: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  gstNumber: z.string().optional(),
  address: z.string().optional(),
});

export async function listSuppliersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await catalogService.listSuppliers());
  } catch (err) {
    next(err);
  }
}

export async function createSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = supplierSchema.parse(req.body);
    res.status(201).json(await catalogService.createSupplier(data));
  } catch (err) {
    next(err);
  }
}

export async function deleteSupplierHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await catalogService.deleteSupplier(req.params.id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}