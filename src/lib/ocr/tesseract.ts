import path from "path";
import fs from "fs";
import { createWorker } from "tesseract.js";

const langPath = process.env.OCR_LANG_PATH || path.join(process.cwd(), "ocr-data");
const langs = process.env.OCR_LANGS || "jpn+eng";

export type OcrResult = {
  text: string;
  // Tesseractが返す0〜100の読み取り確信度。特定の向き・180度反転の判定に使う。
  confidence: number;
};

// 外部クラウドAPIには依存せず、あらかじめダウンロード済みの言語データを
// ローカルパスから読み込んで完結させる（閉域網でも動作させるため）。
export async function recognizeBusinessCard(image: Buffer | string): Promise<OcrResult> {
  if (!fs.existsSync(langPath)) {
    throw new Error(
      `OCR言語データが見つかりません（${langPath}）。"npm run ocr:setup" を実行してダウンロードしてください。`
    );
  }

  const worker = await createWorker(langs, 1, {
    langPath,
    cachePath: langPath,
    gzip: true,
    logger: () => {},
  });

  try {
    const {
      data: { text, confidence },
    } = await worker.recognize(image);
    return { text, confidence };
  } finally {
    await worker.terminate();
  }
}
