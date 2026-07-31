import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import * as purchaseService from "../services/purchase.service";

const itemSchema = z.object({
  productId: z.string().uuid(),
  quantity: z.number().int().positive(),
  unitCost: z.number().min(0),
});

const createSchema = z.object({
  supplierId: z.string().uuid(),
  billNumber: z.string().optional(),
  items: z.array(itemSchema).min(1),
  paidAmount: z.number().min(0).default(0),
});

export async function createHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const parsed = createSchema.parse(req.body);
    const po = await purchaseService.createPurchaseOrder({
      ...parsed,
      userId: req.user!.sub,
    });
    res.status(201).json(po);
  } catch (err) {
    next(err);
  }
}

export async function listHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { supplierId, page, pageSize } = req.query;
    const result = await purchaseService.listPurchaseOrders({
      supplierId: supplierId as string,
      page: page ? parseInt(page as string, 10) : undefined,
      pageSize: pageSize ? parseInt(pageSize as string, 10) : undefined,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function getHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await purchaseService.getPurchaseOrderById(req.params.id));
  } catch (err) {
    next(err);
  }
}

const paymentSchema = z.object({ amount: z.number().positive() });

export async function paymentHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { amount } = paymentSchema.parse(req.body);
    res.json(await purchaseService.recordPayment(req.params.id, amount));
  } catch (err) {
    next(err);
  }
}