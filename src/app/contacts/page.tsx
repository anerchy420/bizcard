import { ContactList } from "@/components/contacts/ContactList";
import { CsvImportExport } from "@/components/contacts/CsvImportExport";

export default function ContactsPage() {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-bold">連絡先一覧</h1>
        <CsvImportExport />
      </div>
      <ContactList />
    </div>
  );
}
