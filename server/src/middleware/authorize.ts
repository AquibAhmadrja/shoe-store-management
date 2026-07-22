import { Request, Response, NextFunction } from "express";
import { Role } from "@prisma/client";

/**
 * Restrict a route to one or more roles.
 * Usage: router.delete('/products/:id', authenticate, authorize('OWNER'), handler)
 */
export function authorize(...allowedRoles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Not authenticated" });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Forbidden: requires one of [${allowedRoles.join(", ")}], but user has role ${req.user.role}`,
      });
    }

    next();
  };
}

// Convenience presets matching the spec's permission table
export const ownerOnly = authorize(Role.OWNER);
export const ownerOrManager = authorize(Role.OWNER, Role.MANAGER);
export const anyRole = authorize(Role.OWNER, Role.MANAGER, Role.CASHIER);
