import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";

/** TOKEN_PEPPER → SESSION_SECRET; production fails closed without either. */
function tokenPepper(): string {
  const pepper = process.env.TOKEN_PEPPER || process.env.SESSION_SECRET;
  if (pepper) return pepper;
  if (process.env.NODE_ENV === "production") {
    throw new Error("TOKEN_PEPPER or SESSION_SECRET required in production");
  }
  return "dev";
}

export function hashToken(token: string): string {
  return createHash("sha256").update(`${tokenPepper()}|${token}`).digest("hex");
}

export function newToken(): string {
  return randomBytes(16).toString("base64url");
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string,
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}
