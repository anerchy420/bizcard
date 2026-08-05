import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import path from "path";
import fs from "fs/promises";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { extractFields } from "@/lib/ocr/extract";
import { deskewImage } from "@/lib/ocr/deskew";
import { resolveUpsideDown } from "@/lib/ocr/orientation";
import { CARD_UPLOAD_DIR } from "@/lib/uploads";
import { getOwnCompanyNames } from "@/lib/orgSettings";

export const runtime = "nodejs";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};
const MAX_SIZE = 10 * 1024 * 1024; // 10MB

// 名刺画像をアップロードし、セルフホストOCR(Tesseract.js)で候補情報を抽出する。
// 抽出結果は必ずフォーム上で人間が確認・修正してから登録する運用を前提とする。
export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("image");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "画像ファイルを指定してください" }, { status: 400 });
  }
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "対応していない画像形式です（JPEG / PNG / WebP のみ）" },
      { status: 400 }
    );
  }
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "ファイルサイズが大きすぎます（10MB以下）" }, { status: 400 });
  }

  await fs.mkdir(CARD_UPLOAD_DIR, { recursive: true });

  const filename = `${randomUUID()}${ext}`;
  const filePath = path.join(CARD_UPLOAD_DIR, filename);
  const rawBuffer = Buffer.from(await file.arrayBuffer());

  // 名刺が斜め・縦（90度単位で回転）に撮影されていてもOCR精度が落ちないよう、
  // 1) EXIFの向き補正+傾き補正（±90度の範囲で軸を検出、src/lib/ocr/deskew.ts）
  // 2) その軸に対して正立か180度逆さまかをOCR確信度で判定（src/lib/ocr/orientation.ts）
  // の2段階で向きを補正してから保存・OCRする。補正に失敗した場合は元画像のまま
  // 処理を続行する（プレビュー表示やOCR自体は補正なしでも可能なため、致命的エラーにはしない）。
  let axisCorrectedBuffer: Buffer = rawBuffer;
  try {
    const result = await deskewImage(rawBuffer);
    axisCorrectedBuffer = result.buffer;
  } catch {
    // 補正できない画像形式等の場合は元画像を使う
  }

  try {
    const oriented = await resolveUpsideDown(axisCorrectedBuffer);

    await fs.writeFile(filePath, oriented.buffer);
    const imageUrl = `/api/uploads/${filename}`;

    // 自社名除外リストの取得に失敗しても（未マイグレーション等）、OCR自体は
    // 独立して成功させる。除外なしで抽出結果を返すだけに留める。
    const excludeCompanyNames = await getOwnCompanyNames().catch(() => []);

    const extracted = extractFields(oriented.text, { excludeCompanyNames });
    return NextResponse.json({ imageUrl, rawText: oriented.text, extracted });
  } catch (e) {
    await fs.writeFile(filePath, axisCorrectedBuffer);
    const imageUrl = `/api/uploads/${filename}`;
    return NextResponse.json({
      imageUrl,
      rawText: "",
      extracted: {},
      ocrError: e instanceof Error ? e.message : "OCRに失敗しました",
    });
  }
}
