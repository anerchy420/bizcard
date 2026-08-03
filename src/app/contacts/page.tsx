import { ContactList } from "@/components/contacts/ContactList";

export default function ContactsPage() {
  return (
    <div>
      <h1 className="text-xl font-bold mb-4">連絡先一覧</h1>
      <ContactList />
    </div>
  );
}
