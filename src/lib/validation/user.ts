import { z } from "zod";

export const userCreateSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "パスワードは8文字以上で入力してください"),
  name: z.string().optional(),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

export const userUpdateSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"]).optional(),
  password: z.string().min(8).optional().or(z.literal("")),
});
