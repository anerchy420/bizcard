"use client";

import { usePathname } from "next/navigation";

export function SettingsTabs({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  const tabs = [
    { href: "/settings/mail", label: "メール連携" },
    ...(isAdmin ? [{ href: "/settings/organization", label: "自社情報" }] : []),
    ...(isAdmin ? [{ href: "/settings/users", label: "メンバー管理" }] : []),
  ];

  return (
    <div className="flex items-center gap-2 border-b mb-6">
      {tabs.map((tab) => {
        const active = pathname === tab.href;
        return (
          <a
            key={tab.href}
            href={tab.href}
            className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
              active
                ? "border-brand-600 text-brand-700"
                : "border-transparent text-slate-500 hover:text-brand-600"
            }`}
          >
            {tab.label}
          </a>
        );
      })}
    </div>
  );
}
