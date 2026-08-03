"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

type ImportResult = { created: number; updated: number; errors: string[] };

export function CsvImportExport() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    setError(null);
    setResult(null);

    try {
      const body = new FormData();
      body.append("file", file);
      const res = await fetch("/api/contacts/import", { method: "POST", body });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(typeof err?.error === "string" ? err.error : "インポートに失敗しました");
      }
      const json: ImportResult = await res.json();
      setResult(json);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "インポートに失敗しました");
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 text-sm">
        <a
          href="/api/contacts/export"
          className="px-3 py-1.5 rounded-md border bg-white text-slate-600 hover:bg-slate-50"
        >
          CSVエクスポート
        </a>
        <button
          type="button"
          disabled={importing}
          onClick={() => fileInputRef.current?.click()}
          className="px-3 py-1.5 rounded-md border bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-50"
        >
          {importing ? "インポート中..." : "CSVインポート"}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {result && (
        <p className="text-sm text-slate-500">
          インポート完了: 新規 {result.created} 件 / 更新 {result.updated} 件
          {result.errors.length > 0 && `（エラー ${result.errors.length} 件: ${result.errors.slice(0, 3).join(", ")}${result.errors.length > 3 ? " ..." : ""}）`}
        </p>
      )}
    </div>
  );
}
