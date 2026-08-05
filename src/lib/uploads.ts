import path from "path";

// 名刺画像はNext.jsのpublicフォルダ配下には置かない。standalone/本番モードの
// 静的配信は起動時に一度だけpublicフォルダをスキャンしたファイル一覧を使うため、
// 実行時にアップロードされたファイルは配信されず404になってしまう（開発モードの
// `next dev`では毎回ディスクを見るため気づきにくい）。そのため専用ディレクトリに
// 保存し、`/api/uploads/[filename]`経由でリクエストの都度読み出して配信する。
export const CARD_UPLOAD_DIR = process.env.CARD_UPLOAD_DIR || path.join(process.cwd(), "uploads", "cards");
