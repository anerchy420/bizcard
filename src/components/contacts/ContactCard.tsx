import Link from "next/link";
import type { ContactDto } from "@/types/contact";

function fullName(c: ContactDto) {
  const name = [c.lastName, c.firstName].filter(Boolean).join(" ");
  return name || "(氏名未登録)";
}

export function ContactCard({ contact }: { contact: ContactDto }) {
  return (
    <Link
      href={`/contacts/${contact.id}`}
      className="block rounded-lg border bg-white p-4 hover:shadow-md hover:border-brand-300 transition"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{fullName(contact)}</p>
          <p className="text-sm text-slate-500">
            {contact.company?.name ?? "(会社名未登録)"}
            {contact.department ? ` / ${contact.department}` : ""}
          </p>
          {contact.title && <p className="text-xs text-slate-400">{contact.title}</p>}
        </div>
      </div>

      <div className="mt-3 space-y-1 text-sm text-slate-600">
        {contact.email && <p>✉ {contact.email}</p>}
        {contact.phone && <p>☎ {contact.phone}</p>}
      </div>

      {contact.tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1">
          {contact.tags.map(({ tag }) => (
            <span
              key={tag.id}
              className="text-xs px-2 py-0.5 rounded-full bg-brand-50 text-brand-700 border border-brand-100"
            >
              {tag.name}
            </span>
          ))}
        </div>
      )}

      {contact.nextActionDate && (
        <p className="mt-3 text-xs text-amber-600">
          次回アクション: {new Date(contact.nextActionDate).toLocaleDateString("ja-JP")}
          {contact.nextActionNote ? ` — ${contact.nextActionNote}` : ""}
        </p>
      )}
      {contact.unansweredSince && (
        <p className="mt-1 text-xs text-amber-600">
          {new Date(contact.unansweredSince).toLocaleDateString("ja-JP")}のメールに未返信
        </p>
      )}
    </Link>
  );
}
