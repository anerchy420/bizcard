import { MeetingList } from "@/components/meetings/MeetingList";

export default function MeetingsPage() {
  return (
    <div>
      <h1 className="text-xl font-bold mb-1">会議情報</h1>
      <p className="text-sm text-slate-500 mb-6">
        メール本文から検出したWeb会議のURL・日時の一覧です。今後の予定だけでなく、
        過去の会議履歴もあわせて確認できます。ADMINは全メンバー分、それ以外は
        自分が担当している連絡先の分のみ表示されます。
      </p>
      <MeetingList />
    </div>
  );
}
