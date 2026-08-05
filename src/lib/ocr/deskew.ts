import sharp from "sharp";

const COARSE_RANGE_DEG = 90;
const COARSE_STEP_DEG = 1;
const FINE_RANGE_DEG = 1;
const FINE_STEP_DEG = 0.2;
const MIN_CORRECTION_DEG = 0.3;
const ANALYSIS_WIDTH = 600;
const DARKNESS_THRESHOLD = 40; // これ未満の暗さ(白背景相当)は投影計算から除外して高速化する

export type DeskewResult = {
  buffer: Buffer;
  angle: number;
};

// 名刺をやや斜めに撮影した写真のOCR精度低下を防ぐため、
// 1) EXIFの向き情報に基づき正しい向きへ自動補正し、
// 2) 投影プロファイル法（文字列が水平に並ぶと明暗の投影が最も分散する、という性質を利用）
//    で傾き角度を推定し、水平になるよう回転補正してから返す。
export async function deskewImage(inputBuffer: Buffer): Promise<DeskewResult> {
  // .rotate()を引数なしで呼ぶとEXIFのOrientationタグに従って自動回転し、以後の処理では
  // EXIFの向き情報を無視できる（sharpの標準的な使い方）。
  const oriented = await sharp(inputBuffer).rotate().toBuffer();

  const { data, info } = await sharp(oriented)
    .resize({ width: ANALYSIS_WIDTH, withoutEnlargement: true })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const angle = estimateSkewAngle(data, info.width, info.height);

  if (Math.abs(angle) < MIN_CORRECTION_DEG) {
    return { buffer: oriented, angle: 0 };
  }

  // sharpのrotate()は時計回りを正方向とするが、推定角度は反時計回りを正としているため符号を反転する
  const rotated = await sharp(oriented)
    .rotate(-angle, { background: "#ffffff" })
    .toBuffer();

  return { buffer: rotated, angle };
}

export function estimateSkewAngle(gray: Buffer, width: number, height: number): number {
  let bestAngle = 0;
  let bestScore = -Infinity;

  for (let a = -COARSE_RANGE_DEG; a <= COARSE_RANGE_DEG; a += COARSE_STEP_DEG) {
    const score = projectionVariance(gray, width, height, a);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = a;
    }
  }

  const coarseAngle = bestAngle;
  for (let a = coarseAngle - FINE_RANGE_DEG; a <= coarseAngle + FINE_RANGE_DEG; a += FINE_STEP_DEG) {
    const score = projectionVariance(gray, width, height, a);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = a;
    }
  }

  return Math.round(bestAngle * 10) / 10;
}

// 与えられた角度で文字の濃淡を投影した際の分散を返す。
// 文字列がその角度で水平になっているほど、投影の明暗の山谷がくっきりして分散が大きくなる。
function projectionVariance(gray: Buffer, width: number, height: number, angleDeg: number): number {
  const theta = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const maxExtent = Math.ceil(Math.sqrt(width * width + height * height));
  const offset = maxExtent;
  const bins = new Float64Array(maxExtent * 2 + 1);

  for (let y = 0; y < height; y++) {
    const rowStart = y * width;
    for (let x = 0; x < width; x++) {
      const darkness = 255 - gray[rowStart + x];
      if (darkness < DARKNESS_THRESHOLD) continue;
      const pos = Math.round(-x * sin + y * cos) + offset;
      bins[pos] += darkness;
    }
  }

  let sum = 0;
  for (let i = 0; i < bins.length; i++) sum += bins[i];
  const mean = sum / bins.length;

  let variance = 0;
  for (let i = 0; i < bins.length; i++) {
    const d = bins[i] - mean;
    variance += d * d;
  }
  return variance / bins.length;
}
