"use client";

import { useEffect, useState, useCallback } from "react";

type AccountSummary = {
  id: string;
  label: string | null;
  imapHost: string;
  imapPort: number;
  imapUser: string;
  imapUseTls: boolean;
  smtpHost: string | null;
  smtpPort: number | null;
  smtpUser: string | null;
  smtpUseTls: boolean;
  lastSyncedAt: string | null;
};

type FormState = {
  label: string;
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

const emptyForm: FormState = {
  label: "",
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

function toFormState(a: AccountSummary): FormState {
  return {
    label: a.label ?? "",
    imapHost: a.imapHost,
    imapPort: String(a.imapPort),
    imapUser: a.imapUser,
    imapPassword: "",
    imapUseTls: a.imapUseTls,
    smtpHost: a.smtpHost ?? "",
    smtpPort: a.smtpPort ? String(a.smtpPort) : "587",
    smtpUser: a.smtpUser ?? "",
    smtpPassword: "",
    smtpUseTls: a.smtpUseTls,
  };
}

// 1つのアカウントで複数のメールプロファイル（会社用・個人用等の別アドレス）を
// 登録・同期できるようにする管理画面。
export function MailAccountForm() {
  const [accounts, setAccounts] = useState<AccountSummary[] | null>(null);
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const field =
    "w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";
  const label = "block text-sm font-medium text-slate-600 mb-1";

  const fetchAccounts = useCallback(async () => {
    try {
      const res = await fetch("/api/mail/accounts");
      if (!res.ok) {
        setError("メールアカウント一覧の取得に失敗しました");
        setAccounts([]);
        return;
      }
      const data = await res.json();
      setAccounts(data.accounts);
    } catch {
      setError("メールアカウント一覧の取得に失敗しました");
      setAccounts([]);
    }
  }, []);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  function startAdd() {
    setForm(emptyForm);
    setEditingId("new");
    setError(null);
    setNotice(null);
  }

  function startEdit(account: AccountSummary) {
    setForm(toFormState(account));
    setEditingId(account.id);
    setError(null);
    setNotice(null);
  }

  function cancelEdit() {
    setEditingId(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const payload = {
        label: form.label,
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
      };

      const res = await fetch(
        editingId === "new" ? "/api/mail/accounts" : `/api/mail/accounts/${editingId}`,
        {
          method: editingId === "new" ? "POST" : "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(typeof err?.error === "string" ? err.error : "保存に失敗しました");
      }

      setNotice("メールアカウント設定を保存しました。");
      setEditingId(null);
      await fetchAccounts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(accountId: string) {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/mail/accounts/${accountId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("削除に失敗しました");
      if (editingId === accountId) setEditingId(null);
      await fetchAccounts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "削除に失敗しました");
    }
  }

  async function handleSync(accountId: string) {
    setSyncingId(accountId);
    setError(null);
    setNotice(null);

    try {
      const res = await fetch("/api/mail/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountId }),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(typeof result?.error === "string" ? result.error : "同期に失敗しました");
      }
      setNotice(
        `同期完了: ${result.fetched}件取得 / ${result.matched}件を連絡先に紐付け（メール履歴: 新規${result.created}件・更新${result.updated}件、連絡先を新規自動登録${result.newContacts}件）`
      );
      await fetchAccounts();
    } catch (e) {
      setError(e instanceof Error ? e.message : "同期に失敗しました");
    } finally {
      setSyncingId(null);
    }
  }

  if (!accounts) {
    return <p className="text-sm text-slate-400">読み込み中...</p>;
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-brand-700">{notice}</p>}

      <div className="space-y-3">
        {accounts.length === 0 && editingId !== "new" && (
          <p className="text-sm text-slate-400">まだメールアカウントが登録されていません。</p>
        )}

        {accounts.map((account) => (
          <div key={account.id} className="rounded-md border p-3">
            {editingId === account.id ? (
              <MailAccountFields
                form={form}
                update={update}
                onSubmit={handleSubmit}
                onCancel={cancelEdit}
                saving={saving}
                fieldClass={field}
                labelClass={label}
                submitText="更新する"
              />
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-slate-700">
                    {account.label || account.imapUser}
                  </p>
                  <p className="text-xs text-slate-500">
                    {account.imapUser}（{account.imapHost}） / 最終同期:{" "}
                    {account.lastSyncedAt
                      ? new Date(account.lastSyncedAt).toLocaleString("ja-JP")
                      : "未実行"}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleSync(account.id)}
                    disabled={syncingId === account.id}
                    className="px-3 py-1.5 rounded-md border text-xs font-medium disabled:opacity-50"
                  >
                    {syncingId === account.id ? "同期中..." : "今すぐ同期する"}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(account)}
                    className="px-3 py-1.5 rounded-md border text-xs font-medium"
                  >
                    編集
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(account.id)}
                    className="text-xs text-slate-500 hover:text-red-600"
                  >
                    削除
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {editingId === "new" ? (
        <div className="rounded-md border p-3">
          <MailAccountFields
            form={form}
            update={update}
            onSubmit={handleSubmit}
            onCancel={cancelEdit}
            saving={saving}
            fieldClass={field}
            labelClass={label}
            submitText="追加する"
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={startAdd}
          className="px-4 py-2 rounded-md border text-sm font-medium"
        >
          + 別のメールアドレスを追加する
        </button>
      )}
    </div>
  );
}

function MailAccountFields({
  form,
  update,
  onSubmit,
  onCancel,
  saving,
  fieldClass,
  labelClass,
  submitText,
}: {
  form: FormState;
  update: <K extends keyof FormState>(key: K, value: FormState[K]) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
  saving: boolean;
  fieldClass: string;
  labelClass: string;
  submitText: string;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label className={labelClass}>プロファイル名（一覧表示用・任意）</label>
        <input
          className={fieldClass}
          placeholder="例: 会社メール、個人Gmail"
          value={form.label}
          onChange={(e) => update("label", e.target.value)}
        />
      </div>

      <section className="space-y-4">
        <h2 className="font-semibold text-sm text-slate-700">IMAP（メール受信）</h2>
        <div className="grid grid-cols-3 gap-4">
          <div className="col-span-2">
            <label className={labelClass}>ホスト</label>
            <input
              className={fieldClass}
              placeholder="imap.example.com"
              value={form.imapHost}
              onChange={(e) => update("imapHost", e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelClass}>ポート</label>
            <input
              type="number"
              className={fieldClass}
              value={form.imapPort}
              onChange={(e) => update("imapPort", e.target.value)}
              required
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ユーザー名</label>
            <input
              className={fieldClass}
              value={form.imapUser}
              onChange={(e) => update("imapUser", e.target.value)}
              required
            />
          </div>
          <div>
            <label className={labelClass}>パスワード</label>
            <input
              type="password"
              className={fieldClass}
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
            <label className={labelClass}>ホスト</label>
            <input
              className={fieldClass}
              placeholder="smtp.example.com"
              value={form.smtpHost}
              onChange={(e) => update("smtpHost", e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>ポート</label>
            <input
              type="number"
              className={fieldClass}
              value={form.smtpPort}
              onChange={(e) => update("smtpPort", e.target.value)}
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>ユーザー名</label>
            <input
              className={fieldClass}
              value={form.smtpUser}
              onChange={(e) => update("smtpUser", e.target.value)}
            />
          </div>
          <div>
            <label className={labelClass}>パスワード</label>
            <input
              type="password"
              className={fieldClass}
              placeholder="変更する場合のみ入力"
              value={form.smtpPassword}
              onChange={(e) => update("smtpPassword", e.target.value)}
            />
          </div>
        </div>
      </section>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-50"
        >
          {saving ? "保存中..." : submitText}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-md border text-sm font-medium"
        >
          キャンセル
        </button>
      </div>
    </form>
  );
}
