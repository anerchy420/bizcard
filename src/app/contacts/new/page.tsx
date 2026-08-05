import { NewContactPageClient } from "@/components/contacts/NewContactPageClient";

export default function NewContactPage() {
  return (
    <div>
      <h1 className="text-xl font-bold mb-1">名刺の新規登録</h1>
      <p className="text-sm text-slate-500 mb-6">
        名刺画像をアップロードするとOCRで自動入力されます。内容は必ず確認・修正してから登録してください。
      </p>
      <NewContactPageClient />
    </div>
  );
}
