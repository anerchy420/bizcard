"use client";

import { useSession, signOut } from "next-auth/react";

export function HeaderNav() {
  const { data: session } = useSession();

  return (
    <nav className="flex items-center gap-4 text-sm text-slate-600">
      <a href="/dashboard" className="hover:text-brand-600">
        ダッシュボード
      </a>
      <a href="/contacts" className="hover:text-brand-600">
        連絡先一覧
      </a>
      <a href="/contacts/new" className="hover:text-brand-600">
        新規登録
      </a>
      <a href="/companies" className="hover:text-brand-600">
        取引先
      </a>
      <a href="/settings/mail" className="hover:text-brand-600">
        メール連携
      </a>
      {session?.user?.role === "ADMIN" && (
        <a href="/settings/users" className="hover:text-brand-600">
          メンバー管理
        </a>
      )}
      {session?.user && (
        <div className="flex items-center gap-3 border-l pl-4">
          <span className="text-slate-500">{session.user.email}</span>
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="hover:text-brand-600"
          >
            ログアウト
          </button>
        </div>
      )}
    </nav>
  );
}
