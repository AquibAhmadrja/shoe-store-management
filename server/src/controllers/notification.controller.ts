import { Request, Response, NextFunction } from "express";
import { getNotifications } from "../services/notification.service";

export async function listNotificationsHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const notifications = await getNotifications();
    res.json({
      notifications,
      counts: {
        critical: notifications.filter((n) => n.severity === "critical").length,
        warning: notifications.filter((n) => n.severity === "warning").length,
        info: notifications.filter((n) => n.severity === "info").length,
      },
    });
  } catch (err) {
    next(err);
  }
}