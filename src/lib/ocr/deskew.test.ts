import { describe, it, expect } from "vitest";
import { estimateSkewAngle } from "./deskew";

// width x height のグレースケール画像バッファを作り、指定した角度で
// 「水平な文字列」を模した複数の暗い平行線を描画する。
function makeSkewedLinesImage(width: number, height: number, angleDeg: number): Buffer {
  const gray = Buffer.alloc(width * height, 255); // 白背景
  const theta = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(theta);
  const sin = Math.sin(theta);

  // 上から均等に並んだ「行」を、指定角度だけ傾けて描画する
  const rowSpacing = 20;
  for (let rowY = 10; rowY < height - 10; rowY += rowSpacing) {
    for (let x = 5; x < width - 5; x++) {
      // (x, rowY) を原点周りにangleDeg回転させた位置に暗い点を打つ
      const rx = x * cos - rowY * sin;
      const ry = x * sin + rowY * cos;
      const px = Math.round(rx);
      const py = Math.round(ry);
      if (px >= 0 && px < width && py >= 0 && py < height) {
        gray[py * width + px] = 0;
      }
    }
  }
  return gray;
}

describe("estimateSkewAngle", () => {
  it("returns ~0 for an already-horizontal line pattern", () => {
    const gray = makeSkewedLinesImage(300, 200, 0);
    const angle = estimateSkewAngle(gray, 300, 200);
    expect(Math.abs(angle)).toBeLessThanOrEqual(0.5);
  });

  it("detects a positive tilt angle", () => {
    const gray = makeSkewedLinesImage(300, 200, 8);
    const angle = estimateSkewAngle(gray, 300, 200);
    expect(angle).toBeGreaterThan(5);
    expect(angle).toBeLessThan(11);
  });

  it("detects a negative tilt angle", () => {
    const gray = makeSkewedLinesImage(300, 200, -6);
    const angle = estimateSkewAngle(gray, 300, 200);
    expect(angle).toBeLessThan(-3);
    expect(angle).toBeGreaterThan(-9);
  });
});
