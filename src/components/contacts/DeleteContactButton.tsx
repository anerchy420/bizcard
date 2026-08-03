"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function DeleteContactButton({ contactId }: { contactId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    setDeleting(true);
    const res = await fetch(`/api/contacts/${contactId}`, { method: "DELETE" });
    setDeleting(false);
    if (res.ok) {
      router.push("/contacts");
      router.refresh();
    }
  }

  if (!confirming) {
    return (
      <button
        onClick={() => setConfirming(true)}
        className="px-3 py-1.5 text-sm rounded-md border border-red-200 text-red-600 hover:bg-red-50"
      >
        削除
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2 text-sm">
      <span className="text-red-600">本当に削除しますか？</span>
      <button
        onClick={handleDelete}
        disabled={deleting}
        className="px-3 py-1 rounded-md bg-red-600 text-white disabled:opacity-50"
      >
        {deleting ? "削除中..." : "削除する"}
      </button>
      <button onClick={() => setConfirming(false)} className="px-3 py-1 rounded-md border">
        キャンセル
      </button>
    </div>
  );
}
