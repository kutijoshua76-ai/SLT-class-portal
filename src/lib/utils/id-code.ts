import crypto from "node:crypto";

export function generateUniqueIdCode(): string {
  const randomPart = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `EKSU-SLT-GEO-${randomPart}`;
}
