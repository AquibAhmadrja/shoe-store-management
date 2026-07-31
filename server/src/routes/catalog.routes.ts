import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { ownerOrManager, ownerOnly } from "../middleware/authorize";
import {
  listBrandsHandler,
  createBrandHandler,
  deleteBrandHandler,
  listCategoriesHandler,
  createCategoryHandler,
  deleteCategoryHandler,
  listSuppliersHandler,
  createSupplierHandler,
  deleteSupplierHandler,
} from "../controllers/catalog.controller";

const router = Router();

router.use(authenticate, ownerOrManager);

router.get("/brands", listBrandsHandler);
router.post("/brands", createBrandHandler);
router.delete("/brands/:id", ownerOnly, deleteBrandHandler);

router.get("/categories", listCategoriesHandler);
router.post("/categories", createCategoryHandler);
router.delete("/categories/:id", ownerOnly, deleteCategoryHandler);

router.get("/suppliers", listSuppliersHandler);
router.post("/suppliers", createSupplierHandler);
router.delete("/suppliers/:id", ownerOnly, deleteSupplierHandler);

export default router;