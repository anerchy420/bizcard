import { z } from "zod";

// パスワードは未入力(空文字)なら「変更しない」として扱う。
export const mailAccountInputSchema = z.object({
  label: z.string().max(100).optional().or(z.literal("")),
  imapHost: z.string().min(1, "IMAPホストを入力してください"),
  imapPort: z.coerce.number().int().min(1).max(65535),
  imapUser: z.string().min(1, "IMAPユーザー名を入力してください"),
  imapPassword: z.string().optional().or(z.literal("")),
  imapUseTls: z.boolean().default(true),

  smtpHost: z.string().optional().or(z.literal("")),
  smtpPort: z.coerce.number().int().min(1).max(65535).optional(),
  smtpUser: z.string().optional().or(z.literal("")),
  smtpPassword: z.string().optional().or(z.literal("")),
  smtpUseTls: z.boolean().default(true),
});

export type MailAccountInput = z.infer<typeof mailAccountInputSchema>;
