import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import * as productService from "../services/product.service";
import { generateBarcodePng, generateInternalBarcodeValue } from "../utils/barcode";

export async function listHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { search, brandId, categoryId, lowStockOnly, page, pageSize } = req.query;
    const result = await productService.listProducts({
      search: search as string,
      brandId: brandId as string,
      categoryId: categoryId as string,
      lowStockOnly: lowStockOnly === "true",
      page: page ? parseInt(page as string, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getByBarcodeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await productService.getProductByBarcode(req.params.barcode);
    res.json(product);
  } catch (err) {
    next(err);
  }
}

const createSchema = z.object({
  productCode: z.string().min(1),
  barcode: z.string().min(1).optional(), // if omitted, one is generated
  brandId: z.string().uuid(),
  categoryId: z.string().uuid(),
  modelName: z.string().min(1),
  gender: z.enum(["MEN", "WOMEN", "UNISEX", "KIDS"]),
  size: z.string().min(1),
  color: z.string().min(1),
  material: z.string().optional(),
  purchasePrice: z.number().positive(),
  sellingPrice: z.number().positive(),
  gstPercent: z.number().min(0).max(28).default(12),
  maxDiscountPercent: z.number().min(0).max(100).default(0),
  supplierId: z.string().uuid().optional(),
  rackNumber: z.string().optional(),
  shelfNumber: z.string().optional(),
  boxNumber: z.string().optional(),
  quantity: z.number().int().min(0).default(0),
  lowStockThreshold: z.number().int().min(0).default(3),
});

export async function createHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createSchema.parse(req.body);
    const isGenerated = !parsed.barcode;
    const barcode = parsed.barcode || generateInternalBarcodeValue();

    const product = await productService.createProduct({
      ...parsed,
      barcode,
      isBarcodeGenerated: isGenerated,
    });
    res.status(201).json(product);
  } catch (err) {
    next(err);
  }
}

export async function updateHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const product = await productService.updateProduct(req.params.id, req.body, req.user!.role);
    res.json(product);
  } catch (err) {
    next(err);
  }
}

export async function deleteHandler(req: Request, res: Response, next: NextFunction) {
  try {
    await productService.deleteProduct(req.params.id);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}

export async function barcodeImageHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const png = await generateBarcodePng(req.params.barcode);
    res.setHeader("Content-Type", "image/png");
    res.send(png);
  } catch (err) {
    next(err);
  }
}