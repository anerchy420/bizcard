import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CompanyDetailPage({ params }: { params: { id: string } }) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
    include: {
      contacts: {
        include: { tags: { include: { tag: true } } },
        orderBy: { lastName: "asc" },
      },
    },
  });

  if (!company) notFound();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/companies" className="text-sm text-slate-500 hover:text-brand-600">
          ← 会社一覧に戻る
        </Link>
        <h1 className="text-xl font-bold mt-1">{company.name}</h1>
        {company.domain && <p className="text-sm text-slate-500">{company.domain}</p>}
        {company.memo && <p className="text-sm text-slate-500 whitespace-pre-wrap mt-1">{company.memo}</p>}
      </div>

      <div className="space-y-2">
        <h2 className="font-semibold text-sm text-slate-700">担当者（{company.contacts.length}名）</h2>

        {company.contacts.length === 0 ? (
          <p className="text-sm text-slate-400">この会社に紐づく連絡先はまだありません。</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {company.contacts.map((c) => {
              const name = [c.lastName, c.firstName].filter(Boolean).join(" ") || "(氏名未登録)";
              return (
                <Link
                  key={c.id}
                  href={`/contacts/${c.id}`}
                  className="block rounded-lg border bg-white p-3 hover:shadow-md hover:border-brand-300 transition text-sm"
                >
                  <p className="font-semibold text-slate-900">{name}</p>
                  {(c.department || c.title) && (
                    <p className="text-slate-500">
                      {c.department}
                      {c.department && c.title ? " / " : ""}
                      {c.title}
                    </p>
                  )}
                  {c.email && <p className="text-slate-500">✉ {c.email}</p>}
                  {c.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {c.tags.map(({ tag }) => (
                        <span
                          key={tag.id}
                          className="text-xs px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100"
                        >
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  )}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
