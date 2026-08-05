import Link from "next/link";
import type { ContactDto } from "@/types/contact";

function fullName(c: ContactDto) {
  const name = [c.lastName, c.firstName].filter(Boolean).join(" ");
  return name || "(氏名未登録)";
}

export function ContactTable({ contacts }: { contacts: ContactDto[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border bg-white">
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-left text-slate-500">
          <tr>
            <th className="px-4 py-2 font-medium">氏名</th>
            <th className="px-4 py-2 font-medium">会社名</th>
            <th className="px-4 py-2 font-medium">部署 / 役職</th>
            <th className="px-4 py-2 font-medium">メール</th>
            <th className="px-4 py-2 font-medium">電話</th>
            <th className="px-4 py-2 font-medium">タグ</th>
            <th className="px-4 py-2 font-medium">次回アクション</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {contacts.map((c) => (
            <tr key={c.id} className="hover:bg-slate-50">
              <td className="px-4 py-2">
                <Link href={`/contacts/${c.id}`} className="text-brand-700 hover:underline font-medium">
                  {fullName(c)}
                </Link>
              </td>
              <td className="px-4 py-2">{c.company?.name ?? "-"}</td>
              <td className="px-4 py-2 text-slate-500">
                {[c.department, c.title].filter(Boolean).join(" / ") || "-"}
              </td>
              <td className="px-4 py-2">{c.email ?? "-"}</td>
              <td className="px-4 py-2">{c.phone ?? "-"}</td>
              <td className="px-4 py-2">
                <div className="flex flex-wrap gap-1">
                  {c.tags.map(({ tag }) => (
                    <span
                      key={tag.id}
                      className="text-xs px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100"
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              </td>
              <td className="px-4 py-2 text-amber-600">
                {c.nextActionDate
                  ? new Date(c.nextActionDate).toLocaleDateString("ja-JP")
                  : c.unansweredSince
                  ? `${new Date(c.unansweredSince).toLocaleDateString("ja-JP")}に未返信`
                  : "-"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
