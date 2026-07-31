import { Router } from "express";
import { authenticate } from "../middleware/authenticate";
import { ownerOrManager } from "../middleware/authorize";
import { listNotificationsHandler } from "../controllers/notification.controller";

const router = Router();

router.use(authenticate, ownerOrManager);
router.get("/", listNotificationsHandler);

export default router;