import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  const value = process.env.OTP_SECRET;
  if (!value) {
    if (process.env.NODE_ENV === "production") throw new Error("Server configuration error: OTP_SECRET is missing.");
    return "msu-store-dev-only-secret";
  }
  return value;
}

export function hashSecret(value: string): string {
  return createHmac("sha256", secret()).update(value).digest("hex");
}

export function verifySecret(value: string, hash: string): boolean {
  try {
    const a = Buffer.from(hashSecret(value), "hex");
    const b = Buffer.from(hash, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
