import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { SettingsTabs } from "@/components/settings/SettingsTabs";

export default async function SettingsLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <div>
      <h1 className="text-xl font-bold mb-4">設定</h1>
      <SettingsTabs isAdmin={isAdmin} />
      {children}
    </div>
  );
}
