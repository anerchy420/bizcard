import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "名刺・連絡先管理",
  description: "名刺情報とメール連絡履歴を一元管理するツール",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>
        <div className="min-h-screen flex flex-col">
          <header className="border-b bg-white">
            <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between">
              <a href="/contacts" className="font-bold text-brand-700 text-lg">
                名刺管理
              </a>
              <nav className="flex gap-4 text-sm text-slate-600">
                <a href="/contacts" className="hover:text-brand-600">
                  連絡先一覧
                </a>
                <a href="/contacts/new" className="hover:text-brand-600">
                  新規登録
                </a>
              </nav>
            </div>
          </header>
          <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-6">{children}</main>
        </div>
      </body>
    </html>
  );
}
