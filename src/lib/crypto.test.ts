import { describe, it, expect, beforeEach } from "vitest";
import { encryptSecret, decryptSecret } from "./crypto";

describe("encryptSecret / decryptSecret", () => {
  beforeEach(() => {
    process.env.MAIL_CREDENTIAL_ENC_KEY = "test_encryption_key_for_vitest";
  });

  it("round-trips a plaintext value", () => {
    const plain = "super-secret-imap-password";
    const encrypted = encryptSecret(plain);
    expect(encrypted).not.toBe(plain);
    expect(decryptSecret(encrypted)).toBe(plain);
  });

  it("produces a different ciphertext each time (random IV)", () => {
    const a = encryptSecret("same-password");
    const b = encryptSecret("same-password");
    expect(a).not.toBe(b);
  });

  it("fails to decrypt with the wrong key", () => {
    const encrypted = encryptSecret("some-password");
    process.env.MAIL_CREDENTIAL_ENC_KEY = "a-different-key-entirely";
    expect(() => decryptSecret(encrypted)).toThrow();
  });

  it("throws when MAIL_CREDENTIAL_ENC_KEY is not set", () => {
    delete process.env.MAIL_CREDENTIAL_ENC_KEY;
    expect(() => encryptSecret("x")).toThrow(/MAIL_CREDENTIAL_ENC_KEY/);
  });

  it("throws on malformed ciphertext", () => {
    expect(() => decryptSecret("not-a-valid-payload")).toThrow();
  });
});
