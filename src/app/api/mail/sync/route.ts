import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { syncMailAccount } from "@/lib/mail/sync";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const accountId = body?.accountId;
  if (typeof accountId !== "string" || !accountId) {
    return NextResponse.json({ error: "accountIdを指定してください" }, { status: 400 });
  }

  const account = await prisma.mailAccount.findUnique({ where: { id: accountId } });
  if (!account || account.userId !== session.user.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const result = await syncMailAccount(accountId);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "同期に失敗しました" },
      { status: 500 }
    );
  }
}
