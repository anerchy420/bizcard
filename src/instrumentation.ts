// Next.jsサーバー起動時に一度だけ呼ばれる。バックグラウンド処理（メール定期同期）の起動に使う。
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startMailSyncScheduler } = await import("@/lib/mail/scheduler");
    startMailSyncScheduler();
  }
}
