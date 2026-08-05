"use client";

import { useSession, signOut } from "next-auth/react";

export function HeaderNav() {
  const { data: session } = useSession();

  // 未ログイン（ログイン画面・初回セットアップ画面等）ではメニューを表示しない。
  if (!session?.user) {
    return null;
  }

  return (
    <nav className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-600">
      <a href="/dashboard" className="hover:text-brand-600 whitespace-nowrap">
        ダッシュボード
      </a>
      <a href="/contacts" className="hover:text-brand-600 whitespace-nowrap">
        連絡先一覧
      </a>
      <a href="/contacts/new" className="hover:text-brand-600 whitespace-nowrap">
        新規登録
      </a>
      <a href="/companies" className="hover:text-brand-600 whitespace-nowrap">
        取引先
      </a>
      <a href="/meetings" className="hover:text-brand-600 whitespace-nowrap">
        会議情報
      </a>
      <a href="/settings/mail" className="hover:text-brand-600 whitespace-nowrap">
        設定
      </a>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:border-l sm:pl-4">
        <span className="text-slate-500 whitespace-nowrap">{session.user.email}</span>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="hover:text-brand-600 whitespace-nowrap"
        >
          ログアウト
        </button>
      </div>
    </nav>
  );
}
