"use client";

import { useEffect, useState } from "react";

type MeetingContact = {
  id: string;
  lastName: string | null;
  firstName: string | null;
  company: { id: string; name: string } | null;
  createdBy: { id: string; name: string | null; email: string } | null;
};

type Meeting = {
  id: string;
  subject: string;
  meetingUrl: string | null;
  meetingAt: string | null;
  receivedAt: string;
  contactId: string | null;
  contact: MeetingContact | null;
};

function contactName(c: MeetingContact | null): string {
  if (!c) return "(連絡先未紐付け)";
  return [c.lastName, c.firstName].filter(Boolean).join(" ") || "(氏名未登録)";
}

function MeetingRow({ meeting, isAdmin }: { meeting: Meeting; isAdmin: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-md border bg-white p-3">
      <span className="text-xl leading-none" aria-hidden>
        📅
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-slate-800">
          {meeting.meetingAt
            ? new Date(meeting.meetingAt).toLocaleString("ja-JP", {
                year: "numeric",
                month: "long",
                day: "numeric",
                weekday: "short",
                hour: "2-digit",
                minute: "2-digit",
              })
            : "日時不明"}
        </p>
        <p className="text-sm text-slate-600 truncate">
          {meeting.contact ? (
            <a href={`/contacts/${meeting.contact.id}`} className="text-brand-700 hover:underline">
              {contactName(meeting.contact)}
            </a>
          ) : (
            contactName(null)
          )}
          {meeting.contact?.company?.name ? ` / ${meeting.contact.company.name}` : ""}
        </p>
        <p className="text-xs text-slate-400 truncate">{meeting.subject}</p>
        {meeting.meetingUrl && (
          <a
            href={meeting.meetingUrl}
            target="_blank"
            rel="noreferrer"
            className="text-xs text-brand-600 hover:underline break-all"
          >
            {meeting.meetingUrl}
          </a>
        )}
        {isAdmin && meeting.contact?.createdBy && (
          <p className="mt-1 text-xs text-slate-400">
            担当: {meeting.contact.createdBy.name || meeting.contact.createdBy.email}
          </p>
        )}
      </div>
    </div>
  );
}

export function MeetingList() {
  const [meetings, setMeetings] = useState<Meeting[] | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/meetings");
        if (!res.ok) {
          setError("会議情報の取得に失敗しました");
          setMeetings([]);
          return;
        }
        const data = await res.json();
        setMeetings(data.meetings);
        setIsAdmin(Boolean(data.isAdmin));
      } catch {
        setError("会議情報の取得に失敗しました");
        setMeetings([]);
      }
    })();
  }, []);

  if (!meetings) {
    return <p className="text-sm text-slate-400">読み込み中...</p>;
  }
  if (error) {
    return <p className="text-sm text-red-600">{error}</p>;
  }
  if (meetings.length === 0) {
    return (
      <p className="text-sm text-slate-400">
        まだ会議情報が検出されていません。メール本文からWeb会議のURL・日時が検出されると
        ここに表示されます。
      </p>
    );
  }

  const now = Date.now();
  const upcoming = meetings.filter((m) => m.meetingAt && new Date(m.meetingAt).getTime() >= now);
  const past = meetings.filter((m) => !m.meetingAt || new Date(m.meetingAt).getTime() < now);

  // upcomingは日時が近い順、pastは新しい順に並べ替える
  upcoming.sort((a, b) => new Date(a.meetingAt!).getTime() - new Date(b.meetingAt!).getTime());
  past.sort((a, b) => {
    const at = a.meetingAt ? new Date(a.meetingAt).getTime() : new Date(a.receivedAt).getTime();
    const bt = b.meetingAt ? new Date(b.meetingAt).getTime() : new Date(b.receivedAt).getTime();
    return bt - at;
  });

  return (
    <div className="space-y-8">
      <section>
        <h2 className="text-sm font-semibold text-slate-700 mb-3">
          今後の予定（{upcoming.length}件）
        </h2>
        {upcoming.length === 0 ? (
          <p className="text-sm text-slate-400">今後の予定はありません。</p>
        ) : (
          <div className="space-y-2">
            {upcoming.map((m) => (
              <MeetingRow key={m.id} meeting={m} isAdmin={isAdmin} />
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-sm font-semibold text-slate-700 mb-3">
          過去の会議・履歴（{past.length}件）
        </h2>
        {past.length === 0 ? (
          <p className="text-sm text-slate-400">過去の会議情報はありません。</p>
        ) : (
          <div className="space-y-2">
            {past.map((m) => (
              <MeetingRow key={m.id} meeting={m} isAdmin={isAdmin} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
