"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ContactDto } from "@/types/contact";

type FormState = {
  lastName: string;
  firstName: string;
  companyName: string;
  department: string;
  title: string;
  phone: string;
  mobilePhone: string;
  email: string;
  address: string;
  memo: string;
  tags: string; // カンマ区切りで入力してもらい、送信時に配列化する
  nextActionDate: string;
  nextActionNote: string;
};

const emptyState: FormState = {
  lastName: "",
  firstName: "",
  companyName: "",
  department: "",
  title: "",
  phone: "",
  mobilePhone: "",
  email: "",
  address: "",
  memo: "",
  tags: "",
  nextActionDate: "",
  nextActionNote: "",
};

function toFormState(c: ContactDto): FormState {
  return {
    lastName: c.lastName ?? "",
    firstName: c.firstName ?? "",
    companyName: c.company?.name ?? "",
    department: c.department ?? "",
    title: c.title ?? "",
    phone: c.phone ?? "",
    mobilePhone: c.mobilePhone ?? "",
    email: c.email ?? "",
    address: c.address ?? "",
    memo: c.memo ?? "",
    tags: c.tags.map((t) => t.tag.name).join(", "),
    nextActionDate: c.nextActionDate ? c.nextActionDate.slice(0, 10) : "",
    nextActionNote: c.nextActionNote ?? "",
  };
}

export function ContactForm({ initial }: { initial?: ContactDto }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initial ? toFormState(initial) : emptyState);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isEdit = Boolean(initial);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    const payload = {
      lastName: form.lastName,
      firstName: form.firstName,
      companyName: form.companyName,
      department: form.department,
      title: form.title,
      phone: form.phone,
      mobilePhone: form.mobilePhone,
      email: form.email,
      address: form.address,
      memo: form.memo,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      nextActionDate: form.nextActionDate,
      nextActionNote: form.nextActionNote,
    };

    try {
      const res = await fetch(isEdit ? `/api/contacts/${initial!.id}` : "/api/contacts", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(err?.error ? "入力内容を確認してください" : "保存に失敗しました");
      }

      const saved = await res.json();
      router.push(`/contacts/${saved.id}`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "保存に失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  const field =
    "w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";
  const label = "block text-sm font-medium text-slate-600 mb-1";

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-2xl">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={label}>姓</label>
          <input className={field} value={form.lastName} onChange={(e) => update("lastName", e.target.value)} />
        </div>
        <div>
          <label className={label}>名</label>
          <input className={field} value={form.firstName} onChange={(e) => update("firstName", e.target.value)} />
        </div>
      </div>

      <div>
        <label className={label}>会社名</label>
        <input className={field} value={form.companyName} onChange={(e) => update("companyName", e.target.value)} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={label}>部署</label>
          <input className={field} value={form.department} onChange={(e) => update("department", e.target.value)} />
        </div>
        <div>
          <label className={label}>役職</label>
          <input className={field} value={form.title} onChange={(e) => update("title", e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={label}>電話番号</label>
          <input className={field} value={form.phone} onChange={(e) => update("phone", e.target.value)} />
        </div>
        <div>
          <label className={label}>携帯番号</label>
          <input
            className={field}
            value={form.mobilePhone}
            onChange={(e) => update("mobilePhone", e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className={label}>メールアドレス</label>
        <input
          type="email"
          className={field}
          value={form.email}
          onChange={(e) => update("email", e.target.value)}
        />
      </div>

      <div>
        <label className={label}>住所</label>
        <input className={field} value={form.address} onChange={(e) => update("address", e.target.value)} />
      </div>

      <div>
        <label className={label}>タグ（カンマ区切り）</label>
        <input
          className={field}
          placeholder="見込み客, 要フォロー"
          value={form.tags}
          onChange={(e) => update("tags", e.target.value)}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className={label}>次回アクション予定日</label>
          <input
            type="date"
            className={field}
            value={form.nextActionDate}
            onChange={(e) => update("nextActionDate", e.target.value)}
          />
        </div>
        <div>
          <label className={label}>次回アクション内容</label>
          <input
            className={field}
            value={form.nextActionNote}
            onChange={(e) => update("nextActionNote", e.target.value)}
          />
        </div>
      </div>

      <div>
        <label className={label}>メモ</label>
        <textarea
          className={field}
          rows={4}
          value={form.memo}
          onChange={(e) => update("memo", e.target.value)}
        />
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-50"
        >
          {submitting ? "保存中..." : isEdit ? "更新する" : "登録する"}
        </button>
      </div>
    </form>
  );
}
