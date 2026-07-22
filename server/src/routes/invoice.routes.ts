import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { anyRole, ownerOrManager } from "../middleware/authorize";
import {
  createInvoiceHandler,
  getInvoiceHandler,
  listInvoicesHandler,
  invoicePdfHandler,
  cancelInvoiceHandler,
} from "../controllers/invoice.controller";

const router = Router();

router.use(authenticate);

// Cashiers create bills — that's their core job
router.post("/", anyRole, createInvoiceHandler);

// Anyone can view/print a bill they have the id for (receipt reprint)
router.get("/:id", anyRole, getInvoiceHandler);
router.get("/:id/pdf", anyRole, invoicePdfHandler);

// Listing all invoices (for reports) is Owner/Manager territory
router.get("/", ownerOrManager, listInvoicesHandler);

// Cancelling a sale (refund/mistake) requires Owner or Manager approval
router.post("/:id/cancel", ownerOrManager, cancelInvoiceHandler);

export default router;
