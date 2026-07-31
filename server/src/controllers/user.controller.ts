import { Request, Response, NextFunction } from "express";
import { z } from "zod";
import * as userService from "../services/user.service";

export async function listUsersHandler(req: Request, res: Response, next: NextFunction) {
  try {
    res.json(await userService.listUsers());
  } catch (err) {
    next(err);
  }
}

const createUserSchema = z.object({
  name: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6),
  role: z.enum(["OWNER", "MANAGER", "CASHIER"]),
});

export async function createUserHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const data = createUserSchema.parse(req.body);
    const user = await userService.createUser(data);
    res.status(201).json(user);
  } catch (err) {
    next(err);
  }
}

const setActiveSchema = z.object({
  isActive: z.boolean(),
});

export async function setActiveHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { isActive } = setActiveSchema.parse(req.body);
    const user = await userService.setUserActive(req.params.id, isActive, req.user!.sub);
    res.json(user);
  } catch (err) {
    next(err);
  }
}

const resetPasswordSchema = z.object({
  newPassword: z.string().min(6),
});

export async function resetPasswordHandler(req: Request, res: Response, next: NextFunction) {
  try {
    const { newPassword } = resetPasswordSchema.parse(req.body);
    await userService.resetPassword(req.params.id, newPassword);
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
}