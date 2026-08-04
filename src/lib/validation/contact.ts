import { z } from "zod";

// 名刺登録・編集フォーム共通のバリデーションスキーマ。
// OCR結果もこのスキーマに沿った形で候補を返す想定（人間の確認・修正を必ず挟む）。
export const contactInputSchema = z.object({
  lastName: z.string().max(100).optional().or(z.literal("")),
  firstName: z.string().max(100).optional().or(z.literal("")),
  companyName: z.string().max(200).optional().or(z.literal("")),
  department: z.string().max(200).optional().or(z.literal("")),
  title: z.string().max(200).optional().or(z.literal("")),
  phone: z.string().max(50).optional().or(z.literal("")),
  mobilePhone: z.string().max(50).optional().or(z.literal("")),
  email: z
    .string()
    .email({ message: "メールアドレスの形式が正しくありません" })
    .optional()
    .or(z.literal("")),
  address: z.string().max(500).optional().or(z.literal("")),
  cardImageUrl: z.string().max(500).optional().or(z.literal("")),
  memo: z.string().max(2000).optional().or(z.literal("")),
  tags: z.array(z.string()).optional().default([]),
  nextActionDate: z.string().optional().or(z.literal("")),
  nextActionNote: z.string().max(500).optional().or(z.literal("")),
});

export type ContactInput = z.infer<typeof contactInputSchema>;

export const contactSearchQuerySchema = z.object({
  q: z.string().optional(),
  tag: z.string().optional(),
  overdue: z.coerce.boolean().optional().default(false),
  page: z.coerce.number().int().min(1).optional().default(1),
  pageSize: z.coerce.number().int().min(1).max(100).optional().default(20),
});
