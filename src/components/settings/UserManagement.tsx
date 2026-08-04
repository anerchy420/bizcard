"use client";

import { useEffect, useState, useCallback } from "react";

type UserRow = {
  id: string;
  email: string;
  name: string | null;
  role: "ADMIN" | "MEMBER";
  createdAt: string;
};

export function UserManagement({ currentUserId }: { currentUserId: string }) {
  const [users, setUsers] = useState<UserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "MEMBER">("MEMBER");
  const [submitting, setSubmitting] = useState(false);

  const field =
    "w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";
  const label = "block text-sm font-medium text-slate-600 mb-1";

  const fetchUsers = useCallback(async () => {
    const res = await fetch("/api/users");
    if (!res.ok) {
      setError("ユーザー一覧の取得に失敗しました");
      return;
    }
    setUsers(await res.json());
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name: name || undefined, role }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(typeof err?.error === "string" ? err.error : "作成に失敗しました");
      }
      setEmail("");
      setName("");
      setPassword("");
      setRole("MEMBER");
      await fetchUsers();
    } catch (e) {
      setError(e instanceof Error ? e.message : "作成に失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(id: string, newRole: "ADMIN" | "MEMBER") {
    setError(null);
    const res = await fetch(`/api/users/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: newRole }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      setError(typeof err?.error === "string" ? err.error : "権限の変更に失敗しました");
      return;
    }
    await fetchUsers();
  }

  async function handleDelete(id: string) {
    if (!confirm("このユーザーを削除しますか？")) return;
    setError(null);
    const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
    if (!res.ok) {
      const err = await res.json().catch(() => null);
      setError(typeof err?.error === "string" ? err.error : "削除に失敗しました");
      return;
    }
    await fetchUsers();
  }

  return (
    <div className="space-y-8 max-w-2xl">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="space-y-2">
        <h2 className="font-semibold text-sm text-slate-700">メンバー一覧</h2>
        {!users ? (
          <p className="text-sm text-slate-400">読み込み中...</p>
        ) : (
          <div className="border rounded-md divide-y bg-white">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between p-3 text-sm">
                <div>
                  <p className="font-medium">{u.name || "(名前未設定)"}</p>
                  <p className="text-slate-500">{u.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={u.role}
                    onChange={(e) => handleRoleChange(u.id, e.target.value as "ADMIN" | "MEMBER")}
                    disabled={u.id === currentUserId}
                    className="rounded-md border px-2 py-1 text-sm disabled:opacity-50"
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="MEMBER">MEMBER</option>
                  </select>
                  <button
                    onClick={() => handleDelete(u.id)}
                    disabled={u.id === currentUserId}
                    className="text-red-600 hover:underline disabled:opacity-30 disabled:pointer-events-none"
                  >
                    削除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="font-semibold text-sm text-slate-700">メンバーを追加</h2>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className={label}>お名前（任意）</label>
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div>
            <label className={label}>メールアドレス</label>
            <input
              type="email"
              required
              className={field}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div>
            <label className={label}>初期パスワード（8文字以上）</label>
            <input
              type="password"
              required
              minLength={8}
              className={field}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div>
            <label className={label}>権限</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as "ADMIN" | "MEMBER")}
              className={field}
            >
              <option value="MEMBER">MEMBER（一般メンバー）</option>
              <option value="ADMIN">ADMIN（管理者）</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-50"
          >
            {submitting ? "作成中..." : "メンバーを追加"}
          </button>
        </form>
      </div>
    </div>
  );
}
