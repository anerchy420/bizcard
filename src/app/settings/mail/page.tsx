import { MailAccountForm } from "@/components/mail/MailAccountForm";

export default function MailSettingsPage() {
  return (
    <div>
      <h1 className="text-xl font-bold mb-1">メール連携設定</h1>
      <p className="text-sm text-slate-500 mb-6">
        IMAP/SMTPは汎用プロトコルで接続するため、Gmail等の特定クラウドサービスに限らず、
        社内メールサーバーでも設定できます。同期すると、名刺に登録したメールアドレスと
        一致するメールを自動的に連絡先へ紐付けます。会社用・個人用など、複数のメールアドレスを
        使い分けている場合は「別のメールアドレスを追加する」からプロファイルを追加登録できます。
      </p>
      <MailAccountForm />
    </div>
  );
}
