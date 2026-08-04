import crypto from "crypto";

const ALGO = "aes-256-gcm";

// MAIL_CREDENTIAL_ENC_KEY は任意長の文字列として受け取り、SHA-256でAES-256鍵に正規化する。
// IMAP/SMTPのパスワードをDBに平文で保存しないための暗号化。
function getKey(): Buffer {
  const secret = process.env.MAIL_CREDENTIAL_ENC_KEY;
  if (!secret) {
    throw new Error("MAIL_CREDENTIAL_ENC_KEY が設定されていません");
  }
  return crypto.createHash("sha256").update(secret).digest();
}

export function encryptSecret(plain: string): string {
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALGO, key, iv);
  const encrypted = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return [iv, authTag, encrypted].map((b) => b.toString("base64")).join(".");
}

export function decryptSecret(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("不正な暗号化データです");
  }
  const key = getKey();
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const data = Buffer.from(dataB64, "base64");
  const decipher = crypto.createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()]);
  return decrypted.toString("utf8");
}
