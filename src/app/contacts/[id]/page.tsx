import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { DeleteContactButton } from "@/components/contacts/DeleteContactButton";
import { InteractionLogForm } from "@/components/contacts/InteractionLogForm";

export const dynamic = "force-dynamic";

const TYPE_LABEL: Record<string, string> = {
  EMAIL: "メール",
  PHONE: "電話",
  MEETING: "対面",
  OTHER: "その他",
};

export default async function ContactDetailPage({ params }: { params: { id: string } }) {
  const contact = await prisma.contact.findUnique({
    where: { id: params.id },
    include: {
      company: true,
      tags: { include: { tag: true } },
      interactionLogs: { orderBy: { occurredAt: "desc" } },
      emailThreads: { orderBy: { receivedAt: "desc" } },
    },
  });

  if (!contact) notFound();

  const name = [contact.lastName, contact.firstName].filter(Boolean).join(" ") || "(氏名未登録)";

  return (
    <div className="max-w-2xl space-y-6">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          {contact.cardImageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={contact.cardImageUrl}
              alt="名刺画像"
              className="h-20 w-auto rounded border object-cover"
            />
          )}
          <div>
            <h1 className="text-xl font-bold">{name}</h1>
            <p className="text-slate-500 text-sm">
              {contact.company ? (
                <Link href={`/companies/${contact.company.id}`} className="hover:text-brand-600 underline">
                  {contact.company.name}
                </Link>
              ) : (
                "(会社名未登録)"
              )}
              {contact.department ? ` / ${contact.department}` : ""}
              {contact.title ? ` / ${contact.title}` : ""}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/contacts/${contact.id}/edit`}
            className="px-3 py-1.5 text-sm rounded-md border hover:bg-slate-50"
          >
            編集
          </Link>
          <DeleteContactButton contactId={contact.id} />
        </div>
      </div>

      {contact.tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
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

      <div className="grid grid-cols-2 gap-4 text-sm border rounded-md p-4 bg-white">
        <div>
          <p className="text-slate-400">メール</p>
          <p>{contact.email ?? "-"}</p>
        </div>
        <div>
          <p className="text-slate-400">電話</p>
          <p>{contact.phone ?? "-"}</p>
        </div>
        <div>
          <p className="text-slate-400">携帯</p>
          <p>{contact.mobilePhone ?? "-"}</p>
        </div>
        <div>
          <p className="text-slate-400">住所</p>
          <p>{contact.address ?? "-"}</p>
        </div>
      </div>

      {contact.nextActionDate && (
        <div className="text-sm rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-700">
          次回アクション: {contact.nextActionDate.toLocaleDateString("ja-JP")}
          {contact.nextActionNote ? ` — ${contact.nextActionNote}` : ""}
        </div>
      )}

      {contact.memo && (
        <div className="text-sm">
          <p className="text-slate-400 mb-1">メモ</p>
          <p className="whitespace-pre-wrap">{contact.memo}</p>
        </div>
      )}

      {contact.emailThreads.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold text-sm text-slate-700">メール履歴</h2>
          {contact.emailThreads.map((thread) => (
            <div key={thread.id} className="border rounded-md p-3 bg-white text-sm">
              <div className="flex justify-between text-slate-400 text-xs mb-1">
                <span>{thread.fromAddress}</span>
                <span>{thread.receivedAt.toLocaleString("ja-JP")}</span>
              </div>
              <p className="font-medium">{thread.subject}</p>
              {thread.snippet && <p className="text-slate-500 mt-1 whitespace-pre-wrap">{thread.snippet}</p>}
              {(thread.meetingUrl || thread.meetingAt) && (
                <div className="mt-2 pt-2 border-t border-dashed text-xs space-y-1">
                  <p className="text-slate-400">本文から検出した会議情報（誤検出の可能性あり）</p>
                  {thread.meetingAt && (
                    <p className="text-slate-600">日時: {thread.meetingAt.toLocaleString("ja-JP")}</p>
                  )}
                  {thread.meetingUrl && (
                    <a
                      href={thread.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand-600 hover:underline break-all"
                    >
                      {thread.meetingUrl}
                    </a>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="font-semibold text-sm text-slate-700">連絡履歴</h2>
        <InteractionLogForm contactId={contact.id} />

        <div className="space-y-2">
          {contact.interactionLogs.length === 0 && (
            <p className="text-sm text-slate-400">まだ履歴がありません。</p>
          )}
          {contact.interactionLogs.map((log) => (
            <div key={log.id} className="border rounded-md p-3 bg-white text-sm">
              <div className="flex justify-between text-slate-400 text-xs mb-1">
                <span>{TYPE_LABEL[log.type]}</span>
                <span>{log.occurredAt.toLocaleDateString("ja-JP")}</span>
              </div>
              <p className="whitespace-pre-wrap">{log.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
