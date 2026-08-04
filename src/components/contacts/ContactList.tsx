"use client";

import { useEffect, useState, useCallback } from "react";
import { ContactCard } from "./ContactCard";
import { ContactTable } from "./ContactTable";
import type { ContactListResponse } from "@/types/contact";

type ViewMode = "card" | "table";

export function ContactList() {
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [view, setView] = useState<ViewMode>("card");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ContactListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 検索ボックスの入力を300msデバウンスして無駄なリクエストを減らす
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const fetchContacts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set("q", debouncedQuery);
      if (overdueOnly) params.set("overdue", "true");
      params.set("page", String(page));
      params.set("pageSize", "20");

      const res = await fetch(`/api/contacts?${params.toString()}`);
      if (!res.ok) throw new Error("連絡先の取得に失敗しました");
      const json: ContactListResponse = await res.json();
      setData(json);
    } catch (e) {
      setError(e instanceof Error ? e.message : "不明なエラーが発生しました");
    } finally {
      setLoading(false);
    }
  }, [debouncedQuery, overdueOnly, page]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="氏名・会社名・メールアドレスで検索"
          className="w-full sm:w-80 rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300"
        />
        <div className="flex items-center gap-2 text-sm">
          <button
            onClick={() => {
              setOverdueOnly((v) => !v);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-md border ${
              overdueOnly ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-600"
            }`}
          >
            フォロー漏れのみ
          </button>
          <button
            onClick={() => setView("card")}
            className={`px-3 py-1.5 rounded-md border ${
              view === "card" ? "bg-brand-600 text-white border-brand-600" : "bg-white text-slate-600"
            }`}
          >
            カード表示
          </button>
          <button
            onClick={() => setView("table")}
            className={`px-3 py-1.5 rounded-md border ${
              view === "table" ? "bg-brand-600 text-white border-brand-600" : "bg-white text-slate-600"
            }`}
          >
            テーブル表示
          </button>
        </div>
      </div>

      {loading && <p className="text-sm text-slate-400">読み込み中...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}

      {!loading && !error && data && (
        <>
          <p className="text-sm text-slate-500">{data.total} 件中 {data.items.length} 件を表示</p>

          {data.items.length === 0 ? (
            <p className="text-sm text-slate-400 py-8 text-center">
              該当する連絡先がありません。
            </p>
          ) : view === "card" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {data.items.map((c) => (
                <ContactCard key={c.id} contact={c} />
              ))}
            </div>
          ) : (
            <ContactTable contacts={data.items} />
          )}

          {data.totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1 text-sm rounded-md border disabled:opacity-40"
              >
                前へ
              </button>
              <span className="text-sm text-slate-500">
                {data.page} / {data.totalPages}
              </span>
              <button
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => Math.min(data.totalPages, p + 1))}
                className="px-3 py-1 text-sm rounded-md border disabled:opacity-40"
              >
                次へ
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
