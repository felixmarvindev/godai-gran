import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { ValidationError } from "../errors.js";

const CIPHER_PREFIX = "v1:";

/** AES-256-GCM + HMAC-SHA256 for National ID at rest (S8-04). KMS-ready port. */
export interface NationalIdCrypto {
  /** Deterministic HMAC for uniqueness / duplicate detection. */
  hash(plaintext: string): string;
  /** Encrypt plaintext → `v1:<iv>.<tag>.<ciphertext>` (base64url). */
  encrypt(plaintext: string): string;
  /** Decrypt ciphertext; legacy plaintext (no prefix) returned as-is. */
  decrypt(ciphertext: string): string;
  isEncrypted(value: string): boolean;
}

/**
 * Derive a 32-byte AES key from env secret (passphrase or base64).
 * Domain-separated so JWT_SECRET cannot be reused accidentally.
 */
export function deriveNationalIdKey(secret: string): Buffer {
  const trimmed = secret.trim();
  if (trimmed.length < 16) {
    throw new ValidationError("NATIONAL_ID_KEY must be at least 16 characters");
  }
  try {
    const asB64 = Buffer.from(trimmed, "base64");
    if (asB64.length === 32) {
      return asB64;
    }
  } catch {
    // fall through — treat as passphrase
  }
  return createHash("sha256").update(`godai:national-id:v1:${trimmed}`).digest();
}

export function createNationalIdCrypto(secret: string): NationalIdCrypto {
  return new AesGcmNationalIdCrypto(deriveNationalIdKey(secret));
}

export class AesGcmNationalIdCrypto implements NationalIdCrypto {
  constructor(private readonly key: Buffer) {
    if (this.key.length !== 32) {
      throw new ValidationError("National ID encryption key must be 32 bytes");
    }
  }

  hash(plaintext: string): string {
    const normalized = plaintext.trim();
    return createHmac("sha256", this.key).update(`nid:${normalized}`).digest("hex");
  }

  encrypt(plaintext: string): string {
    const normalized = plaintext.trim();
    if (!normalized) {
      throw new ValidationError("National ID is required");
    }
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([cipher.update(normalized, "utf8"), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${CIPHER_PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
  }

  decrypt(ciphertext: string): string {
    if (!this.isEncrypted(ciphertext)) {
      return ciphertext;
    }
    const body = ciphertext.slice(CIPHER_PREFIX.length);
    const parts = body.split(".");
    if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
      throw new ValidationError("Invalid national ID ciphertext");
    }
    const iv = Buffer.from(parts[0], "base64url");
    const tag = Buffer.from(parts[1], "base64url");
    const data = Buffer.from(parts[2], "base64url");
    const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
  }

  isEncrypted(value: string): boolean {
    return value.startsWith(CIPHER_PREFIX);
  }
}

/** Well-known key for local/test only — never use in production. */
export const DEV_NATIONAL_ID_KEY = "dev-only-national-id-key-min-16";
