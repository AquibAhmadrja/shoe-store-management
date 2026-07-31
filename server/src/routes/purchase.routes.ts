import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { ownerOrManager, ownerOnly } from "../middleware/authorize";
import { createHandler, listHandler, getHandler, paymentHandler } from "../controllers/purchase.controller";

const router = Router();

router.use(authenticate, ownerOrManager);

router.post("/", createHandler);
router.get("/", listHandler);
router.get("/:id", getHandler);

// Recording a payment against a supplier bill is financial — Owner only.
router.post("/:id/payment", ownerOnly, paymentHandler);

export default router;