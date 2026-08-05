import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { mailAccountInputSchema } from "@/lib/validation/mailAccount";

async function loadOwnedAccount(accountId: string, userId: string) {
  const account = await prisma.mailAccount.findUnique({ where: { id: accountId } });
  if (!account || account.userId !== userId) return null;
  return account;
}

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await loadOwnedAccount(params.id, session.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const body = await req.json();
  const parsed = mailAccountInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const data = parsed.data;

  const imapPassEnc = data.imapPassword ? encryptSecret(data.imapPassword) : existing.imapPassEnc;
  const smtpPassEnc = data.smtpPassword ? encryptSecret(data.smtpPassword) : existing.smtpPassEnc;

  const account = await prisma.mailAccount.update({
    where: { id: params.id },
    data: {
      label: data.label || null,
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
    id: account.id,
    label: account.label,
    imapHost: account.imapHost,
    imapPort: account.imapPort,
    imapUser: account.imapUser,
    imapUseTls: account.imapUseTls,
  });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await loadOwnedAccount(params.id, session.user.id);
  if (!existing) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  await prisma.mailAccount.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
