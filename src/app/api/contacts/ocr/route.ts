import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import path from "path";
import fs from "fs/promises";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { recognizeBusinessCard } from "@/lib/ocr/tesseract";
import { extractFields } from "@/lib/ocr/extract";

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

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });

  const filename = `${randomUUID()}${ext}`;
  const filePath = path.join(uploadDir, filename);
  const buffer = Buffer.from(await file.arrayBuffer());
  await fs.writeFile(filePath, buffer);

  const imageUrl = `/uploads/${filename}`;

  try {
    const rawText = await recognizeBusinessCard(filePath);
    const extracted = extractFields(rawText);
    return NextResponse.json({ imageUrl, rawText, extracted });
  } catch (e) {
    return NextResponse.json({
      imageUrl,
      rawText: "",
      extracted: {},
      ocrError: e instanceof Error ? e.message : "OCRに失敗しました",
    });
  }
}
