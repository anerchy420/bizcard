import sharp from "sharp";

const COARSE_RANGE_DEG = 90;
const COARSE_STEP_DEG = 1;
const FINE_RANGE_DEG = 1;
const FINE_STEP_DEG = 0.2;
const MIN_CORRECTION_DEG = 0.3;
const ANALYSIS_WIDTH = 600;
const EDGE_THRESHOLD = 15; // これ未満の局所的な濃淡差(ほぼ均一な領域)は投影計算から除外する
const TRIM_THRESHOLD = 20; // 背景と判定する色差のしきい値（sharpのtrim()に渡す）
const MIN_TRIM_AREA_RATIO = 0.1; // トリミング後の面積がこの比率未満なら誤検出とみなし元画像を使う

export type DeskewResult = {
  buffer: Buffer;
  angle: number;
};

// 名刺をやや斜めに撮影した写真のOCR精度低下を防ぐため、
// 1) EXIFの向き情報に基づき正しい向きへ自動補正し、
// 2) 机や床など背景が写り込んでいる場合は名刺部分だけを自動トリミングし、
// 3) 投影プロファイル法（文字列が水平に並ぶと明暗の投影が最も分散する、という性質を利用）
//    で傾き角度を推定し、水平になるよう回転補正してから返す。
export async function deskewImage(inputBuffer: Buffer): Promise<DeskewResult> {
  // .rotate()を引数なしで呼ぶとEXIFのOrientationタグに従って自動回転し、以後の処理では
  // EXIFの向き情報を無視できる（sharpの標準的な使い方）。
  const oriented = await sharp(inputBuffer).rotate().toBuffer();
  const cropped = await autoCropBackground(oriented);

  const { data, info } = await sharp(cropped)
    .resize({ width: ANALYSIS_WIDTH, withoutEnlargement: true })
    .grayscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const angle = estimateSkewAngle(data, info.width, info.height);

  if (Math.abs(angle) < MIN_CORRECTION_DEG) {
    return { buffer: cropped, angle: 0 };
  }

  // sharpのrotate()は時計回りを正方向とするが、推定角度は反時計回りを正としているため符号を反転する
  const rotated = await sharp(cropped)
    .rotate(-angle, { background: "#ffffff" })
    .toBuffer();

  return { buffer: rotated, angle };
}

// 机や床などの背景が写り込んでいる場合に、名刺と思われる領域だけを自動的に切り出す。
// sharpのtrim()は周辺の均一な背景色を検出して除去する機能で、名刺のように背景と明暗差が
// はっきりしている被写体との相性が良い。ただし名刺が画面いっぱいに写っている場合（背景が
// ほぼ無い場合）は、名刺自体の余白を「背景」と誤認して過剰にトリミングしてしまうことがある
// ため、トリミング後の面積が極端に小さくなるケースは誤検出とみなし元画像のまま返す。
async function autoCropBackground(buffer: Buffer): Promise<Buffer> {
  try {
    const { width, height } = await sharp(buffer).metadata();
    const originalArea = (width ?? 0) * (height ?? 0);
    if (!originalArea) return buffer;

    const trimmed = await sharp(buffer)
      .trim({ threshold: TRIM_THRESHOLD })
      .toBuffer({ resolveWithObject: true });
    const trimmedArea = trimmed.info.width * trimmed.info.height;

    if (trimmedArea / originalArea < MIN_TRIM_AREA_RATIO) {
      return buffer;
    }
    return trimmed.data;
  } catch {
    // 背景と被写体の区別がつかない等でtrim()が失敗した場合は元画像のまま続行する
    return buffer;
  }
}

export function estimateSkewAngle(gray: Buffer, width: number, height: number): number {
  // 単純な明暗（濃淡の絶対値）ではなく局所的な濃淡差（エッジ強度）を重みとして使う。
  // 写真の背景（机等）は名刺の白地より暗いことが多く、明暗ベースだと背景全体が
  // 「文字」として扱われて傾き推定を誤らせてしまう。エッジ強度ベースにすることで、
  // 背景・名刺の余白といった均一な領域は色に関わらず重みがゼロに近くなり、文字の
  // ストロークや名刺の輪郭線など実際に向きの手がかりとなる部分だけが効くようになる。
  const weights = computeEdgeWeights(gray, width, height);

  let bestAngle = 0;
  let bestScore = -Infinity;

  for (let a = -COARSE_RANGE_DEG; a <= COARSE_RANGE_DEG; a += COARSE_STEP_DEG) {
    const score = projectionVariance(weights, width, height, a);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = a;
    }
  }

  const coarseAngle = bestAngle;
  for (let a = coarseAngle - FINE_RANGE_DEG; a <= coarseAngle + FINE_RANGE_DEG; a += FINE_STEP_DEG) {
    const score = projectionVariance(weights, width, height, a);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = a;
    }
  }

  return Math.round(bestAngle * 10) / 10;
}

// 各画素について右隣・下隣との濃淡差を合算し、エッジ強度の重みマップを作る。
function computeEdgeWeights(gray: Buffer, width: number, height: number): Float32Array {
  const weights = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * width;
    for (let x = 0; x < width; x++) {
      const idx = rowStart + x;
      const gx = x + 1 < width ? Math.abs(gray[idx] - gray[idx + 1]) : 0;
      const gy = y + 1 < height ? Math.abs(gray[idx] - gray[idx + width]) : 0;
      const edge = gx + gy;
      weights[idx] = edge < EDGE_THRESHOLD ? 0 : edge;
    }
  }
  return weights;
}

// 与えられた角度でエッジ強度を投影した際の分散を返す。
// 文字列がその角度で水平になっているほど、投影の山谷がくっきりして分散が大きくなる。
function projectionVariance(weights: Float32Array, width: number, height: number, angleDeg: number): number {
  const theta = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);
  const maxExtent = Math.ceil(Math.sqrt(width * width + height * height));
  const offset = maxExtent;
  const bins = new Float64Array(maxExtent * 2 + 1);

  for (let y = 0; y < height; y++) {
    const rowStart = y * width;
    for (let x = 0; x < width; x++) {
      const weight = weights[rowStart + x];
      if (weight === 0) continue;
      const pos = Math.round(-x * sin + y * cos) + offset;
      bins[pos] += weight;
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
