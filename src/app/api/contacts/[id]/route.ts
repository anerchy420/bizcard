import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { contactInputSchema } from "@/lib/validation/contact";

type Params = { params: { id: string } };

export async function GET(_req: NextRequest, { params }: Params) {
  const contact = await prisma.contact.findUnique({
    where: { id: params.id },
    include: {
      company: true,
      tags: { include: { tag: true } },
      interactionLogs: { orderBy: { occurredAt: "desc" } },
      emailThreads: { orderBy: { receivedAt: "desc" } },
    },
  });

  if (!contact) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json(contact);
}

export async function PATCH(req: NextRequest, { params }: Params) {
  const body = await req.json();
  const parsed = contactInputSchema.partial().safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const data = parsed.data;

  let companyId: string | null | undefined = undefined;
  if (data.companyName !== undefined) {
    if (data.companyName) {
      const company = await prisma.company.upsert({
        where: { name: data.companyName },
        update: {},
        create: { name: data.companyName },
      });
      companyId = company.id;
    } else {
      companyId = null;
    }
  }

  // タグは「渡された配列で置き換え」という単純な仕様にする。
  if (data.tags) {
    await prisma.contactTag.deleteMany({ where: { contactId: params.id } });
  }

  const contact = await prisma.contact.update({
    where: { id: params.id },
    data: {
      ...(data.lastName !== undefined && { lastName: data.lastName || null }),
      ...(data.firstName !== undefined && { firstName: data.firstName || null }),
      ...(data.department !== undefined && { department: data.department || null }),
      ...(data.title !== undefined && { title: data.title || null }),
      ...(data.phone !== undefined && { phone: data.phone || null }),
      ...(data.mobilePhone !== undefined && { mobilePhone: data.mobilePhone || null }),
      ...(data.email !== undefined && { email: data.email || null }),
      ...(data.address !== undefined && { address: data.address || null }),
      ...(data.cardImageUrl !== undefined && { cardImageUrl: data.cardImageUrl || null }),
      ...(data.memo !== undefined && { memo: data.memo || null }),
      ...(companyId !== undefined && { companyId }),
      ...(data.nextActionDate !== undefined && {
        nextActionDate: data.nextActionDate ? new Date(data.nextActionDate) : null,
      }),
      ...(data.nextActionNote !== undefined && { nextActionNote: data.nextActionNote || null }),
      ...(data.tags && {
        tags: {
          create: data.tags.map((tagName) => ({
            tag: {
              connectOrCreate: {
                where: { name: tagName },
                create: { name: tagName },
              },
            },
          })),
        },
      }),
    },
    include: {
      company: true,
      tags: { include: { tag: true } },
    },
  });

  return NextResponse.json(contact);
}

export async function DELETE(_req: NextRequest, { params }: Params) {
  await prisma.contact.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
