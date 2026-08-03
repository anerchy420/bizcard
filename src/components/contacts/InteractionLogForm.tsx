"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const TYPE_OPTIONS = [
  { value: "EMAIL", label: "メール" },
  { value: "PHONE", label: "電話" },
  { value: "MEETING", label: "対面" },
  { value: "OTHER", label: "その他" },
];

export function InteractionLogForm({ contactId }: { contactId: string }) {
  const router = useRouter();
  const [type, setType] = useState("MEETING");
  const [occurredAt, setOccurredAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSubmitting(true);
    await fetch(`/api/contacts/${contactId}/interactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, occurredAt, content }),
    });
    setContent("");
    setSubmitting(false);
    router.refresh();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-2 border rounded-md p-3 bg-slate-50">
      <div className="flex gap-2">
        <select
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="rounded-md border px-2 py-1 text-sm"
        >
          {TYPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <input
          type="date"
          value={occurredAt}
          onChange={(e) => setOccurredAt(e.target.value)}
          className="rounded-md border px-2 py-1 text-sm"
        />
      </div>
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="やり取りの内容を記録..."
        rows={2}
        className="w-full rounded-md border px-2 py-1 text-sm"
      />
      <button
        type="submit"
        disabled={submitting}
        className="px-3 py-1.5 text-sm rounded-md bg-brand-600 text-white disabled:opacity-50"
      >
        履歴を追加
      </button>
    </form>
  );
}
