import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { contactInputSchema, contactSearchQuerySchema } from "@/lib/validation/contact";
import { getUnansweredContactIds } from "@/lib/notify/followups";
import { Prisma } from "@prisma/client";

// GET /api/contacts?q=...&tag=...&page=1&pageSize=20
// 会社名・氏名・メールアドレスをまとめて部分一致検索する。
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const parsed = contactSearchQuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    tag: searchParams.get("tag") ?? undefined,
    overdue: searchParams.get("overdue") ?? undefined,
    page: searchParams.get("page") ?? undefined,
    pageSize: searchParams.get("pageSize") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { q, tag, overdue, page, pageSize } = parsed.data;

  // 「フォロー漏れ」は次回アクション予定日超過に加え、相手からの直近メールに
  // 一定期間返信できていない連絡先も対象にする（src/lib/notify/followups.tsと共通の判定）。
  const unansweredMap = overdue ? await getUnansweredContactIds() : new Map<string, Date>();
  const unansweredIds = Array.from(unansweredMap.keys());

  const where: Prisma.ContactWhereInput = {
    AND: [
      q
        ? {
            OR: [
              { lastName: { contains: q, mode: "insensitive" } },
              { firstName: { contains: q, mode: "insensitive" } },
              { fullNameRaw: { contains: q, mode: "insensitive" } },
              { email: { contains: q, mode: "insensitive" } },
              { company: { name: { contains: q, mode: "insensitive" } } },
            ],
          }
        : {},
      tag
        ? {
            tags: {
              some: { tag: { name: tag } },
            },
          }
        : {},
      overdue
        ? {
            OR: [
              { nextActionDate: { lt: new Date() } },
              ...(unansweredIds.length > 0 ? [{ id: { in: unansweredIds } }] : []),
            ],
          }
        : {},
    ],
  };

  const [items, total] = await Promise.all([
    prisma.contact.findMany({
      where,
      include: {
        company: true,
        tags: { include: { tag: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.contact.count({ where }),
  ]);

  const itemsWithReason = items.map((item) => ({
    ...item,
    unansweredSince: unansweredMap.get(item.id)?.toISOString() ?? null,
  }));

  return NextResponse.json({
    items: itemsWithReason,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}

// POST /api/contacts
// 手動入力・OCR結果いずれも同じ形式のJSONで受け取る。
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = contactInputSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;

  const { searchParams } = new URL(req.url);
  const force = searchParams.get("force") === "true";

  if (data.email && !force) {
    const existing = await prisma.contact.findFirst({
      where: { email: data.email },
      include: { company: true },
    });
    if (existing) {
      return NextResponse.json(
        {
          error: "duplicate_email",
          message: "同じメールアドレスの連絡先が既に登録されています",
          existingContact: existing,
        },
        { status: 409 }
      );
    }
  }

  let companyId: string | undefined;
  if (data.companyName) {
    const company = await prisma.company.upsert({
      where: { name: data.companyName },
      update: {},
      create: { name: data.companyName },
    });
    companyId = company.id;
  }

  const contact = await prisma.contact.create({
    data: {
      lastName: data.lastName || null,
      firstName: data.firstName || null,
      department: data.department || null,
      title: data.title || null,
      phone: data.phone || null,
      mobilePhone: data.mobilePhone || null,
      email: data.email || null,
      address: data.address || null,
      cardImageUrl: data.cardImageUrl || null,
      memo: data.memo || null,
      companyId,
      createdById: session.user.id,
      nextActionDate: data.nextActionDate ? new Date(data.nextActionDate) : null,
      nextActionNote: data.nextActionNote || null,
      tags: data.tags?.length
        ? {
            create: data.tags.map((tagName) => ({
              tag: {
                connectOrCreate: {
                  where: { name: tagName },
                  create: { name: tagName },
                },
              },
            })),
          }
        : undefined,
    },
    include: {
      company: true,
      tags: { include: { tag: true } },
    },
  });

  return NextResponse.json(contact, { status: 201 });
}
