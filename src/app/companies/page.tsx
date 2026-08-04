import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function CompaniesPage({
  searchParams,
}: {
  searchParams: { q?: string };
}) {
  const q = searchParams.q?.trim();

  const companies = await prisma.company.findMany({
    where: q ? { name: { contains: q, mode: "insensitive" } } : undefined,
    include: { _count: { select: { contacts: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">取引先（会社）一覧</h1>

      <form method="GET" className="mb-4">
        <input
          type="text"
          name="q"
          defaultValue={q ?? ""}
          placeholder="会社名で検索"
          className="w-full sm:w-80 rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
      </form>

      {companies.length === 0 ? (
        <p className="text-sm text-slate-400 py-8 text-center">該当する会社がありません。</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map((c) => (
            <Link
              key={c.id}
              href={`/companies/${c.id}`}
              className="block rounded-lg border bg-white p-4 hover:shadow-md hover:border-brand-300 transition"
            >
              <p className="font-semibold text-slate-900">{c.name}</p>
              {c.domain && <p className="text-sm text-slate-500">{c.domain}</p>}
              <p className="text-xs text-slate-400 mt-2">担当者 {c._count.contacts} 名</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
