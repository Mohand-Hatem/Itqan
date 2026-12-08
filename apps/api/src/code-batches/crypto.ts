import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import process from "node:process";
import { BadRequestException } from "@nestjs/common";

export const CROCKFORD_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export interface GeneratedCode {
  raw: string;
  formatted: string;
  prefix: string;
}

/**
 * Generates a 60-bit cryptographically secure Crockford Base32 access code.
 * Formatted as XXXX-XXXX-XXXX.
 */
export function generateCrockfordCode(): GeneratedCode {
  const buf = randomBytes(8);
  let value = buf.readBigUInt64BE(0) & 0x0fff_ffff_ffff_ffffn;

  let raw = "";
  for (let i = 0; i < 12; i++) {
    const index = Number(value & 0x1fn);
    raw = CROCKFORD_ALPHABET[index] + raw;
    value >>= 5n;
  }

  const formatted = `${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}`;
  const prefix = raw.slice(0, 4);

  return { raw, formatted, prefix };
}

/**
 * Normalizes user-entered access code:
 * - Strips hyphens and whitespace
 * - Converts to uppercase
 * - Maps visual aliases: 'O' -> '0', 'I'/'L' -> '1'
 * - Validates length (12) and allowed Crockford Base32 characters
 */
export function normalizeAccessCode(input: string): string {
  const cleaned = input
    .replace(/[-\s]/g, "")
    .toUpperCase()
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");

  if (!/^[0-9A-HJKMNP-TV-Z]{12}$/.test(cleaned)) {
    throw new BadRequestException({
      statusCode: 400,
      reason: "INVALID_CODE_FORMAT",
      message: "The provided code is invalid. Check for typos.",
    });
  }

  return cleaned;
}

/**
 * HMAC key for access codes. Production needs its own ACCESS_CODE_HMAC_SECRET: with a public key
 * a database dump would give up every unredeemed code (security audit itqan-run-1). Outside
 * production the old chain stays, so codes already in development databases still match.
 */
export function accessCodeKey(env: Record<string, string | undefined> = process.env): string {
  if (env["ACCESS_CODE_HMAC_SECRET"]) return env["ACCESS_CODE_HMAC_SECRET"];
  if (env["NODE_ENV"] === "production") {
    throw new Error("ACCESS_CODE_HMAC_SECRET must be set in production.");
  }
  return env["BETTER_AUTH_SECRET"] || "dev-access-code-secret";
}

/**
 * Computes HMAC-SHA256 hex digest for a normalized access code.
 */
export function hashAccessCode(normalizedCode: string, secret?: string): string {
  return createHmac("sha256", secret || accessCodeKey()).update(normalizedCode).digest("hex");
}

/**
 * Formats a clean 12-character code into XXXX-XXXX-XXXX.
 */
export function formatCode(rawOrNormalized: string): string {
  if (rawOrNormalized.length !== 12) return rawOrNormalized;
  return `${rawOrNormalized.slice(0, 4)}-${rawOrNormalized.slice(4, 8)}-${rawOrNormalized.slice(8, 12)}`;
}

function deriveEncryptionKey(secret?: string): Buffer {
  const base = secret || process.env["ACCESS_CODE_ENC_KEY"] || accessCodeKey();
  return createHash("sha256").update(`itqan:access-code-enc:v1:${base}`).digest();
}

/**
 * Encrypts a formatted access code (XXXX-XXXX-XXXX) at rest using AES-256-GCM.
 * Payload format: v1:<ivHex>:<authTagHex>:<cipherHex>.
 */
export function encryptAccessCode(formattedCode: string, secret?: string): string {
  const key = deriveEncryptionKey(secret);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(formattedCode, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

/**
 * Decrypts a stored AES-256-GCM access code payload. Returns null if malformed or authentication fails.
 */
export function decryptAccessCode(payload: string | null | undefined, secret?: string): string | null {
  if (!payload) return null;
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") return null;
  try {
    const iv = Buffer.from(parts[1]!, "hex");
    const tag = Buffer.from(parts[2]!, "hex");
    const data = Buffer.from(parts[3]!, "hex");
    if (iv.length !== 12 || tag.length !== 16 || data.length === 0) return null;
    const key = deriveEncryptionKey(secret);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}
