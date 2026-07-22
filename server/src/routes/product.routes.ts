import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { anyRole, ownerOnly, ownerOrManager } from "../middleware/authorize";
import {
  listHandler,
  getByBarcodeHandler,
  createHandler,
  updateHandler,
  deleteHandler,
  barcodeImageHandler,
} from "../controllers/product.controller";

const router = Router();

router.use(authenticate);

// All roles can search/scan products (Cashiers need this to bill)
router.get("/", anyRole, listHandler);
router.get("/barcode/:barcode", anyRole, getByBarcodeHandler);
router.get("/barcode/:barcode/image", anyRole, barcodeImageHandler);

// Owner + Manager can add stock / create products
router.post("/", ownerOrManager, createHandler);

// Update: price changes restricted to Owner (enforced again in service layer)
router.patch("/:id", ownerOrManager, updateHandler);

// Only Owner can delete (soft-delete/deactivate)
router.delete("/:id", ownerOnly, deleteHandler);

export default router;
