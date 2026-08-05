import { prisma } from "@/lib/prisma";
import { syncMailAccount } from "@/lib/mail/sync";
import { checkAndNotifyOverdueFollowUps } from "@/lib/notify/followups";

let started = false;

// アプリ内蔵の定期メール同期・フォロー漏れ通知チェック。別途cron等の仕組みを
// 持たない自社サーバー構成でも動作するよう、常駐するNext.jsサーバープロセス内で
// setIntervalする素朴な実装。MAIL_SYNC_INTERVAL_MINUTES=0 で無効化できる。
export function startMailSyncScheduler(): void {
  if (started) return;
  started = true;

  const intervalMinutes = Number(process.env.MAIL_SYNC_INTERVAL_MINUTES ?? "15");
  if (!Number.isFinite(intervalMinutes) || intervalMinutes <= 0) {
    return;
  }

  const intervalMs = intervalMinutes * 60 * 1000;

  const runOnce = async () => {
    let accounts: { id: string; userId: string }[] = [];
    try {
      accounts = await prisma.mailAccount.findMany({ select: { id: true, userId: true } });
    } catch (e) {
      console.error("[mail-sync] failed to list mail accounts:", e);
      return;
    }

    for (const { id, userId } of accounts) {
      try {
        const result = await syncMailAccount(id);
        console.log(
          `[mail-sync] accountId=${id} userId=${userId} fetched=${result.fetched} matched=${result.matched} created=${result.created} updated=${result.updated}`
        );
      } catch (e) {
        console.error(`[mail-sync] accountId=${id} userId=${userId} failed:`, e);
      }
    }

    try {
      await checkAndNotifyOverdueFollowUps();
    } catch (e) {
      console.error("[slack-notify] check failed:", e);
    }
  };

  setInterval(runOnce, intervalMs);
  console.log(`[mail-sync] scheduler started (every ${intervalMinutes} minutes)`);
}
