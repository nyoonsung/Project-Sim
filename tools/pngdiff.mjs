// PNG → 픽셀 비교 도구 (검증용). 외부 패키지 없이 zlib만 사용.
//   node tools/pngdiff.mjs a.png b.png [threshold]
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";

/** PNG(RGBA/RGB, 8bit, non-interlaced) 디코드 → { w, h, data } */
export function decodePng(buf) {
  let pos = 8, w = 0, h = 0, bitDepth = 8, colorType = 6;
  const idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const type = buf.toString("ascii", pos + 4, pos + 8);
    const data = buf.subarray(pos + 8, pos + 8 + len);
    if (type === "IHDR") {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      bitDepth = data[8]; colorType = data[9];
      if (data[12] !== 0) throw new Error("interlaced PNG 미지원");
      if (bitDepth !== 8) throw new Error("8bit PNG만 지원");
    } else if (type === "IDAT") idat.push(data);
    else if (type === "IEND") break;
    pos += 12 + len;
  }
  const bpp = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 0 ? 1 : 0;
  if (!bpp) throw new Error("colorType " + colorType + " 미지원");
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(h * stride);
  let sp = 0;
  for (let y = 0; y < h; y++) {
    const filter = raw[sp++];
    const row = raw.subarray(sp, sp + stride); sp += stride;
    const cur = out.subarray(y * stride, (y + 1) * stride);
    const prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0;
      const b = prev ? prev[x] : 0;
      const c = prev && x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[x] = v & 255;
    }
  }
  return { w, h, bpp, data: out };
}

/** 두 PNG의 다른 픽셀 수와 평균 색차 */
export function compare(fileA, fileB, threshold = 18) {
  const A = decodePng(readFileSync(fileA)), B = decodePng(readFileSync(fileB));
  if (A.w !== B.w || A.h !== B.h) return { error: "크기 다름", a: [A.w, A.h], b: [B.w, B.h] };
  let diff = 0, sum = 0, n = 0;
  for (let i = 0; i < A.data.length; i += A.bpp) {
    const d = Math.abs(A.data[i] - B.data[i]) + Math.abs(A.data[i + 1] - B.data[i + 1]) + Math.abs(A.data[i + 2] - B.data[i + 2]);
    sum += d; n++;
    if (d > threshold) diff++;
  }
  return { w: A.w, h: A.h, pixels: n, diff, ratio: +(diff / n).toFixed(4), meanDiff: +(sum / n).toFixed(2) };
}

/** 영역 평균 밝기·색 (검증용) */
export function regionMean(file, x0, y0, x1, y1) {
  const A = decodePng(readFileSync(file));
  let r = 0, g = 0, b = 0, n = 0;
  for (let y = Math.max(0, y0); y < Math.min(A.h, y1); y++) {
    for (let x = Math.max(0, x0); x < Math.min(A.w, x1); x++) {
      const i = (y * A.w + x) * A.bpp;
      r += A.data[i]; g += A.data[i + 1]; b += A.data[i + 2]; n++;
    }
  }
  return n ? { r: +(r / n).toFixed(1), g: +(g / n).toFixed(1), b: +(b / n).toFixed(1), lum: +((r + g + b) / 3 / n).toFixed(1), n } : null;
}

if (process.argv[1]?.endsWith("pngdiff.mjs")) {
  const [a, b, th] = process.argv.slice(2);
  if (!a || !b) { console.log("사용: node tools/pngdiff.mjs a.png b.png [threshold]"); process.exit(1); }
  console.log(JSON.stringify(compare(a, b, th ? Number(th) : 18)));
}
