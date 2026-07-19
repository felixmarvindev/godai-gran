import { describe, expect, it } from "vitest";
import { createNationalIdCrypto, DEV_NATIONAL_ID_KEY } from "./national-id-crypto.js";

describe("NationalIdCrypto", () => {
  const crypto = createNationalIdCrypto(DEV_NATIONAL_ID_KEY);

  it("encrypts and decrypts round-trip", () => {
    const ciphertext = crypto.encrypt("12345678");
    expect(ciphertext.startsWith("v1:")).toBe(true);
    expect(ciphertext).not.toContain("12345678");
    expect(crypto.decrypt(ciphertext)).toBe("12345678");
  });

  it("produces stable HMAC for duplicate detection", () => {
    expect(crypto.hash("12345678")).toBe(crypto.hash(" 12345678 "));
    expect(crypto.hash("12345678")).not.toBe(crypto.hash("87654321"));
  });

  it("passes through legacy plaintext on decrypt", () => {
    expect(crypto.decrypt("12345678")).toBe("12345678");
  });
});
