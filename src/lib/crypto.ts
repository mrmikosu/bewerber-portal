import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";

export function hashToken(token: string): string {
  const pepper = process.env.SESSION_SECRET ?? "dev";
  return createHash("sha256").update(`${pepper}|${token}`).digest("hex");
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
