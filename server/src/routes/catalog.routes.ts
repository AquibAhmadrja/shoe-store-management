import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { ownerOrManager } from "../middleware/authorize";
import {
  listBrandsHandler,
  createBrandHandler,
  listCategoriesHandler,
  createCategoryHandler,
  listSuppliersHandler,
  createSupplierHandler,
} from "../controllers/catalog.controller";

const router = Router();

router.use(authenticate, ownerOrManager);

router.get("/brands", listBrandsHandler);
router.post("/brands", createBrandHandler);

router.get("/categories", listCategoriesHandler);
router.post("/categories", createCategoryHandler);

router.get("/suppliers", listSuppliersHandler);
router.post("/suppliers", createSupplierHandler);

export default router;
