// 3D 재질용 절차적 텍스처: 외부 이미지 없이 코드로만 픽셀 노이즈·석판·벽돌·잔디·물결을 생성한다.
// (CSP: script-src 'self' 환경에서도 안전 — 캔버스에 그린 그림을 텍스처로만 사용)
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, LinearFilter, NearestFilter } from "/vendor/three/three.module.js";

const cache = new Map();
let seedState = 1337;
const rnd = () => ((seedState = (seedState * 16807) % 2147483647) / 2147483647);
const hash = (x, y, s = 0) => {
  let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const hex2rgb = (c) => {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const shade = (c, k) => {
  const [r, g, b] = hex2rgb(c);
  return `rgb(${Math.min(255, Math.round(r * k))},${Math.min(255, Math.round(g * k))},${Math.min(255, Math.round(b * k))})`;
};
export const colorOf = (c) => hex2rgb(c);

function canvas(size = 256) {
  const cv = new OffscreenCanvas(size, size);
  return { cv, g: cv.getContext("2d") };
}

function tex(cv, { repeat = 1, nearest = false, aniso = 4 } = {}) {
  const t = new CanvasTexture(cv);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = SRGBColorSpace;
  t.magFilter = nearest ? NearestFilter : LinearFilter;
  t.minFilter = LinearFilter;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

/** 돌바닥: 큰 판석 + 이음새 + 자갈 알갱이. base는 구역 팔레트(어두운→밝은 순) */
export function stoneFloor(palette, opts = {}) {
  const key = "floor|" + palette.join(",") + (opts.slab || "");
  if (cache.has(key)) return cache.get(key);
  const S = 256, { cv, g } = canvas(S);
  const cols = palette.length >= 4 ? palette : [palette[0], palette[0], palette[1], palette[2] ?? palette[1]];
  g.fillStyle = cols[2]; g.fillRect(0, 0, S, S);
  const rows = 4, cell = S / rows;
  for (let j = 0; j < rows; j++) {
    const off = (j % 2) * (cell / 2);
    for (let i = -1; i <= rows; i++) {
      const v = hash(i, j, 9);
      const x0 = i * cell + off + 2, y0 = j * cell + 2, w = cell - 4, h = cell - 4;
      g.fillStyle = v < 0.3 ? cols[1] : v < 0.72 ? cols[0] : cols[3];
      g.fillRect(x0, y0, w, h);
      // 윗면 하이라이트 / 아랫면 그림자
      g.fillStyle = "rgba(255,246,228,0.10)"; g.fillRect(x0, y0, w, 2);
      g.fillStyle = "rgba(0,0,0,0.22)"; g.fillRect(x0, y0 + h - 2, w, 2);
      // 균열·알갱이
      if (v > 0.82) {
        g.strokeStyle = "rgba(0,0,0,0.25)"; g.lineWidth = 1;
        g.beginPath(); let px = x0 + w * 0.2, py = y0 + 4;
        for (let k = 0; k < 5; k++) { px += 6 + hash(i, j, k) * 5; py += (hash(j, i, k) - 0.5) * 10; g.lineTo(px, py); }
        g.stroke();
      }
      for (let k = 0; k < 10; k++) {
        const a = hash(i * 13 + k, j * 7, 21);
        g.fillStyle = a < 0.5 ? "rgba(255,255,255,0.07)" : "rgba(0,0,0,0.16)";
        g.fillRect(x0 + hash(i, k, 31) * w, y0 + hash(k, j, 41) * h, 2, 2);
      }
    }
  }
  const t = tex(cv, { repeat: opts.repeat ?? 1 });
  cache.set(key, t);
  return t;
}

/** 벽돌벽: 위에서 본 윗면 + 옆면 둘 다 쓸 수 있게 같은 팔레트로 */
export function stoneWall(palette, opts = {}) {
  const key = "wall|" + palette.join(",") + (opts.v || "");
  if (cache.has(key)) return cache.get(key);
  const S = 256, { cv, g } = canvas(S);
  const w = palette;
  g.fillStyle = w[3] ?? w[1]; g.fillRect(0, 0, S, S);
  const rh = 16;
  for (let row = 0; row < S / rh; row++) {
    const off = (row % 2) * 16;
    for (let bx = -16; bx < S; bx += 32) {
      const v = hash(bx, row, 5);
      g.fillStyle = v < 0.3 ? w[2] ?? w[1] : v < 0.78 ? w[1] : w[0];
      g.fillRect(bx + off + 1, row * rh + 1, 30, rh - 2);
      g.fillStyle = "rgba(255,255,255,0.06)"; g.fillRect(bx + off + 1, row * rh + 1, 30, 1);
      g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(bx + off + 1, row * rh + rh - 2, 30, 1);
      for (let k = 0; k < 4; k++) {
        g.fillStyle = "rgba(0,0,0,0.12)";
        g.fillRect(bx + off + 3 + hash(bx, row, k) * 24, row * rh + 3 + hash(k, bx, row) * 10, 2, 2);
      }
    }
  }
  const t = tex(cv, { repeat: opts.repeat ?? 1 });
  cache.set(key, t);
  return t;
}

/** 잔디·흙길·광장: 마을 지형용 */
export function ground(kind, palette, opts = {}) {
  const key = "g|" + kind + "|" + palette.join(",");
  if (cache.has(key)) return cache.get(key);
  const S = 256, { cv, g } = canvas(S);
  if (kind === "grass") {
    g.fillStyle = palette[0]; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      const x = rnd() * S, y = rnd() * S, v = rnd();
      g.fillStyle = v < 0.35 ? palette[1] : v < 0.7 ? palette[2] ?? palette[1] : palette[3] ?? palette[1];
      g.fillRect(x, y, 1 + (v > 0.9 ? 1 : 0), 2 + (v > 0.95 ? 1 : 0));
    }
    for (let i = 0; i < 26; i++) {
      const x = rnd() * S, y = rnd() * S;
      g.fillStyle = "rgba(0,0,0,0.10)"; g.beginPath(); g.ellipse(x, y, 10 + rnd() * 12, 5 + rnd() * 6, 0, 0, 7); g.fill();
    }
  } else if (kind === "path") {
    g.fillStyle = palette[0]; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2400; i++) {
      const x = rnd() * S, y = rnd() * S, v = rnd();
      g.fillStyle = v < 0.4 ? palette[1] : v < 0.75 ? palette[2] ?? palette[1] : "rgba(60,40,20,0.35)";
      g.fillRect(x, y, 2 + rnd() * 2, 1 + rnd() * 2);
    }
  } else {
    // 광장: 엇갈린 사암 판석
    g.fillStyle = palette[0]; g.fillRect(0, 0, S, S);
    const cw = 32, chh = 16;
    for (let row = 0; row < S / chh; row++) {
      const off = (row % 2) * (cw / 2);
      for (let bx = -cw; bx < S; bx += cw) {
        const v = hash(bx, row, 6);
        g.fillStyle = v < 0.45 ? palette[1] : v < 0.8 ? palette[2] ?? palette[1] : palette[3] ?? palette[1];
        g.fillRect(bx + off + 1, row * chh + 1, cw - 2, chh - 2);
        g.fillStyle = "rgba(255,248,226,0.14)"; g.fillRect(bx + off + 1, row * chh + 1, cw - 2, 1);
        g.fillStyle = "rgba(70,48,28,0.22)"; g.fillRect(bx + off + 1, row * chh + chh - 2, cw - 2, 1);
      }
    }
  }
  const t = tex(cv, { repeat: opts.repeat ?? 1 });
  cache.set(key, t);
  return t;
}

/** 물: 사인파 잔물결 + 밝은 하이라이트 (UV 스크롤로 흐르게) */
export function waterTex(accent = "#3a86c0") {
  const key = "water|" + accent;
  if (cache.has(key)) return cache.get(key);
  const S = 128, { cv, g } = canvas(S);
  g.fillStyle = "#16344c"; g.fillRect(0, 0, S, S);
  g.fillStyle = accent; g.globalAlpha = 0.35; g.fillRect(0, 0, S, S); g.globalAlpha = 1;
  for (let i = 0; i < 90; i++) {
    const y = rnd() * S, x = rnd() * S, w = 6 + rnd() * 20;
    g.strokeStyle = rnd() < 0.5 ? "rgba(180,230,255,0.28)" : "rgba(120,190,240,0.18)";
    g.lineWidth = 1 + (rnd() < 0.2 ? 1 : 0);
    g.beginPath(); g.moveTo(x, y);
    g.quadraticCurveTo(x + w / 2, y - 2, x + w, y); g.stroke();
  }
  for (let i = 0; i < 30; i++) {
    g.fillStyle = "rgba(220,245,255,0.35)";
    g.fillRect(rnd() * S, rnd() * S, 2, 1);
  }
  const t = tex(cv, { repeat: 1 });
  cache.set(key, t);
  return t;
}

/** 용암·심연 바닥 같은 발광면 */
export function emissiveTex(color, dark = "#120404") {
  const key = "emis|" + color + dark;
  if (cache.has(key)) return cache.get(key);
  const S = 128, { cv, g } = canvas(S);
  g.fillStyle = dark; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) {
    const x = rnd() * S, y = rnd() * S, r = 2 + rnd() * 9;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, color); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const t = tex(cv, { repeat: 1 });
  cache.set(key, t);
  return t;
}

