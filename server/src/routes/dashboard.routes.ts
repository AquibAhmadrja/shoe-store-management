import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { anyRole, ownerOrManager } from "../middleware/authorize";
import {
  dashboardSummaryHandler,
  salesTrendHandler,
  paymentModeHandler,
} from "../controllers/dashboard.controller";

const router = Router();
router.use(authenticate);

router.get("/", ownerOrManager, dashboardSummaryHandler);
router.get("/sales", ownerOrManager, salesTrendHandler);
router.get("/payment-mode", ownerOrManager, paymentModeHandler);

export default router;
