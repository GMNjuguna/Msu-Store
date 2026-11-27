import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

function secret(): string {
  return process.env.OTP_SECRET || "msu-store-local-otp-secret";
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
