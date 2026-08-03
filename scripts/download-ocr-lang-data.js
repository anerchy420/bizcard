// Tesseract.js 用の言語データ（学習済みモデル）をローカルにダウンロードする。
// 一度取得しておけば、アプリの実行時は外部ネットワークに一切アクセスせず
// OCRが完結する（閉域網でのセットアップを想定）。
const fs = require("fs");
const path = require("path");
const https = require("https");

const OUT_DIR = process.env.OCR_LANG_PATH || path.join(__dirname, "..", "ocr-data");
const LANGS = (process.env.OCR_LANGS || "eng,jpn").split(",");
const BASE_URL = "https://raw.githubusercontent.com/naptha/tessdata/gh-pages/4.0.0_fast";

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`Failed to download ${url}: HTTP ${res.statusCode}`));
          return;
        }
        res.pipe(file);
        file.on("finish", () => file.close(resolve));
      })
      .on("error", reject);
  });
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });

  for (const lang of LANGS) {
    const dest = path.join(OUT_DIR, `${lang}.traineddata.gz`);
    if (fs.existsSync(dest)) {
      console.log(`[skip] ${lang}.traineddata.gz already exists`);
      continue;
    }
    console.log(`[download] ${lang}.traineddata.gz ...`);
    await download(`${BASE_URL}/${lang}.traineddata.gz`, dest);
    console.log(`[done] ${lang}.traineddata.gz`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
