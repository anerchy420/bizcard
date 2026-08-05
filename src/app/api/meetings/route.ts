import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

// メールから抽出した会議URL/日時の一覧を返す。
// MEMBERは自分が作成した連絡先分のみ、ADMINは全員分を確認できる
// （連絡先データベース自体はロールに関わらず共有だが、会議一覧は
// 「自分が担当している相手との会議」に絞れると実用的なため、
// createdByIdを担当者の目安として使う）。
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const isAdmin = session.user.role === "ADMIN";

  const meetings = await prisma.emailThread.findMany({
    where: {
      OR: [{ meetingUrl: { not: null } }, { meetingAt: { not: null } }],
      ...(isAdmin ? {} : { contact: { createdById: session.user.id } }),
    },
    include: {
      contact: {
        include: { company: true, createdBy: { select: { id: true, name: true, email: true } } },
      },
    },
    orderBy: [{ meetingAt: "desc" }, { receivedAt: "desc" }],
  });

  return NextResponse.json({ meetings, isAdmin });
}