/** 그림자 원반(부드러운 검정) */
export function softShadow() {
  if (cache.has("shadow")) return cache.get("shadow");
  const S = 64, { cv, g } = canvas(S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, "rgba(0,0,0,0.55)");
  gr.addColorStop(0.55, "rgba(0,0,0,0.32)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  cache.set("shadow", t);
  return t;
}

/** 빛 번짐 스프라이트 (가산 합성) */
export function glowSprite(color) {
  const key = "glow|" + color;
  if (cache.has(key)) return cache.get(key);
  const S = 64, { cv, g } = canvas(S);
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, color); gr.addColorStop(0.28, color + "aa"); gr.addColorStop(0.62, color + "33"); gr.addColorStop(1, color + "00");
  g.fillStyle = gr; g.fillRect(0, 0, S, S);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  cache.set(key, t);
  return t;
}

/** 안개/연기용 부드러운 얼룩 (단색, 알파만 사용) */
export function smokeSprite() {
  if (cache.has("smoke")) return cache.get("smoke");
  const S = 64, { cv, g } = canvas(S);
  for (let i = 0; i < 18; i++) {
    const x = S / 2 + (rnd() - 0.5) * 26, y = S / 2 + (rnd() - 0.5) * 26, r = 8 + rnd() * 14;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.30)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  cache.set("smoke", t);
  return t;
}

