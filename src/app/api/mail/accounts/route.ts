import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { mailAccountInputSchema } from "@/lib/validation/mailAccount";

// 1ユーザーが複数のメールアドレス（会社用・個人用等）を使い分けられるよう、
// メールアカウントは一覧管理する。保存済みのパスワードは復号して返さない。
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const accounts = await prisma.mailAccount.findMany({
    where: { userId: session.user.id },
    orderBy: { id: "asc" },
    select: {
      id: true,
      label: true,
      imapHost: true,
      imapPort: true,
      imapUser: true,
      imapUseTls: true,
      smtpHost: true,
      smtpPort: true,
      smtpUser: true,
      smtpUseTls: true,
      lastSyncedAt: true,
    },
  });

  return NextResponse.json({ accounts });
}

// 新しいメールプロファイルを追加登録する（既存の更新は /api/mail/accounts/[id] を使う）。
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = mailAccountInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  if (!data.imapPassword) {
    return NextResponse.json({ error: "IMAPパスワードを入力してください" }, { status: 400 });
  }

  const account = await prisma.mailAccount.create({
    data: {
      userId: session.user.id,
      label: data.label || null,
      imapHost: data.imapHost,
      imapPort: data.imapPort,
      imapUser: data.imapUser,
      imapPassEnc: encryptSecret(data.imapPassword),
      imapUseTls: data.imapUseTls,
      smtpHost: data.smtpHost || null,
      smtpPort: data.smtpPort ?? null,
      smtpUser: data.smtpUser || null,
      smtpPassEnc: data.smtpPassword ? encryptSecret(data.smtpPassword) : null,
      smtpUseTls: data.smtpUseTls,
    },
  });

  return NextResponse.json({
    id: account.id,
    label: account.label,
    imapHost: account.imapHost,
    imapPort: account.imapPort,
    imapUser: account.imapUser,
    imapUseTls: account.imapUseTls,
  });
}
