import { prisma } from "@/lib/prisma";
import { sendSlackNotification } from "@/lib/notify/slack";

// 次回アクション予定日を過ぎている連絡先（=フォロー漏れ）を取得する。
export async function getOverdueContacts() {
  return prisma.contact.findMany({
    where: { nextActionDate: { lt: new Date() } },
    include: { company: true },
    orderBy: { nextActionDate: "asc" },
  });
}

let lastNotifiedDateKey: string | null = null;

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

// Slackへの通知は1日1回まで（SLACK_WEBHOOK_URL未設定なら何もしない）。
// アプリ内では一覧画面の「フォロー漏れ」フィルタで常に確認できるため、
// Slack通知はあくまで任意のオプション機能という位置づけ。
export async function checkAndNotifyOverdueFollowUps(): Promise<void> {
  if (!process.env.SLACK_WEBHOOK_URL) return;

  const key = todayKey();
  if (lastNotifiedDateKey === key) return;

  const overdue = await getOverdueContacts();
  if (overdue.length === 0) return;

  lastNotifiedDateKey = key;

  const lines = overdue.slice(0, 20).map((c) => {
    const name = [c.lastName, c.firstName].filter(Boolean).join(" ") || "(氏名未登録)";
    const company = c.company?.name ? `${c.company.name} / ` : "";
    const dueDate = c.nextActionDate?.toLocaleDateString("ja-JP") ?? "";
    const note = c.nextActionNote ? `: ${c.nextActionNote}` : "";
    return `- ${company}${name}（期限: ${dueDate}）${note}`;
  });
  const more = overdue.length > 20 ? `\n...ほか${overdue.length - 20}件` : "";

  const text = `:bell: フォロー漏れが${overdue.length}件あります\n${lines.join("\n")}${more}`;

  try {
    await sendSlackNotification(text);
  } catch (e) {
    console.error("[slack-notify] failed:", e);
  }
}
