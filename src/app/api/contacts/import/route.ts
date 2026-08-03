import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { contactInputSchema } from "@/lib/validation/contact";

export const runtime = "nodejs";

type CsvRow = Record<string, string | undefined>;

// エクスポートと同じ列構成のCSVを取り込む。
// メールアドレスが一致する既存連絡先があれば更新、なければ新規作成する。
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "CSVファイルを指定してください" }, { status: 400 });
  }

  const text = await file.text();
  const parsed = Papa.parse<CsvRow>(text, { header: true, skipEmptyLines: true });

  if (parsed.errors.length > 0) {
    return NextResponse.json(
      { error: `CSVの解析に失敗しました: ${parsed.errors[0].message}` },
      { status: 400 }
    );
  }

  let created = 0;
  let updated = 0;
  const errors: string[] = [];

  for (let i = 0; i < parsed.data.length; i++) {
    const row = parsed.data[i];
    const rowNumber = i + 2; // ヘッダー行の分を+1し、1始まりにするため+1

    const input = contactInputSchema.safeParse({
      lastName: row.lastName ?? "",
      firstName: row.firstName ?? "",
      companyName: row.companyName ?? "",
      department: row.department ?? "",
      title: row.title ?? "",
      phone: row.phone ?? "",
      mobilePhone: row.mobilePhone ?? "",
      email: row.email ?? "",
      address: row.address ?? "",
      memo: row.memo ?? "",
      tags: (row.tags ?? "")
        .split(";")
        .map((t) => t.trim())
        .filter(Boolean),
      nextActionDate: row.nextActionDate ?? "",
      nextActionNote: row.nextActionNote ?? "",
    });

    if (!input.success) {
      errors.push(`${rowNumber}行目: 入力内容が不正です`);
      continue;
    }
    const data = input.data;

    try {
      let companyId: string | undefined;
      if (data.companyName) {
        const company = await prisma.company.upsert({
          where: { name: data.companyName },
          update: {},
          create: { name: data.companyName },
        });
        companyId = company.id;
      }

      const contactData = {
        lastName: data.lastName || null,
        firstName: data.firstName || null,
        department: data.department || null,
        title: data.title || null,
        phone: data.phone || null,
        mobilePhone: data.mobilePhone || null,
        email: data.email || null,
        address: data.address || null,
        memo: data.memo || null,
        companyId,
        nextActionDate: data.nextActionDate ? new Date(data.nextActionDate) : null,
        nextActionNote: data.nextActionNote || null,
      };

      const existing = data.email
        ? await prisma.contact.findFirst({ where: { email: data.email } })
        : null;

      let contactId: string;
      if (existing) {
        await prisma.contact.update({ where: { id: existing.id }, data: contactData });
        contactId = existing.id;
        updated++;
      } else {
        const created_ = await prisma.contact.create({
          data: { ...contactData, createdById: session.user.id },
        });
        contactId = created_.id;
        created++;
      }

      if (data.tags.length > 0) {
        await prisma.contactTag.deleteMany({ where: { contactId } });
        await prisma.contact.update({
          where: { id: contactId },
          data: {
            tags: {
              create: data.tags.map((tagName) => ({
                tag: { connectOrCreate: { where: { name: tagName }, create: { name: tagName } } },
              })),
            },
          },
        });
      }
    } catch (e) {
      errors.push(`${rowNumber}行目: 保存に失敗しました（${e instanceof Error ? e.message : "unknown error"}）`);
    }
  }

  return NextResponse.json({ created, updated, errors });
}
