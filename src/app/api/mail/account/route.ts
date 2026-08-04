import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { mailAccountInputSchema } from "@/lib/validation/mailAccount";

// 保存済みのパスワードは復号して返さない。設定済みかどうかのフラグのみ返す。
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const account = await prisma.mailAccount.findUnique({ where: { userId: session.user.id } });
  if (!account) {
    return NextResponse.json({ configured: false });
  }

  return NextResponse.json({
    configured: true,
    imapHost: account.imapHost,
    imapPort: account.imapPort,
    imapUser: account.imapUser,
    imapUseTls: account.imapUseTls,
    smtpHost: account.smtpHost,
    smtpPort: account.smtpPort,
    smtpUser: account.smtpUser,
    smtpUseTls: account.smtpUseTls,
    lastSyncedAt: account.lastSyncedAt,
  });
}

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

  const existing = await prisma.mailAccount.findUnique({ where: { userId: session.user.id } });

  if (!data.imapPassword && !existing) {
    return NextResponse.json({ error: "IMAPパスワードを入力してください" }, { status: 400 });
  }

  const imapPassEnc = data.imapPassword ? encryptSecret(data.imapPassword) : existing!.imapPassEnc;
  const smtpPassEnc = data.smtpPassword ? encryptSecret(data.smtpPassword) : (existing?.smtpPassEnc ?? null);

  const account = await prisma.mailAccount.upsert({
    where: { userId: session.user.id },
    update: {
      imapHost: data.imapHost,
      imapPort: data.imapPort,
      imapUser: data.imapUser,
      imapPassEnc,
      imapUseTls: data.imapUseTls,
      smtpHost: data.smtpHost || null,
      smtpPort: data.smtpPort ?? null,
      smtpUser: data.smtpUser || null,
      smtpPassEnc,
      smtpUseTls: data.smtpUseTls,
    },
    create: {
      userId: session.user.id,
      imapHost: data.imapHost,
      imapPort: data.imapPort,
      imapUser: data.imapUser,
      imapPassEnc,
      imapUseTls: data.imapUseTls,
      smtpHost: data.smtpHost || null,
      smtpPort: data.smtpPort ?? null,
      smtpUser: data.smtpUser || null,
      smtpPassEnc,
      smtpUseTls: data.smtpUseTls,
    },
  });

  return NextResponse.json({
    configured: true,
    imapHost: account.imapHost,
    imapPort: account.imapPort,
    imapUser: account.imapUser,
    imapUseTls: account.imapUseTls,
  });
}
