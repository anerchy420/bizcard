"use client";

import { useState } from "react";
import { ContactForm } from "@/components/contacts/ContactForm";
import { BatchCardUpload } from "@/components/contacts/BatchCardUpload";

export function NewContactPageClient() {
  const [mode, setMode] = useState<"single" | "batch">("single");

  return (
    <div>
      <div className="flex items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setMode("single")}
          className={`px-3 py-1.5 rounded-md border ${
            mode === "single" ? "bg-brand-600 text-white border-brand-600" : "bg-white text-slate-600"
          }`}
        >
          1件ずつ登録
        </button>
        <button
          type="button"
          onClick={() => setMode("batch")}
          className={`px-3 py-1.5 rounded-md border ${
            mode === "batch" ? "bg-brand-600 text-white border-brand-600" : "bg-white text-slate-600"
          }`}
        >
          名刺をまとめてアップロード
        </button>
      </div>

      {mode === "single" ? <ContactForm /> : <BatchCardUpload />}
    </div>
  );
}
