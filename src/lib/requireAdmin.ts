import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

// ユーザー管理などADMIN限定操作の共通ガード。
// 未ログインならnull、ログイン済みだがMEMBERなら"forbidden"、ADMINならsessionを返す。
export async function requireAdminSession() {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return { status: "unauthenticated" as const };
  }
  if (session.user.role !== "ADMIN") {
    return { status: "forbidden" as const };
  }
  return { status: "ok" as const, session };
}
