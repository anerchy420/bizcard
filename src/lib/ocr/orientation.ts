import sharp from "sharp";
import { recognizeBusinessCard, type OcrResult } from "./tesseract";

export type OrientedOcrResult = OcrResult & { buffer: Buffer };

// deskewImage()による幾何学的な傾き補正（投影プロファイル法）は、文字列が並ぶ「軸」は
// 正しく検出できるが、その軸に沿って正立しているか180度逆さまかまでは判定できない
// （水平な文字列の投影は上下反転させても同じ分散になるため）。
// そのため、補正後の画像と180度回転させた画像の両方でOCRを実行し、Tesseractの
// 読み取り確信度(confidence)が高い方を採用することで上下判定を行う。
export async function resolveUpsideDown(buffer: Buffer): Promise<OrientedOcrResult> {
  const flippedBuffer = await sharp(buffer).rotate(180, { background: "#ffffff" }).toBuffer();

  const [upright, flipped] = await Promise.all([
    recognizeBusinessCard(buffer),
    recognizeBusinessCard(flippedBuffer),
  ]);

  if (flipped.confidence > upright.confidence) {
    return { ...flipped, buffer: flippedBuffer };
  }
  return { ...upright, buffer };
}
