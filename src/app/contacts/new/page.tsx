import { ContactForm } from "@/components/contacts/ContactForm";

export default function NewContactPage() {
  return (
    <div>
      <h1 className="text-xl font-bold mb-1">名刺の新規登録</h1>
      <p className="text-sm text-slate-500 mb-6">
        現時点では手動入力のみ対応しています（OCR自動読み取りは次フェーズで追加予定）。
      </p>
      <ContactForm />
    </div>
  );
}
