import path from "path";
import fs from "fs";
import { createWorker } from "tesseract.js";

const langPath = process.env.OCR_LANG_PATH || path.join(process.cwd(), "ocr-data");
const langs = process.env.OCR_LANGS || "jpn+eng";

// 外部クラウドAPIには依存せず、あらかじめダウンロード済みの言語データを
// ローカルパスから読み込んで完結させる（閉域網でも動作させるため）。
export async function recognizeBusinessCard(image: Buffer | string): Promise<string> {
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
      data: { text },
    } = await worker.recognize(image);
    return text;
  } finally {
    await worker.terminate();
  }
}
