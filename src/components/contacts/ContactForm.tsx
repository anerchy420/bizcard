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
  cardImageUrl: string;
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
  cardImageUrl: "",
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
    cardImageUrl: c.cardImageUrl ?? "",
    memo: c.memo ?? "",
    tags: c.tags.map((t) => t.tag.name).join(", "),
    nextActionDate: c.nextActionDate ? c.nextActionDate.slice(0, 10) : "",
    nextActionNote: c.nextActionNote ?? "",
  };
}

type OcrExtracted = Partial<
  Pick<
    FormState,
    "lastName" | "firstName" | "companyName" | "department" | "title" | "phone" | "mobilePhone" | "email" | "address"
  >
>;

export function ContactForm({ initial }: { initial?: ContactDto }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(initial ? toFormState(initial) : emptyState);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [duplicateContact, setDuplicateContact] = useState<{ id: string; name: string } | null>(null);

  const isEdit = Boolean(initial);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleImageSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setOcrRunning(true);
    setOcrError(null);
    setOcrNotice(null);

    try {
      const body = new FormData();
      body.append("image", file);

      const res = await fetch("/api/contacts/ocr", { method: "POST", body });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(typeof err?.error === "string" ? err.error : "画像のアップロードに失敗しました");
      }

      const result: { imageUrl: string; extracted: OcrExtracted; ocrError?: string } = await res.json();

      setForm((f) => ({
        ...f,
        cardImageUrl: result.imageUrl,
        // 既に入力済みの項目は上書きしない。空欄のみOCR候補で埋める。
        lastName: f.lastName || result.extracted.lastName || "",
        firstName: f.firstName || result.extracted.firstName || "",
        companyName: f.companyName || result.extracted.companyName || "",
        department: f.department || result.extracted.department || "",
        title: f.title || result.extracted.title || "",
        phone: f.phone || result.extracted.phone || "",
        mobilePhone: f.mobilePhone || result.extracted.mobilePhone || "",
        email: f.email || result.extracted.email || "",
        address: f.address || result.extracted.address || "",
      }));

      if (result.ocrError) {
        setOcrError(`画像はアップロードされましたが、OCRに失敗しました: ${result.ocrError}`);
      } else {
        setOcrNotice("OCRで自動入力しました。内容を必ず確認・修正してください。");
      }
    } catch (e) {
      setOcrError(e instanceof Error ? e.message : "画像のアップロードに失敗しました");
    } finally {
      setOcrRunning(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await submit(false);
  }

  async function submit(force: boolean) {
    setSubmitting(true);
    setError(null);
    setDuplicateContact(null);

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
      cardImageUrl: form.cardImageUrl,
      memo: form.memo,
      tags: form.tags
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      nextActionDate: form.nextActionDate,
      nextActionNote: form.nextActionNote,
    };

    try {
      const url =
        !isEdit && force ? "/api/contacts?force=true" : isEdit ? `/api/contacts/${initial!.id}` : "/api/contacts";
      const res = await fetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.status === 409) {
        const err = await res.json().catch(() => null);
        const existing = err?.existingContact;
        if (existing) {
          const name =
            [existing.lastName, existing.firstName].filter(Boolean).join(" ") || existing.email || "既存の連絡先";
          setDuplicateContact({ id: existing.id, name });
        }
        setError(err?.message ?? "同じメールアドレスの連絡先が既に登録されています");
        return;
      }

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
      {duplicateContact && (
        <div className="text-sm rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-700 flex flex-wrap items-center gap-3">
          <a href={`/contacts/${duplicateContact.id}`} className="underline font-medium">
            {duplicateContact.name} の連絡先を確認する
          </a>
          <button
            type="button"
            onClick={() => submit(true)}
            disabled={submitting}
            className="px-3 py-1 rounded-md border border-amber-300 bg-white hover:bg-amber-100 disabled:opacity-50"
          >
            重複を承知で別の連絡先として登録する
          </button>
        </div>
      )}

      <div className="rounded-md border border-dashed p-4 bg-slate-50">
        <label className={label}>名刺画像をアップロード（OCRで自動入力）</label>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleImageSelected}
          disabled={ocrRunning}
          className="block text-sm"
        />
        {ocrRunning && <p className="text-sm text-slate-500 mt-2">OCR実行中...（数秒〜数十秒かかります）</p>}
        {ocrNotice && <p className="text-sm text-brand-700 mt-2">{ocrNotice}</p>}
        {ocrError && <p className="text-sm text-red-600 mt-2">{ocrError}</p>}
        {form.cardImageUrl && (
          <div className="mt-3 flex items-center gap-3">
            {/* ローカルストレージ配信のみのため next/image ではなく素の img を使用 */}
            <img
              src={form.cardImageUrl}
              alt="名刺画像プレビュー"
              className="h-24 w-auto rounded border object-cover"
            />
            <button
              type="button"
              onClick={() => update("cardImageUrl", "")}
              className="text-xs text-slate-500 hover:text-red-600"
            >
              画像を削除
            </button>
          </div>
        )}
      </div>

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
