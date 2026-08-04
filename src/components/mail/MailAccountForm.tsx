"use client";

import { useEffect, useState } from "react";

type AccountInfo = {
  configured: boolean;
  imapHost?: string;
  imapPort?: number;
  imapUser?: string;
  imapUseTls?: boolean;
  smtpHost?: string | null;
  smtpPort?: number | null;
  smtpUser?: string | null;
  smtpUseTls?: boolean;
  lastSyncedAt?: string | null;
};

type FormState = {
  imapHost: string;
  imapPort: string;
  imapUser: string;
  imapPassword: string;
  imapUseTls: boolean;
  smtpHost: string;
  smtpPort: string;
  smtpUser: string;
  smtpPassword: string;
  smtpUseTls: boolean;
};

const emptyState: FormState = {
  imapHost: "",
  imapPort: "993",
  imapUser: "",
  imapPassword: "",
  imapUseTls: true,
  smtpHost: "",
  smtpPort: "587",
  smtpUser: "",
  smtpPassword: "",
  smtpUseTls: true,
};

export function MailAccountForm() {
  const [form, setForm] = useState<FormState>(emptyState);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const field =
    "w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";
  const label = "block text-sm font-medium text-slate-600 mb-1";

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/mail/account");
        const data: AccountInfo = await res.json();
        if (data.configured) {
          setForm((f) => ({
            ...f,
            imapHost: data.imapHost ?? "",
            imapPort: String(data.imapPort ?? 993),
            imapUser: data.imapUser ?? "",
            imapUseTls: data.imapUseTls ?? true,
            smtpHost: data.smtpHost ?? "",
            smtpPort: data.smtpPort ? String(data.smtpPort) : "587",
            smtpUser: data.smtpUser ?? "",
            smtpUseTls: data.smtpUseTls ?? true,
          }));
          setLastSyncedAt(data.lastSyncedAt ?? null);
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/mail/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imapHost: form.imapHost,
          imapPort: Number(form.imapPort),
          imapUser: form.imapUser,
          imapPassword: form.imapPassword,
          imapUseTls: form.imapUseTls,
          smtpHost: form.smtpHost,
          smtpPort: form.smtpPort ? Number(form.smtpPort) : undefined,
          smtpUser: form.smtpUser,
          smtpPassword: form.smtpPassword,
          smtpUseTls: form.smtpUseTls,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(typeof err?.error === "string" ? err.error : "保存に失敗しました");
      }

      setNotice("メールアカウント設定を保存しました。");
      update("imapPassword", "");
      update("smtpPassword", "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setSaving(false);
    }
  }

  async function handleSync() {
    setSyncing(true);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/mail/sync", { method: "POST" });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(typeof result?.error === "string" ? result.error : "同期に失敗しました");
      }
      setNotice(
        `同期完了: ${result.fetched}件取得 / ${result.matched}件を連絡先に紐付け（メール履歴: 新規${result.created}件・更新${result.updated}件、連絡先を新規自動登録${result.newContacts}件）`
      );
      setLastSyncedAt(new Date().toISOString());
    } catch (e) {
      setError(e instanceof Error ? e.message : "同期に失敗しました");
    } finally {
      setSyncing(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-slate-400">読み込み中...</p>;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <form onSubmit={handleSubmit} className="space-y-6">
        {error && <p className="text-sm text-red-600">{error}</p>}
        {notice && <p className="text-sm text-brand-700">{notice}</p>}

        <section className="space-y-4">
          <h2 className="font-semibold text-sm text-slate-700">IMAP（メール受信）</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className={label}>ホスト</label>
              <input
                className={field}
                placeholder="imap.example.com"
                value={form.imapHost}
                onChange={(e) => update("imapHost", e.target.value)}
                required
              />
            </div>
            <div>
              <label className={label}>ポート</label>
              <input
                type="number"
                className={field}
                value={form.imapPort}
                onChange={(e) => update("imapPort", e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={label}>ユーザー名</label>
              <input
                className={field}
                value={form.imapUser}
                onChange={(e) => update("imapUser", e.target.value)}
                required
              />
            </div>
            <div>
              <label className={label}>パスワード</label>
              <input
                type="password"
                className={field}
                placeholder="変更する場合のみ入力"
                value={form.imapPassword}
                onChange={(e) => update("imapPassword", e.target.value)}
              />
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={form.imapUseTls}
              onChange={(e) => update("imapUseTls", e.target.checked)}
            />
            TLSを使用する（推奨）
          </label>
        </section>

        <section className="space-y-4">
          <h2 className="font-semibold text-sm text-slate-700">SMTP（任意・将来の返信機能用）</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="col-span-2">
              <label className={label}>ホスト</label>
              <input
                className={field}
                placeholder="smtp.example.com"
                value={form.smtpHost}
                onChange={(e) => update("smtpHost", e.target.value)}
              />
            </div>
            <div>
              <label className={label}>ポート</label>
              <input
                type="number"
                className={field}
                value={form.smtpPort}
                onChange={(e) => update("smtpPort", e.target.value)}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className={label}>ユーザー名</label>
              <input
                className={field}
                value={form.smtpUser}
                onChange={(e) => update("smtpUser", e.target.value)}
              />
            </div>
            <div>
              <label className={label}>パスワード</label>
              <input
                type="password"
                className={field}
                placeholder="変更する場合のみ入力"
                value={form.smtpPassword}
                onChange={(e) => update("smtpPassword", e.target.value)}
              />
            </div>
          </div>
        </section>

        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-50"
        >
          {saving ? "保存中..." : "保存する"}
        </button>
      </form>

      <div className="border-t pt-4">
        <p className="text-sm text-slate-500 mb-2">
          最終同期: {lastSyncedAt ? new Date(lastSyncedAt).toLocaleString("ja-JP") : "未実行"}
        </p>
        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="px-4 py-2 rounded-md border text-sm font-medium disabled:opacity-50"
        >
          {syncing ? "同期中..." : "今すぐ同期する"}
        </button>
      </div>
    </div>
  );
}
