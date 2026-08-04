import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { UserManagement } from "@/components/settings/UserManagement";

export const dynamic = "force-dynamic";

export default async function UsersSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }
  if (session.user.role !== "ADMIN") {
    redirect("/contacts");
  }

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">メンバー管理</h1>
      <p className="text-sm text-slate-500 mb-6">
        チームで同じ連絡先データベースを共有できます。ADMINのみメンバーの追加・権限変更・削除が可能です。
      </p>
      <UserManagement currentUserId={session.user.id} />
    </div>
  );
}
