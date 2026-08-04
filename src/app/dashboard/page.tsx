import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getOverdueContacts } from "@/lib/notify/followups";

export const dynamic = "force-dynamic";

function startOfMonth(): Date {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export default async function DashboardPage() {
  const monthStart = startOfMonth();

  const [totalContacts, totalCompanies, newContactsThisMonth, interactionsThisMonth, overdue, topCompanies] =
    await Promise.all([
      prisma.contact.count(),
      prisma.company.count(),
      prisma.contact.count({ where: { createdAt: { gte: monthStart } } }),
      prisma.interactionLog.count({ where: { createdAt: { gte: monthStart } } }),
      getOverdueContacts(),
      prisma.company.findMany({
        include: { _count: { select: { contacts: true } } },
        orderBy: { contacts: { _count: "desc" } },
        take: 5,
      }),
    ]);

  const stats: { label: string; value: number; href?: string; accent?: boolean }[] = [
    { label: "連絡先総数", value: totalContacts, href: "/contacts" },
    { label: "取引先（会社）数", value: totalCompanies, href: "/companies" },
    { label: "今月の新規連絡先", value: newContactsThisMonth, href: "/contacts" },
    { label: "今月の連絡履歴", value: interactionsThisMonth },
    {
      label: "フォロー漏れ",
      value: overdue.length,
      href: "/contacts?overdue=true",
      accent: overdue.length > 0,
    },
  ];

  const companiesWithContacts = topCompanies.filter((c) => c._count.contacts > 0);
  const maxCompanyContacts = Math.max(1, ...companiesWithContacts.map((c) => c._count.contacts));

  return (
    <div className="space-y-8">
      <h1 className="text-xl font-bold">ダッシュボード</h1>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {stats.map((s) => {
          const card = (
            <div className={`rounded-lg border bg-white p-4 h-full ${s.accent ? "border-amber-300 bg-amber-50" : ""}`}>
              <p className="text-2xl font-bold text-slate-900">{s.value}</p>
              <p className="text-sm text-slate-500 mt-1">{s.label}</p>
            </div>
          );
          return s.href ? (
            <Link key={s.label} href={s.href} className="block hover:shadow-md transition rounded-lg">
              {card}
            </Link>
          ) : (
            <div key={s.label}>{card}</div>
          );
        })}
      </div>

      {companiesWithContacts.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold text-sm text-slate-700">担当者数の多い取引先</h2>
          <div className="space-y-3 max-w-xl">
            {companiesWithContacts.map((c) => (
              <Link key={c.id} href={`/companies/${c.id}`} className="block group">
                <div className="flex items-center justify-between text-sm mb-1">
                  <span className="text-slate-700 group-hover:text-brand-600">{c.name}</span>
                  <span className="text-slate-400">{c._count.contacts}名</span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-brand-400"
                    style={{ width: `${(c._count.contacts / maxCompanyContacts) * 100}%` }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
