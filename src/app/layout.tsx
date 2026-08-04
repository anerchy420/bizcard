import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { HeaderNav } from "@/components/auth/HeaderNav";

export const metadata: Metadata = {
  title: "名刺・連絡先管理",
  description: "名刺情報とメール連絡履歴を一元管理するツール",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <Providers>
          <div className="min-h-screen flex flex-col">
            <header className="border-b bg-white">
              <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <a href="/contacts" className="font-bold text-brand-700 text-lg whitespace-nowrap">
                  名刺管理
                </a>
                <HeaderNav />
              </div>
            </header>
            <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">{children}</main>
          </div>
        </Providers>
      </body>
    </html>
  );
}
