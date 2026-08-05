"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type BatchStatus = "uploading" | "ocr_failed" | "ready" | "saving" | "saved" | "duplicate" | "save_failed";

type BatchItem = {
  id: string;
  previewUrl: string;
  status: BatchStatus;
  imageUrl?: string;
  lastName: string;
  firstName: string;
  companyName: string;
  email: string;
  phone: string;
  title: string;
  message?: string;
  savedContactId?: string;
  duplicateContact?: { id: string; name: string };
};

// 複数の名刺画像をまとめてアップロードし、1枚ずつOCRで下書きを作ってから
// 内容を確認・修正してまとめて登録できるようにする画面。
// 1枚の写真の中に複数の名刺が写っているケースの自動検出・分割には対応せず、
// 「名刺を1枚ずつ撮った写真を何枚もまとめて処理したい」というニーズに対応する。
export function BatchCardUpload() {
  const router = useRouter();
  const [items, setItems] = useState<BatchItem[]>([]);
  const [savingAll, setSavingAll] = useState(false);

  function update(id: string, patch: Partial<BatchItem>) {
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  }

  async function handleFilesSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const newItems: BatchItem[] = files.map((file) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      previewUrl: URL.createObjectURL(file),
      status: "uploading",
      lastName: "",
      firstName: "",
      companyName: "",
      email: "",
      phone: "",
      title: "",
    }));

    setItems((prev) => [...prev, ...newItems]);
    e.target.value = "";

    // サーバー負荷を抑えるため1枚ずつ順番にOCR処理する
    for (let i = 0; i < files.length; i++) {
      await processOne(files[i], newItems[i].id);
    }
  }

  async function processOne(file: File, itemId: string) {
    try {
      const body = new FormData();
      body.append("image", file);
      const res = await fetch("/api/contacts/ocr", { method: "POST", body });
      if (!res.ok) {
        update(itemId, { status: "ocr_failed", message: "アップロードに失敗しました" });
        return;
      }
      const result: {
        imageUrl: string;
        extracted: Partial<{
          lastName: string;
          firstName: string;
          companyName: string;
          email: string;
          phone: string;
          title: string;
        }>;
        ocrError?: string;
      } = await res.json();

      update(itemId, {
        status: "ready",
        imageUrl: result.imageUrl,
        lastName: result.extracted.lastName ?? "",
        firstName: result.extracted.firstName ?? "",
        companyName: result.extracted.companyName ?? "",
        email: result.extracted.email ?? "",
        phone: result.extracted.phone ?? "",
        title: result.extracted.title ?? "",
        message: result.ocrError ? "OCRに失敗しました。内容を手動で入力してください。" : undefined,
      });
    } catch {
      update(itemId, { status: "ocr_failed", message: "アップロードに失敗しました" });
    }
  }

  async function saveOne(item: BatchItem, force = false) {
    update(item.id, { status: "saving", message: undefined });
    try {
      const res = await fetch(force ? "/api/contacts?force=true" : "/api/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lastName: item.lastName,
          firstName: item.firstName,
          companyName: item.companyName,
          email: item.email,
          phone: item.phone,
          title: item.title,
          cardImageUrl: item.imageUrl ?? "",
        }),
      });

      if (res.status === 409) {
        const err = await res.json().catch(() => null);
        const existing = err?.existingContact;
        const name = existing
          ? [existing.lastName, existing.firstName].filter(Boolean).join(" ") || existing.email || "既存の連絡先"
          : "既存の連絡先";
        update(item.id, {
          status: "duplicate",
          duplicateContact: existing ? { id: existing.id, name } : undefined,
          message: err?.message ?? "同じメールアドレスの連絡先が既に登録されています",
        });
        return;
      }

      if (!res.ok) {
        update(item.id, { status: "save_failed", message: "保存に失敗しました" });
        return;
      }

      const saved = await res.json();
      update(item.id, { status: "saved", savedContactId: saved.id, message: undefined });
    } catch {
      update(item.id, { status: "save_failed", message: "保存に失敗しました" });
    }
  }

  async function saveAllReady() {
    setSavingAll(true);
    const targets = items.filter((it) => it.status === "ready");
    for (const item of targets) {
      await saveOne(item);
    }
    setSavingAll(false);
  }

  const readyCount = items.filter((it) => it.status === "ready").length;
  const field = "w-full rounded-md border px-2 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-dashed p-4 bg-slate-50">
        <label className="block text-sm font-medium text-slate-600 mb-1">
          名刺画像を複数選択してアップロード（1枚ずつOCRで下書きを作成します）
        </label>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          onChange={handleFilesSelected}
          className="block text-sm"
        />
      </div>

      {items.length > 0 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-slate-500">{items.length} 件中 {readyCount} 件が登録待ちです</p>
          <button
            type="button"
            onClick={saveAllReady}
            disabled={readyCount === 0 || savingAll}
            className="px-3 py-1.5 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-50"
          >
            {savingAll ? "登録中..." : "登録待ちをまとめて登録する"}
          </button>
        </div>
      )}

      <div className="space-y-3">
        {items.map((item) => (
          <div key={item.id} className="rounded-md border p-3 flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.previewUrl}
              alt="名刺画像プレビュー"
              className="h-20 w-28 rounded border object-cover shrink-0"
            />

            <div className="flex-1 min-w-0 space-y-2">
              {item.status === "uploading" && <p className="text-sm text-slate-500">OCR実行中...</p>}
              {item.status === "ocr_failed" && <p className="text-sm text-red-600">{item.message}</p>}

              {(item.status === "ready" ||
                item.status === "saving" ||
                item.status === "duplicate" ||
                item.status === "save_failed") && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    <input
                      className={field}
                      placeholder="姓"
                      value={item.lastName}
                      onChange={(e) => update(item.id, { lastName: e.target.value })}
                    />
                    <input
                      className={field}
                      placeholder="名"
                      value={item.firstName}
                      onChange={(e) => update(item.id, { firstName: e.target.value })}
                    />
                    <input
                      className={field}
                      placeholder="会社名"
                      value={item.companyName}
                      onChange={(e) => update(item.id, { companyName: e.target.value })}
                    />
                    <input
                      className={field}
                      placeholder="役職"
                      value={item.title}
                      onChange={(e) => update(item.id, { title: e.target.value })}
                    />
                    <input
                      className={field}
                      placeholder="電話番号"
                      value={item.phone}
                      onChange={(e) => update(item.id, { phone: e.target.value })}
                    />
                    <input
                      className={field}
                      placeholder="メールアドレス"
                      type="email"
                      value={item.email}
                      onChange={(e) => update(item.id, { email: e.target.value })}
                    />
                  </div>

                  {item.message && (
                    <p className={`text-xs ${item.status === "duplicate" ? "text-amber-700" : "text-red-600"}`}>
                      {item.message}
                    </p>
                  )}

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => saveOne(item)}
                      disabled={item.status === "saving"}
                      className="px-3 py-1 rounded-md bg-brand-600 text-white text-xs font-medium disabled:opacity-50"
                    >
                      {item.status === "saving" ? "登録中..." : "この名刺を登録する"}
                    </button>
                    {item.status === "duplicate" && (
                      <>
                        {item.duplicateContact && (
                          <a
                            href={`/contacts/${item.duplicateContact.id}`}
                            className="text-xs text-amber-700 underline"
                          >
                            {item.duplicateContact.name} を確認する
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => saveOne(item, true)}
                          className="px-3 py-1 rounded-md border border-amber-300 bg-white text-xs hover:bg-amber-50"
                        >
                          重複を承知で登録する
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}

              {item.status === "saved" && (
                <p className="text-sm text-brand-700">
                  登録しました。
                  {item.savedContactId && (
                    <a href={`/contacts/${item.savedContactId}`} className="underline ml-1">
                      詳細を見る
                    </a>
                  )}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {items.length > 0 && items.every((it) => it.status === "saved") && (
        <button
          type="button"
          onClick={() => {
            router.push("/contacts");
            router.refresh();
          }}
          className="text-sm text-brand-700 underline"
        >
          連絡先一覧に戻る
        </button>
      )}
    </div>
  );
}
