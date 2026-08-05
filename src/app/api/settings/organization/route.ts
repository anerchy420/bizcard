import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/requireAdmin";
import { getOwnCompanyNames, setOwnCompanyNames } from "@/lib/orgSettings";

export const dynamic = "force-dynamic";

// 自社名の設定はOCRの会社名抽出候補から除外するために使う。
// 全員のOCR結果に影響するため、変更はADMINのみに限定する。
export async function GET() {
  const guard = await requireAdminSession();
  if (guard.status === "unauthenticated") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (guard.status === "forbidden") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const ownCompanyNames = await getOwnCompanyNames();
  return NextResponse.json({ ownCompanyNames });
}

export async function PATCH(req: NextRequest) {
  const guard = await requireAdminSession();
  if (guard.status === "unauthenticated") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (guard.status === "forbidden") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  if (!body || !Array.isArray(body.ownCompanyNames) || !body.ownCompanyNames.every((n: unknown) => typeof n === "string")) {
    return NextResponse.json({ error: "ownCompanyNamesは文字列の配列で指定してください" }, { status: 400 });
  }

  const ownCompanyNames = await setOwnCompanyNames(body.ownCompanyNames);
  return NextResponse.json({ ownCompanyNames });
}
