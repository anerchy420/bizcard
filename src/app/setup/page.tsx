import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { SetupForm } from "@/components/auth/SetupForm";

// ユーザー数は常に最新の状態で判定する必要があるため、静的プリレンダーさせない。
export const dynamic = "force-dynamic";

export default async function SetupPage() {
  const userCount = await prisma.user.count();
  if (userCount > 0) {
    redirect("/login");
  }

  return (
    <div className="max-w-sm mx-auto mt-16">
      <h1 className="text-xl font-bold mb-2">初期セットアップ</h1>
      <p className="text-sm text-slate-600 mb-6">
        最初の管理者アカウントを作成してください。この画面はまだユーザーが1人も
        登録されていない場合にのみ表示されます。
      </p>
      <SetupForm />
    </div>
  );
}
