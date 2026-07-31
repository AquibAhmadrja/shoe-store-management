import { Role } from "@prisma/client";
import { prisma } from "../config/prisma";
import { ApiError } from "../middleware/errorHandler";
import { hashPassword } from "./auth.service";

export async function listUsers() {
  return prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      role: true,
      isActive: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createUser(data: {
  name: string;
  email: string;
  phone?: string;
  password: string;
  role: Role;
}) {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    throw new ApiError(409, "A user with this email already exists");
  }

  const passwordHash = await hashPassword(data.password);

  const user = await prisma.user.create({
    data: {
      name: data.name,
      email: data.email,
      phone: data.phone,
      passwordHash,
      role: data.role,
    },
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    isActive: user.isActive,
  };
}

export async function setUserActive(id: string, isActive: boolean, requestingUserId: string) {
  if (id === requestingUserId && !isActive) {
    throw new ApiError(400, "You cannot deactivate your own account");
  }

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) throw new ApiError(404, "User not found");

  if (user.role === Role.OWNER && !isActive) {
    // Prevent locking the store out entirely if this were the last Owner.
    const activeOwners = await prisma.user.count({ where: { role: Role.OWNER, isActive: true } });
    if (activeOwners <= 1) {
      throw new ApiError(400, "Cannot deactivate the last active Owner account");
    }
  }

  return prisma.user.update({ where: { id }, data: { isActive } });
}

export async function resetPassword(id: string, newPassword: string) {
  const passwordHash = await hashPassword(newPassword);
  return prisma.user.update({ where: { id }, data: { passwordHash } });
}