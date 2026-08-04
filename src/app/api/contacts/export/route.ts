import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const CSV_COLUMNS = [
  "lastName",
  "firstName",
  "companyName",
  "department",
  "title",
  "phone",
  "mobilePhone",
  "email",
  "address",
  "tags",
  "memo",
  "nextActionDate",
  "nextActionNote",
  "createdAt",
] as const;

export async function GET(_req: NextRequest) {
  const contacts = await prisma.contact.findMany({
    include: {
      company: true,
      tags: { include: { tag: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  const rows = contacts.map((c) => ({
    lastName: c.lastName ?? "",
    firstName: c.firstName ?? "",
    companyName: c.company?.name ?? "",
    department: c.department ?? "",
    title: c.title ?? "",
    phone: c.phone ?? "",
    mobilePhone: c.mobilePhone ?? "",
    email: c.email ?? "",
    address: c.address ?? "",
    tags: c.tags.map((t) => t.tag.name).join(";"),
    memo: c.memo ?? "",
    nextActionDate: c.nextActionDate ? c.nextActionDate.toISOString().slice(0, 10) : "",
    nextActionNote: c.nextActionNote ?? "",
    createdAt: c.createdAt.toISOString(),
  }));

  const csv = Papa.unparse({ fields: [...CSV_COLUMNS], data: rows });
  // Excelでの日本語文字化けを防ぐためUTF-8 BOMを付与する
  const bom = "﻿";

  return new NextResponse(bom + csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="contacts_${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
