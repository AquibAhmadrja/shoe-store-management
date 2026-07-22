import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { ownerOrManager } from "../middleware/authorize";
import {
  salesHandler,
  gstHandler,
  purchaseHandler,
  profitHandler,
  lossHandler,
  inventoryHandler,
  deadStockHandler,
  topSellingHandler,
  leastSellingHandler,
  employeeSalesHandler,
  paymentModeHandler,
} from "../controllers/reports.controller";

const router = Router();

router.use(authenticate, ownerOrManager);

// Covers: Daily/Weekly/Monthly/Yearly Sales via ?period=
router.get("/sales", salesHandler);
router.get("/gst", gstHandler);
router.get("/purchases", purchaseHandler);
router.get("/profit", profitHandler);
router.get("/loss", lossHandler);
router.get("/inventory", inventoryHandler);
router.get("/dead-stock", deadStockHandler);
router.get("/top-selling", topSellingHandler);
router.get("/least-selling", leastSellingHandler);
router.get("/employee-sales", employeeSalesHandler);
router.get("/payment-mode", paymentModeHandler);

export default router;
