import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const schema = z.object({
  type: z.enum(["EMAIL", "PHONE", "MEETING", "OTHER"]),
  occurredAt: z.string(),
  content: z.string().min(1),
  nextActionAt: z.string().optional(),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { type, occurredAt, content, nextActionAt } = parsed.data;

  const log = await prisma.interactionLog.create({
    data: {
      type,
      occurredAt: new Date(occurredAt),
      content,
      nextActionAt: nextActionAt ? new Date(nextActionAt) : null,
      contactId: params.id,
      loggedById: session.user.id,
    },
  });

  // 連絡先側の次回アクション表示も同期しておく（一覧のフォロー漏れ表示に使うため）
  if (nextActionAt) {
    await prisma.contact.update({
      where: { id: params.id },
      data: { nextActionDate: new Date(nextActionAt) },
    });
  }

  return NextResponse.json(log, { status: 201 });
}
