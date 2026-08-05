import { prisma } from "@/lib/prisma";
import { sendSlackNotification } from "@/lib/notify/slack";
import type { Contact, Company } from "@prisma/client";

const NOTIFICATION_STATE_ID = "singleton";
// 相手からの最後の受信メールから何日返信していなければ「未返信」とみなすか
const UNREPLIED_THRESHOLD_DAYS = Number(process.env.UNREPLIED_THRESHOLD_DAYS ?? "3");

export type OverdueReason = "next_action" | "unanswered_email";

export type OverdueContact = Contact & {
  company: Company | null;
  overdueReasons: OverdueReason[];
  lastReceivedAt: Date | null;
};

// 相手からの最後の受信メールに対し、閾値日数以上返信できていない連絡先のID→最終受信日時。
// 「返信」は、登録済みメールアカウントに限らず、連絡先本人以外を送信元としその連絡先を
// 宛先に含むメールが受信より後に存在するかで判定する（チームで同じ連絡先DBを共有し、
// 別のメンバーが返信した場合も「返信済み」として扱うため）。
export async function getUnansweredContactIds(): Promise<Map<string, Date>> {
  const contacts = await prisma.contact.findMany({
    where: { email: { not: null } },
    select: { id: true, email: true },
  });
  if (contacts.length === 0) return new Map();

  const thresholdDate = new Date(Date.now() - UNREPLIED_THRESHOLD_DAYS * 24 * 60 * 60 * 1000);
  const result = new Map<string, Date>();

  for (const contact of contacts) {
    if (!contact.email) continue;

    const lastInbound = await prisma.emailThread.findFirst({
      where: { fromAddress: { equals: contact.email, mode: "insensitive" } },
      orderBy: { receivedAt: "desc" },
      select: { receivedAt: true },
    });
    if (!lastInbound || lastInbound.receivedAt > thresholdDate) continue;

    const laterReply = await prisma.emailThread.findFirst({
      where: {
        receivedAt: { gt: lastInbound.receivedAt },
        toAddresses: { contains: contact.email, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (laterReply) continue;

    result.set(contact.id, lastInbound.receivedAt);
  }

  return result;
}

// 次回アクション予定日を過ぎている連絡先、または相手からの最後の受信メールに
// 一定期間返信できていない連絡先（=フォロー漏れ）を取得する。
export async function getOverdueContacts(): Promise<OverdueContact[]> {
  const unanswered = await getUnansweredContactIds();
  const now = new Date();

  const contacts = await prisma.contact.findMany({
    where: {
      OR: [
        { nextActionDate: { lt: now } },
        ...(unanswered.size > 0 ? [{ id: { in: Array.from(unanswered.keys()) } }] : []),
      ],
    },
    include: { company: true },
  });

  return contacts
    .map((c) => {
      const reasons: OverdueReason[] = [];
      if (c.nextActionDate && c.nextActionDate < now) reasons.push("next_action");
      if (unanswered.has(c.id)) reasons.push("unanswered_email");
      return { ...c, overdueReasons: reasons, lastReceivedAt: unanswered.get(c.id) ?? null };
    })
    .sort((a, b) => {
      const aDate = (a.nextActionDate ?? a.lastReceivedAt ?? new Date(0)).getTime();
      const bDate = (b.nextActionDate ?? b.lastReceivedAt ?? new Date(0)).getTime();
      return aDate - bDate;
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
    if (c.overdueReasons.includes("next_action")) {
      const dueDate = c.nextActionDate?.toLocaleDateString("ja-JP") ?? "";
      const note = c.nextActionNote ? `: ${c.nextActionNote}` : "";
      return `- ${company}${name}（次回アクション期限: ${dueDate}）${note}`;
    }
    const receivedDate = c.lastReceivedAt?.toLocaleDateString("ja-JP") ?? "";
    return `- ${company}${name}（${receivedDate}のメールに未返信）`;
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
