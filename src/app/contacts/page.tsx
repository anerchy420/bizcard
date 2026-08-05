import { ContactList } from "@/components/contacts/ContactList";
import { CsvImportExport } from "@/components/contacts/CsvImportExport";
import { getOverdueContacts } from "@/lib/notify/followups";

export const dynamic = "force-dynamic";

export default async function ContactsPage() {
  const overdue = await getOverdueContacts();

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">連絡先一覧</h1>
        <CsvImportExport />
      </div>
      {overdue.length > 0 && (
        <div className="mb-4 text-sm rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-700">
          次回アクション予定日を過ぎている、または相手からのメールに未返信のフォロー漏れが
          {overdue.length} 件あります。「フォロー漏れのみ」で絞り込んで確認できます。
        </div>
      )}
      <ContactList />
    </div>
  );
}
