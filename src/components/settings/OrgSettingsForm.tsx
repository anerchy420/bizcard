"use client";

import { useEffect, useState, useCallback } from "react";

export function OrgSettingsForm() {
  const [names, setNames] = useState<string[] | null>(null);
  const [newName, setNewName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const field =
    "flex-1 rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";

  const fetchSettings = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/organization");
      if (!res.ok) {
        setError("設定の取得に失敗しました");
        setNames([]);
        return;
      }
      const data = await res.json();
      setNames(data.ownCompanyNames);
    } catch {
      setError("設定の取得に失敗しました");
      setNames([]);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  async function save(nextNames: string[]) {
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/organization", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ownCompanyNames: nextNames }),
      });
      if (!res.ok) {
        throw new Error("保存に失敗しました");
      }
      const data = await res.json();
      setNames(data.ownCompanyNames);
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setSaving(false);
    }
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed || !names) return;
    if (names.includes(trimmed)) {
      setNewName("");
      return;
    }
    await save([...names, trimmed]);
    setNewName("");
  }

  async function handleRemove(name: string) {
    if (!names) return;
    await save(names.filter((n) => n !== name));
  }

  if (!names) {
    return <p className="text-sm text-slate-400">読み込み中...</p>;
  }

  return (
    <div className="max-w-xl space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <form onSubmit={handleAdd} className="flex gap-2">
        <input
          className={field}
          placeholder="例: 株式会社サンプル、Sample Corp."
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
        />
        <button
          type="submit"
          disabled={saving || !newName.trim()}
          className="px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-50"
        >
          追加
        </button>
      </form>

      {names.length === 0 ? (
        <p className="text-sm text-slate-400">まだ登録されていません。</p>
      ) : (
        <ul className="space-y-2">
          {names.map((name) => (
            <li
              key={name}
              className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
            >
              <span>{name}</span>
              <button
                type="button"
                onClick={() => handleRemove(name)}
                disabled={saving}
                className="text-xs text-slate-500 hover:text-red-600 disabled:opacity-50"
              >
                削除
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
