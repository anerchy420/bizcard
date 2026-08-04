// SLACK_WEBHOOK_URLが設定されている場合のみ通知する（任意機能）。
// 未設定でもアプリ内通知（一覧画面のフォロー漏れ表示）だけで完結する設計。
export async function sendSlackNotification(text: string): Promise<void> {
  const webhookUrl = process.env.SLACK_WEBHOOK_URL;
  if (!webhookUrl) return;

  const res = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });

  if (!res.ok) {
    throw new Error(`Slack Webhook failed: HTTP ${res.status}`);
  }
}
