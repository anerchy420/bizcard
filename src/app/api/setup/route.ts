import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const setupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8, "パスワードは8文字以上で入力してください"),
  name: z.string().optional(),
});

// 初期管理者アカウントの作成。ユーザーが1件も存在しない場合のみ許可する。
export async function POST(req: NextRequest) {
  const existingUserCount = await prisma.user.count();
  if (existingUserCount > 0) {
    return NextResponse.json({ error: "セットアップは既に完了しています" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { email, password, name } = parsed.data;
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      passwordHash,
      name: name || null,
      role: "ADMIN",
    },
  });

  return NextResponse.json({ id: user.id, email: user.email }, { status: 201 });
}
