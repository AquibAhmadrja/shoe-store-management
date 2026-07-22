import * as jwt from "jsonwebtoken";
import { Role } from "@prisma/client";

export interface AccessTokenPayload {
  sub: string; // user id
  role: Role;
  name: string;
}

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET as jwt.Secret;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET as jwt.Secret;

if (!ACCESS_SECRET || !REFRESH_SECRET) {
  throw new Error(
    "JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be set in the environment"
  );
}

export function signAccessToken(payload: AccessTokenPayload): string {
  const options: jwt.SignOptions = {
    expiresIn: (process.env.JWT_ACCESS_EXPIRES_IN || "15m") as jwt.SignOptions["expiresIn"],
  };

  return jwt.sign(payload, ACCESS_SECRET as jwt.Secret, options);
}

export function signRefreshToken(userId: string): string {
  const options: jwt.SignOptions = {
    expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN || "7d") as jwt.SignOptions["expiresIn"],
  };

  return jwt.sign({ sub: userId }, REFRESH_SECRET as jwt.Secret, options);
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, ACCESS_SECRET) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): { sub: string } {
  return jwt.verify(token, REFRESH_SECRET) as { sub: string };
}
