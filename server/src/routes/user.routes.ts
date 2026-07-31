import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { ownerOnly } from "../middleware/authorize";
import {
  listUsersHandler,
  createUserHandler,
  setActiveHandler,
  resetPasswordHandler,
} from "../controllers/user.controller";

const router = Router();

// Managing employee accounts is an Owner-only capability per the spec.
router.use(authenticate, ownerOnly);

router.get("/", listUsersHandler);
router.post("/", createUserHandler);
router.patch("/:id/active", setActiveHandler);
router.post("/:id/reset-password", resetPasswordHandler);

export default router;