export function clearTextureCache() { cache.clear(); }

/** 룬 마법진 데칼: 얇은 이중 원 + 표식 (지면에 눕혀 쓴다) */
export function runeTex(color = "#8a6aff") {
  const key = "rune|" + color;
  if (cache.has(key)) return cache.get(key);
  const S = 256, { cv, g } = canvas(S);
  const C = S / 2;
  g.strokeStyle = color; g.lineWidth = 3; g.globalAlpha = 0.55;
  g.beginPath(); g.arc(C, C, S * 0.46, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 1.5; g.globalAlpha = 0.4;
  g.beginPath(); g.arc(C, C, S * 0.40, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.arc(C, C, S * 0.26, 0, Math.PI * 2); g.stroke();
  // 다섯 갈래 표식
  g.globalAlpha = 0.5; g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i <= 5; i++) {
    const q = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
    const x = C + Math.cos(q) * S * 0.40, y = C + Math.sin(q) * S * 0.40;
    i ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.stroke();
  // 가장자리 눈금
  g.globalAlpha = 0.35; g.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const q = (i / 24) * Math.PI * 2;
    const r0 = S * 0.43, r1 = S * 0.465;
    g.beginPath(); g.moveTo(C + Math.cos(q) * r0, C + Math.sin(q) * r0); g.lineTo(C + Math.cos(q) * r1, C + Math.sin(q) * r1); g.stroke();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  cache.set(key, t);
  return t;
}

/** 바닥 무늬 데칼: 구역별 작은 얼룩/균열/이끼 (링이 아니라 바닥에 스며든 느낌) */
export function floorDecalTex(kind = "moss", color = "#8a6aff") {
  const key = "decal|" + kind + "|" + color;
  if (cache.has(key)) return cache.get(key);
  const S = 128, { cv, g } = canvas(S);
  const C = S / 2;
  const pal = {
    moss: ["#4f7a3a", "#6fa060", "#2f4a24"],
    lava: ["#ff7030", "#ffb060", "#8a2a10"],
    frost: ["#a0e0ff", "#6a9ac0", "#2a3a4a"],
    acid: ["#a0d040", "#6a8a20", "#284a10"],
    void: ["#8a6aff", "#4a2a80", "#120820"],
    spark: ["#fff070", "#c0a020", "#4a3a08"],
    holy: ["#ffe8a0", "#c0a860", "#4a3a18"],
    gear: ["#9a9aa8", "#6a6a78", "#2a2a34"],
  }[kind] ?? ["#6a6a78", "#4a4a56", "#20202a"];
  // 바닥에 번진 얼룩 (가장자리로 갈수록 사라짐)
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = Math.pow(rnd(), 0.7) * C * 0.82;
    const x = C + Math.cos(a) * d, y = C + Math.sin(a) * d;
    const r = 4 + rnd() * 16;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const c = pal[i % 3];
    gr.addColorStop(0, c + "cc"); gr.addColorStop(1, c + "00");
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
  }
  // 스민 균열
  g.strokeStyle = pal[2] + "aa"; g.lineWidth = 1 + rnd() * 1.6;
  for (let i = 0; i < 3; i++) {
    let x = C + (rnd() - 0.5) * S * 0.7, y = C + (rnd() - 0.5) * S * 0.7;
    g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 3; k++) { x += (rnd() - 0.5) * 26; y += (rnd() - 0.5) * 26; g.lineTo(x, y); }
    g.stroke();
  }
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace;
  cache.set(key, t);
  return t;
}
