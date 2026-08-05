import { redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { OrgSettingsForm } from "@/components/settings/OrgSettingsForm";

export const dynamic = "force-dynamic";

export default async function OrganizationSettingsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    redirect("/login");
  }
  if (session.user.role !== "ADMIN") {
    redirect("/contacts");
  }

  return (
    <div>
      <h1 className="text-xl font-bold mb-1">自社情報の設定</h1>
      <p className="text-sm text-slate-500 mb-6">
        名刺OCRの会社名抽出候補から除外したい自社名を登録できます。名刺に自社のロゴ・社名が
        印刷されている場合に、誤って取引先の会社名として読み取られるのを防ぎます。
        正式名称・略称など、名刺に印刷されうる表記をすべて登録してください。
      </p>
      <OrgSettingsForm />
    </div>
  );
}
