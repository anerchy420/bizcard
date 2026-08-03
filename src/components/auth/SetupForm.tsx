"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export function SetupForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field =
    "w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-300";
  const label = "block text-sm font-medium text-slate-600 mb-1";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, name: name || undefined }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => null);
        throw new Error(
          typeof err?.error === "string" ? err.error : "セットアップに失敗しました"
        );
      }

      const result = await signIn("credentials", {
        email,
        password,
        redirect: false,
      });

      if (result?.error) {
        router.push("/login");
        return;
      }

      router.push("/contacts");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "セットアップに失敗しました");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && <p className="text-sm text-red-600">{error}</p>}

      <div>
        <label className={label}>お名前（任意）</label>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
      </div>

      <div>
        <label className={label}>メールアドレス</label>
        <input
          type="email"
          required
          className={field}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>

      <div>
        <label className={label}>パスワード（8文字以上）</label>
        <input
          type="password"
          required
          minLength={8}
          className={field}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>

      <button
        type="submit"
        disabled={submitting}
        className="w-full px-4 py-2 rounded-md bg-brand-600 text-white text-sm font-medium disabled:opacity-50"
      >
        {submitting ? "作成中..." : "管理者アカウントを作成"}
      </button>
    </form>
  );
}
