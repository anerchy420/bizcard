import { prisma } from "@/lib/prisma";

// OrgSettingsは常に id="singleton" の1行のみを使う。
export async function getOwnCompanyNames(): Promise<string[]> {
  const settings = await prisma.orgSettings.findUnique({ where: { id: "singleton" } });
  return settings?.ownCompanyNames ?? [];
}

export async function setOwnCompanyNames(names: string[]): Promise<string[]> {
  const cleaned = Array.from(new Set(names.map((n) => n.trim()).filter(Boolean)));
  const settings = await prisma.orgSettings.upsert({
    where: { id: "singleton" },
    update: { ownCompanyNames: cleaned },
    create: { id: "singleton", ownCompanyNames: cleaned },
  });
  return settings.ownCompanyNames;
}
