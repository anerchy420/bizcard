import { prisma } from "@/lib/prisma";
import { sendSlackNotification } from "@/lib/notify/slack";

const NOTIFICATION_STATE_ID = "singleton";

// 次回アクション予定日を過ぎている連絡先（=フォロー漏れ）を取得する。
export async function getOverdueContacts() {
  return prisma.contact.findMany({
    where: { nextActionDate: { lt: new Date() } },
    include: { company: true },
    orderBy: { nextActionDate: "asc" },
  });
}

function todayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// Slackへの通知は1日1回まで（SLACK_WEBHOOK_URL未設定なら何もしない）。
// 最終通知日時はDBに保存するため、プロセス再起動をまたいでも重複送信されない。
// アプリ内では一覧画面の「フォロー漏れ」フィルタで常に確認できるため、
// Slack通知はあくまで任意のオプション機能という位置づけ。
export async function checkAndNotifyOverdueFollowUps(): Promise<void> {
  if (!process.env.SLACK_WEBHOOK_URL) return;

  const state = await prisma.notificationState.findUnique({
    where: { id: NOTIFICATION_STATE_ID },
  });
  const now = new Date();
  if (state?.slackFollowUpNotifiedAt && todayKey(state.slackFollowUpNotifiedAt) === todayKey(now)) {
    return;
  }

  const overdue = await getOverdueContacts();
  if (overdue.length === 0) return;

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
    await prisma.notificationState.upsert({
      where: { id: NOTIFICATION_STATE_ID },
      update: { slackFollowUpNotifiedAt: now },
      create: { id: NOTIFICATION_STATE_ID, slackFollowUpNotifiedAt: now },
    });
  } catch (e) {
    console.error("[slack-notify] failed:", e);
  }
}
