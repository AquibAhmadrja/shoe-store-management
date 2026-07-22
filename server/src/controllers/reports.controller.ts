import { Request, Response, NextFunction } from "express";
import * as reportsService from "../services/reports.service";

function parseRange(req: Request): { from?: Date; to?: Date } {
  const { from, to } = req.query;
  const fromDate = from ? new Date(from as string) : undefined;

  // A date-only string like "2026-07-16" parses to midnight UTC — the very
  // START of that day. Left as-is, a "to" date would exclude every sale made
  // later that same day. Push it to the end of the day so the whole day is
  // actually included in the range.
  let toDate: Date | undefined;
  if (to) {
    toDate = new Date(to as string);
    toDate.setUTCHours(23, 59, 59, 999);
  }

  return { from: fromDate, to: toDate };
}

const VALID_PERIODS = ["daily", "weekly", "monthly", "yearly"] as const;

export async function salesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const periodParam = (req.query.period as string) || "daily";
    if (!VALID_PERIODS.includes(periodParam as any)) {
      return res.status(400).json({ error: `period must be one of: ${VALID_PERIODS.join(", ")}` });
    }
    const period = periodParam as reportsService.SalesPeriod;
    const { from, to } = parseRange(req);
    const data = await reportsService.salesReport(period, from, to);
    res.json(data);
  } catch (err) {
    next(err);
  }
}

export async function gstHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    res.json(await reportsService.gstReport(from, to));
  } catch (err) {
    next(err);
  }
}

export async function purchaseHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    res.json(await reportsService.purchaseReport(from, to));
  } catch (err) {
    next(err);
  }
}

export async function profitHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    res.json(await reportsService.profitReport(from, to));
  } catch (err) {
    next(err);
  }
}

export async function lossHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    res.json(await reportsService.lossReport(from, to));
  } catch (err) {
    next(err);
  }
}

export async function inventoryHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await reportsService.inventoryReport());
  } catch (err) {
    next(err);
  }
}

export async function deadStockHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const days = req.query.days ? parseInt(req.query.days as string, 10) : undefined;
    res.json(await reportsService.deadStockReport(days));
  } catch (err) {
    next(err);
  }
}

export async function topSellingHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
    res.json(await reportsService.topSellingProducts(from, to, limit));
  } catch (err) {
    next(err);
  }
}

export async function leastSellingHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : undefined;
    res.json(await reportsService.leastSellingProducts(from, to, limit));
  } catch (err) {
    next(err);
  }
}

export async function employeeSalesHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    res.json(await reportsService.employeeSalesReport(from, to));
  } catch (err) {
    next(err);
  }
}

export async function paymentModeHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { from, to } = parseRange(req);
    res.json(await reportsService.paymentModeReport(from, to));
  } catch (err) {
    next(err);
  }
}