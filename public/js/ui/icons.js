// 아이템 아이콘 (작은 픽셀 그림)
import { UNIQUES } from "/shared/uniques.js";

const cache = new Map();
const P = (g, c, x, y, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

// ── 장비 아이콘 (18×18 픽셀 아트)
//  모양을 '재질 채널'로 칠한 뒤 자동으로: 왼쪽 위에서 빛 → 4단계 명암, 재질별 진한 외곽선, 등급별 보석·오라·반짝임
//  재질 색은 모든 25개 재료 단계(아이템 레벨 10단위, 제2 던전 재료 포함)
const N = 18;
const MAT_RAMP = [
  ["#f4d8a8", "#d4a066", "#9a6a3a", "#5e3e1e"], // 나무
  ["#ffe2b0", "#e8a868", "#ae6e36", "#6a3e1a"], // 청동
  ["#ffffff", "#ccd2dc", "#8e96a4", "#525866"], // 철
  ["#ffffff", "#c4dcf2", "#7c9cc0", "#44587c"], // 강철
  ["#f0ffff", "#a0ecff", "#48b4dc", "#226890"], // 미스릴
  ["#b8bcc8", "#6c7080", "#40424e", "#1e1f28"], // 흑철
  ["#f6e6ff", "#cca6ff", "#8a60d4", "#4a2c84"], // 아다만
  ["#fffcf2", "#f2e4c4", "#c8b088", "#86704c"], // 용골
  ["#ffffff", "#fff2c0", "#e8c464", "#a47e30"], // 성은
  ["#ffd0dc", "#ff6a8a", "#c42a4c", "#661028"], // 혼돈
  ["#f0fffc", "#a4f4e4", "#3cbab2", "#126468"], // 심해진주
  ["#fff4ff", "#ffb4f4", "#d26ee4", "#782c96"], // 공명수정
  ["#ffb0a0", "#e04444", "#8c1c26", "#480a12"], // 혈철
  ["#fffcea", "#f2e2aa", "#c2a85e", "#6a5a28"], // 영겁은
  ["#f0f2ff", "#acb4ff", "#6a62e2", "#2e2678"], // 심연 재료 E
  ["#e4efe8", "#879d91", "#465c53", "#1b2825"], // 침식 흑철 I
  ["#c3d8cf", "#78968b", "#3d6257", "#172e29"], // 침식 흑철 II
  ["#d4e7f7", "#78a9d8", "#3c659d", "#172b50"], // 봉인 아다만 I
  ["#e6e1ff", "#a79be8", "#6459aa", "#29244d"], // 봉인 아다만 II
  ["#e2fff1", "#7ad9a8", "#368e70", "#123c35"], // 유리수림 I
  ["#e0fffa", "#68cfc0", "#2e8f88", "#12434a"], // 유리수림 II
  ["#fff5c8", "#e7bd5c", "#8d8a66", "#344958"], // 폭풍시계강 I
  ["#e0f5ff", "#75c9dc", "#3c829b", "#1a354b"], // 폭풍시계강 II
  ["#ffe2f0", "#e85c91", "#9d285e", "#3e1038"], // 혼돈 심장석 I
  ["#ffe8ff", "#c35ecf", "#77317f", "#30133d"], // 혼돈 심장석 II
];
const WOOD = ["#e8b47a", "#b07a44", "#7a4e26", "#4a2c12"];
const GOLD = ["#fff6c0", "#ffd24a", "#d09a1c", "#7e560a"];
const LEATHER = ["#e0b086", "#ae7a4e", "#7a4e2c", "#462a14"];
const STRING = ["#ffffff", "#e8e2d4", "#b8b0a0", "#7a7468"];
const PAPER = ["#fffdf2", "#f2e8cc", "#d2c49c", "#9a8a62"];
const CORE = ["#3a3446", "#26222e", "#18151e", "#0c0a10"];
const GEM = { 일반: null, 희귀: ["#e6f4ff", "#7cc4ff", "#2e7ee0", "#163e8a"], 영웅: ["#fbeaff", "#dc9cff", "#9a50e0", "#4e2290"], 전설: ["#fff4d0", "#ffc04a", "#e07a14", "#82400a"], 신화: ["#fff0f0", "#ff7a8a", "#e02040", "#7a0a20"] };
const AURA = { 전설: "#ffb347", 신화: "#ff4a64", 심연: "#70f4e8", 유니크: "#f044ff" };
const TITLE_AURA = {
  "태초의": "#fff0b0", "몰락한 왕의": "#ff647d", "별을 삼킨": "#c18aff",
  "영원한": "#65d9e5", "잊힌 신의": "#ffe4a0", "끝없는": "#7caaff",
  "심연을 본": "#70f4e8", "황혼의": "#d88aff",
};
// 옷감 색: 등급을 살짝 닮게
const CLOTH = {
  일반: ["#d8dce4", "#9aa2b2", "#626a7c", "#363c4a"],
  희귀: ["#cfe6ff", "#6a9ee0", "#3a62a8", "#1c3466"],
  영웅: ["#eedcff", "#a678d8", "#6a44a0", "#3a2260"],
  전설: ["#fff0d0", "#e0a050", "#a0601e", "#5a320c"],
  신화: ["#ffe0e4", "#e05a6a", "#a02436", "#5a0c1a"],
  심연: ["#e0fffb", "#62cfc3", "#267d7b", "#103a48"],
  유니크: ["#ffe7ff", "#d65be5", "#8031a2", "#321044"],
};

function makeBuf() { return { c: new Array(N * N).fill(null), hi: new Set() }; }
function put(B, x, y, ch) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) B.c[y * N + x] = ch; }
function line(B, x0, y0, x1, y1, ch, w = 1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
  for (let i = 0; i <= n; i++) {
    const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
    for (let a = 0; a < w; a++) for (let b = 0; b < w; b++) put(B, x - (w - 1) / 2 + a, y - (w - 1) / 2 + b, ch);
  }
}
function rect(B, x, y, w, h, ch) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(B, x + i, y + j, ch); }
function disc(B, cx, cy, r, ch, sy = 1) { for (let y = -Math.ceil(r); y <= Math.ceil(r); y++) for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) if ((x * x) + (y * y) / (sy * sy) <= r * r + 0.3) put(B, cx + x, cy + y, ch); }
function poly(B, pts, ch) {
  const ys = pts.map((p) => p[1]), y0 = Math.floor(Math.min(...ys)), y1 = Math.ceil(Math.max(...ys));
  for (let y = y0; y <= y1; y++) for (let x = 0; x < N; x++) {
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y + 0.5) !== (yj > y + 0.5) && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) put(B, x, y, ch);
  }
}
const hl = (B, x, y) => { if (x >= 0 && y >= 0 && x < N && y < N) B.hi.add(y * N + x); };
const bez = (p0, c, p1, t) => [(1 - t) * (1 - t) * p0[0] + 2 * (1 - t) * t * c[0] + t * t * p1[0], (1 - t) * (1 - t) * p0[1] + 2 * (1 - t) * t * c[1] + t * t * p1[1]];

/** 모양 그리기 (채널: M 재질 · W 나무 · G 금 · R 보석 · L 가죽 · C 옷감 · S 줄 · P 종이 · K 어두운 속) */
function shape(B, it) {
  const v = it.variant ?? 0;
  switch (it.slot) {
    case "weapon":
      switch (it.type) {
        case "sword": line(B, 7, 10, 15, 2, "M", 2); for (let k = 0; k < 7; k++) hl(B, 9 + k, 7 - k); line(B, 3, 8, 8, 13, "G", 2); line(B, 5, 12, 2, 15, "W", 2); disc(B, 2, 15, 1, "G"); put(B, 6, 11, "R"); break;
        case "greatsword": line(B, 7, 10, 16, 1, "M", 3); for (let k = 0; k < 8; k++) hl(B, 9 + k, 6 - k); put(B, 16, 0, "M"); line(B, 2, 7, 9, 14, "G", 2); line(B, 5, 12, 2, 15, "W", 2); disc(B, 1.5, 15.5, 1, "G"); put(B, 6, 11, "R"); put(B, 5, 10, "R"); break;
        case "dagger": poly(B, [[7, 10], [13, 3], [14, 4], [8, 11]], "M"); line(B, 7, 10, 14, 3, "M", 2); hl(B, 11, 6); hl(B, 12, 5); line(B, 4, 8, 9, 13, "G", 1); line(B, 6, 11, 3, 14, "L", 2); disc(B, 3, 14, 1, "G"); put(B, 6, 11, "R"); break;
        case "club": line(B, 3, 15, 10, 8, "W", 2); disc(B, 12, 6, 3.6, "W"); for (const [x, y] of [[10, 4], [14, 5], [12, 8], [13, 3], [9, 7]]) put(B, x, y, "M"); line(B, 6, 12, 7, 11, "L", 2); break;
        case "mace": line(B, 3, 15, 10, 8, "W", 1); line(B, 4, 14, 6, 12, "L", 2); disc(B, 12, 6, 3, "M"); for (const [x, y] of [[12, 1], [16, 6], [12, 10], [8, 6], [15, 3], [9, 3]]) put(B, x, y, "M"); put(B, 12, 6, "R"); put(B, 11, 5, "R"); break;
        case "hammer": line(B, 3, 15, 11, 7, "W", 2); line(B, 8, 3, 15, 10, "M", 4); line(B, 9, 5, 13, 9, "K", 1); put(B, 11, 7, "R"); hl(B, 8, 2); hl(B, 9, 2); line(B, 5, 13, 6, 12, "L", 2); break;
        case "staff": line(B, 2, 16, 11, 7, "W", 2); line(B, 4, 14, 5, 13, "L", 2); for (let k = 0; k < 6; k++) { const a = -0.3 + k * 1.15; put(B, 13.5 + Math.cos(a) * 3.2, 4.5 + Math.sin(a) * 3.2, "G"); } disc(B, 13.5, 4.5, 2, "R"); hl(B, 13, 3); break;
        case "bow": {
          const p0 = [4, 16], c = [-1, -1], p1 = [16, 4];
          for (let t = 0; t <= 1; t += 0.02) { const [x, y] = bez(p0, c, p1, t); put(B, x, y, "W"); put(B, x + 0.6, y + 0.6, "W"); }
          line(B, 4, 16, 16, 4, "S", 1);
          for (const t of [0.46, 0.5, 0.54]) { const [x, y] = bez(p0, c, p1, t); put(B, x, y, "L"); put(B, x + 1, y + 1, "L"); }
          put(B, 4, 16, "G"); put(B, 16, 4, "G"); put(B, 3, 16, "G"); put(B, 16, 3, "G");
          line(B, 6, 12, 12, 6, "W", 1); put(B, 13, 5, "M"); put(B, 14, 4, "M"); put(B, 5, 12, "R"); put(B, 6, 13, "R");
          break;
        }
        case "knuckle":
          // 건틀릿 주먹: 접힌 손가락 4개(마디 징) + 엄지 + 손목 보호대
          poly(B, [[4, 5], [14, 5], [15, 7], [15, 11], [4, 12], [3, 8]], "M");
          for (const x of [6.5, 9, 11.5]) line(B, x, 6, x, 10, "K", 1);
          line(B, 4, 11, 11, 11, "M", 2);
          for (const x of [5, 7.6, 10.2, 12.8]) { put(B, x, 4, "M"); hl(B, Math.round(x), 5); }
          rect(B, 5, 13, 9, 4, "L"); line(B, 5, 13, 13, 13, "G", 1); put(B, 9, 15, "R"); put(B, 9, 8, "R");
          break;
      }
      break;
    case "offhand":
      if (it.type === "shield") { poly(B, [[3, 2], [15, 2], [15, 9], [9, 16.5], [3, 9]], "M"); poly(B, [[5, 4], [13, 4], [13, 9], [9, 14], [5, 9]], "C"); line(B, 9, 4, 9, 13, "G", 1); line(B, 5, 7, 13, 7, "G", 1); disc(B, 9, 7, 1.2, "R"); }
      else if (it.type === "quiver") { line(B, 5, 15, 11, 6, "L", 4); line(B, 4, 13, 9, 6, "G", 1); for (const [x, y] of [[9, 2], [12, 3], [14, 5]]) { line(B, x, y, x - 2, y + 4, "W", 1); put(B, x, y, "C"); put(B, x + 1, y - 1, "C"); put(B, x - 1, y - 1, "S"); } put(B, 8, 11, "R"); }
      else if (it.type === "tome") { rect(B, 3, 3, 11, 13, "C"); rect(B, 13, 4, 2, 11, "P"); for (const [x, y] of [[3, 3], [12, 3], [3, 15], [12, 15]]) { put(B, x, y, "G"); } line(B, 5, 3, 5, 15, "G", 1); disc(B, 9, 9, 2, "G"); disc(B, 9, 9, 1, "R"); }
      else { poly(B, [[6, 9], [13, 2], [12, 6], [8, 11]], "M"); line(B, 7, 10, 13, 3, "M", 2); hl(B, 10, 5); hl(B, 11, 4); line(B, 4, 8, 9, 13, "G", 1); line(B, 6, 11, 3, 14, "L", 2); disc(B, 3, 14, 1, "G"); put(B, 6, 11, "R"); }
      break;
    case "helmet":
      if (v === 0) { poly(B, [[9, 0.5], [14, 4], [15.5, 10], [15, 16], [3, 16], [2.5, 10], [4, 4]], "C"); disc(B, 9, 10.5, 3.3, "K", 1.15); line(B, 5, 15, 13, 15, "M", 1); put(B, 9, 15, "R"); put(B, 9, 3, "M"); put(B, 10, 2, "C"); }
      else if (v === 1) { disc(B, 9, 9, 6, "M"); rect(B, 3, 9, 13, 5, "M"); rect(B, 5, 10, 9, 2, "K"); rect(B, 8, 10, 2, 5, "M"); line(B, 9, 2, 9, 9, "G", 1); poly(B, [[9, 1], [14, 0], [12, 3]], "C"); put(B, 9, 5, "R"); }
      else if (v === 2) { disc(B, 9, 8, 4.6, "M"); rect(B, 1, 10, 16, 2, "M"); rect(B, 4, 12, 10, 3, "K"); line(B, 2, 10, 15, 10, "G", 1); put(B, 9, 6, "R"); }
      else { rect(B, 4, 5, 10, 11, "M"); disc(B, 9, 5.5, 5, "M", 0.7); rect(B, 5, 8, 8, 1, "K"); rect(B, 8, 8, 2, 5, "K"); for (const [x, y] of [[5, 12], [6, 14], [12, 14], [13, 12]]) put(B, x, y, "K"); line(B, 9, 2, 9, 6, "G", 1); put(B, 9, 2, "R"); }
      break;
    case "armor":
      if (v === 0) { poly(B, [[4, 3], [14, 3], [16, 6], [14, 8], [14, 16], [4, 16], [4, 8], [2, 6]], "L"); line(B, 9, 4, 9, 15, "K", 1); for (let y = 6; y < 15; y += 2) { put(B, 8, y, "S"); put(B, 10, y, "S"); } rect(B, 4, 12, 11, 1, "M"); put(B, 9, 12, "R"); }
      else if (v === 1) { poly(B, [[4, 3], [14, 3], [16, 7], [14, 9], [14, 16], [4, 16], [4, 9], [2, 7]], "M"); for (let y = 4; y < 16; y++) for (let x = 3; x < 16; x++) if ((x + y) % 2 === 0 && B.c[y * N + x] === "M") B.c[y * N + x] = "K"; rect(B, 4, 12, 11, 1, "L"); put(B, 9, 12, "G"); rect(B, 7, 3, 5, 2, "C"); put(B, 9, 4, "R"); }
      else if (v === 2) { poly(B, [[5, 4], [13, 4], [14, 16], [4, 16]], "M"); disc(B, 3.5, 5.5, 2.6, "M"); disc(B, 14.5, 5.5, 2.6, "M"); line(B, 5, 9, 13, 9, "K", 1); line(B, 5, 12, 13, 12, "K", 1); line(B, 9, 4, 9, 15, "G", 1); put(B, 3, 5, "G"); put(B, 15, 5, "G"); disc(B, 9, 7, 1, "R"); }
      else { poly(B, [[5, 2], [13, 2], [16, 6], [14, 8], [15, 16], [3, 16], [4, 8], [2, 6]], "C"); poly(B, [[7, 2], [11, 2], [9, 6]], "K"); rect(B, 4, 11, 11, 2, "L"); put(B, 9, 11, "G"); put(B, 9, 12, "G"); line(B, 6, 7, 6, 10, "M", 1); line(B, 12, 7, 12, 10, "M", 1); put(B, 9, 8, "R"); }
      break;
    case "trinket":
      if (v === 0) { for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 2; put(B, 9 + Math.cos(a) * 5, 11 + Math.sin(a) * 3.4, "G"); put(B, 9 + Math.cos(a) * 4.4, 11.4 + Math.sin(a) * 3, "G"); } poly(B, [[6, 6], [12, 6], [13, 4], [9, 1], [5, 4]], "M"); disc(B, 9, 4, 2.2, "R"); hl(B, 8, 3); }
      else if (v === 1) { for (let k = 0; k <= 20; k++) { const t = k / 20; const [x, y] = bez([2, 2], [9, 14], [16, 2], t); put(B, x, y, k % 2 ? "G" : "M"); } poly(B, [[9, 9], [12, 12], [9, 17], [6, 12]], "M"); disc(B, 9, 12.5, 1.7, "R"); put(B, 9, 9, "G"); }
      else if (v === 2) { poly(B, [[5, 4], [13, 4], [14, 15], [4, 15]], "P"); line(B, 9, 0, 9, 4, "S", 1); for (const [x, y] of [[7, 7], [9, 6], [11, 7], [9, 9], [7, 11], [11, 11], [9, 13]]) put(B, x, y, "C"); rect(B, 4, 4, 10, 1, "M"); disc(B, 9, 10, 1, "R"); }
      else { for (const cx of [5, 13]) { disc(B, cx, 2.6, 1.6, "G"); put(B, cx, 2.6, "K"); line(B, cx, 4.5, cx, 6.5, "G", 1); poly(B, [[cx, 6.6], [cx + 2.6, 10.4], [cx, 15.2], [cx - 2.6, 10.4]], "R"); put(B, cx, 6.8, "M"); hl(B, cx - 1, 9); } }
      break;
  }
}

function hexToRgb(c) { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
const mix = (a, b, k) => { const A = hexToRgb(a), Bc = hexToRgb(b); return `rgb(${Math.round(A[0] + (Bc[0] - A[0]) * k)},${Math.round(A[1] + (Bc[1] - A[1]) * k)},${Math.round(A[2] + (Bc[2] - A[2]) * k)})`; };

export function matIndex(it) {
  if (Number.isInteger(it.mat) && it.mat >= 0 && it.mat < MAT_RAMP.length) return it.mat;
  return Math.max(0, Math.min(MAT_RAMP.length - 1, Math.floor(((it.ilvl ?? 1) - 1) / 10)));
}
/** 재질의 대표색을 UI 카드의 얇은 장식에 공유한다. */
export function materialAccent(it) {
  return MAT_RAMP[matIndex(it)][1];
}

function artFamily(art) {
  const a = String(art ?? "").toLowerCase();
  const zodiac = {
    "ram-horn":"z-aries", "bull-cuirass":"z-taurus", "twin-stars":"z-gemini",
    "crab-shell":"z-cancer", "lion-crown":"z-leo", "wheat-star":"z-virgo",
    "balance-scales":"z-libra", "scorpion-sting":"z-scorpio", "hunter-star":"z-sagittarius",
    "sea-goat":"z-capricorn", "life-vial":"z-aquarius", "twin-fish":"z-pisces",
    "serpent-star":"z-ophiuchus"
  };
  if (zodiac[a]) return zodiac[a];
  if (/frost|glacier|snow|ice/.test(a)) return "frost";
  if (/storm|thunder|lightning|spire-bolt/.test(a)) return "storm";
  if (/prism|glass|mirror|crystal/.test(a)) return "crystal";
  if (/serpent|snake|ophiuchus|scorpion/.test(a)) return "serpent";
  if (/heart|core|eye|orb|tear|vial|life/.test(a)) return "core";
  if (/blade|sword|spear|fang|sting|gavel|bolt|hand|edge/.test(a)) return "blade";
  if (/wheel|gear|orrery|clock|scales|balance|hourglass/.test(a)) return "wheel";
  if (/wing|plume|veil|mantle|night/.test(a)) return "wing";
  if (/horn|crown|helm|mask|goggle|king|ram|lion/.test(a)) return "crown";
  if (/shell|plate|armor|cuirass|sarcophagus|bark|shroud/.test(a)) return "plate";
  if (/scroll|codex|folio|memory|seal|book|judgement|sigil/.test(a)) return "rune";
  if (/conch|lantern|tide|fish|twin/.test(a)) return "twin";
  if (/flower|blossom|root|vine|wheat/.test(a)) return "bloom";
  if (/star|constell|zodiac|orrery|orbit|hunter/.test(a)) return "star";
  if (/venom|poison|rust|erosion|chaos/.test(a)) return "toxin";
  return "crest";
}

function drawBossGlyph(g, art, col, hi, dark, scale = 1) {
  const fam = artFamily(art);
  const p = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); };
  const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((v, i) => i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.closePath(); g.fill(); };
  const ln = (pts, c, w = 1) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "square"; g.lineJoin = "miter"; g.beginPath(); pts.forEach((v, i) => i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1])); g.stroke(); };
  const diamond = (x, y, rx, ry, c) => poly([[x,y-ry],[x+rx,y],[x,y+ry],[x-rx,y]],c);
  g.save(); g.translate(16, 16); g.scale(scale, scale);
  g.globalAlpha = 0.96;
  if (fam === "z-aries") {
    g.strokeStyle=dark;g.lineWidth=4;g.beginPath();g.moveTo(-2,1);g.bezierCurveTo(-14,-13,-14,7,-4,5);g.stroke();
    g.beginPath();g.moveTo(2,1);g.bezierCurveTo(14,-13,14,7,4,5);g.stroke();
    g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.moveTo(-2,0);g.bezierCurveTo(-10,-9,-10,3,-4,3);g.stroke();
    g.beginPath();g.moveTo(2,0);g.bezierCurveTo(10,-9,10,3,4,3);g.stroke();diamond(0,4,3,4,hi);
  } else if (fam === "z-taurus") {
    poly([[-7,-2],[-13,-9],[-12,-13],[-7,-10],[-4,-4],[4,-4],[7,-10],[12,-13],[13,-9],[7,-2],[6,7],[0,11],[-6,7]],dark);
    poly([[-5,-2],[-10,-8],[-8,-9],[-4,-3],[4,-3],[8,-9],[10,-8],[5,-2],[4,6],[0,8],[-4,6]],col);
    p(-4,1,2,2,hi);p(3,1,2,2,hi);ln([[-3,7],[0,9],[3,7]],hi,1);
  } else if (fam === "z-gemini") {
    for(const x of [-6,6]){p(x-2,-8,4,16,dark);p(x-1,-7,2,13,col);diamond(x,-9,3,3,hi);p(x-1,-1,2,2,"#ffffff");}
    ln([[-3,-2],[3,-2]],hi,2);ln([[-3,5],[3,5]],hi,2);
  } else if (fam === "z-cancer") {
    g.fillStyle=dark;g.beginPath();g.ellipse(0,1,7,8,0,0,Math.PI*2);g.fill();
    g.fillStyle=col;g.beginPath();g.ellipse(0,1,5,6,0,0,Math.PI*2);g.fill();
    for(const side of [-1,1]){ln([[side*5,-4],[side*11,-10],[side*13,-7]],dark,3);ln([[side*5,4],[side*11,9],[side*13,6]],col,2);ln([[side*7,0],[side*12,0]],hi,2);}
    diamond(0,0,3,4,hi);
  } else if (fam === "z-leo") {
    for(let i=0;i<12;i++){const a=i*Math.PI/6;ln([[Math.cos(a)*6,Math.sin(a)*6],[Math.cos(a)*12,Math.sin(a)*12]],i%2?col:dark,3);}
    g.fillStyle=col;g.beginPath();g.arc(0,0,7,0,Math.PI*2);g.fill();
    p(-4,-2,2,2,hi);p(3,-2,2,2,hi);ln([[-3,3],[0,5],[3,3]],dark,1);diamond(0,-1,2,3,hi);
  } else if (fam === "z-virgo") {
    ln([[0,11],[0,-8]],dark,3);ln([[0,10],[0,-7]],hi,1.5);
    for(let i=0;i<5;i++){const y=5-i*3;ln([[0,y],[-6,y-4]],col,2);ln([[0,y-1],[6,y-5]],hi,2);}
    for(let i=0;i<3;i++)diamond(0,-10+i*2,2,3,i===1?"#ffffff":hi);
  } else if (fam === "z-libra") {
    ln([[0,-9],[0,9]],dark,3);ln([[-10,-5],[10,-5]],hi,2);diamond(0,-10,3,3,col);
    for(const x of [-8,8]){ln([[x,-5],[x-3,3],[x+3,3],[x,-5]],col,1.5);ln([[x-4,4],[x+4,4]],hi,2);}
    p(-2,8,4,2,dark);p(-5,10,10,2,hi);
  } else if (fam === "z-scorpio") {
    ln([[-8,5],[-5,-2],[0,1],[5,-3],[6,-9],[11,-11]],dark,4);ln([[-8,5],[-5,-2],[0,1],[5,-3],[6,-9],[11,-11]],col,2);
    poly([[9,-13],[14,-12],[12,-7]],hi);for(const x of [-8,8]){ln([[x,5],[x*1.25,9]],dark,2);p(x-2,3,4,2,col);}
    diamond(-8,5,3,3,hi);
  } else if (fam === "z-sagittarius") {
    g.strokeStyle=dark;g.lineWidth=3;g.beginPath();g.arc(-3,0,11,-1.25,1.25);g.stroke();
    g.strokeStyle=col;g.lineWidth=1.5;g.beginPath();g.arc(-3,0,10,-1.2,1.2);g.stroke();
    ln([[-2,-10],[11,10]],hi,2);poly([[11,10],[5,7],[9,4]],"#ffffff");ln([[-6,-6],[-2,-10]],dark,2);ln([[-6,6],[-2,10]],dark,2);
  } else if (fam === "z-capricorn") {
    poly([[-9,7],[-11,0],[-6,-4],[0,-2],[3,-8],[8,-11],[11,-8],[6,-4],[4,4],[10,8],[5,12],[0,8],[-4,10]],dark);
    poly([[-7,6],[-8,1],[-4,-2],[1,0],[4,-6],[8,-8],[7,-5],[2,2],[3,5],[7,8],[4,9],[0,6],[-3,8]],col);
    ln([[4,-6],[11,-13]],hi,2);diamond(-5,2,2,3,hi);
  } else if (fam === "z-aquarius") {
    poly([[-7,-9],[7,-9],[5,3],[0,8],[-5,3]],dark);poly([[-5,-7],[5,-7],[4,2],[0,6],[-4,2]],col);
    ln([[-4,-4],[4,-4]],hi,1);ln([[-7,8],[-3,11],[1,8],[5,11],[9,8]],hi,2);
    ln([[-8,12],[-4,14],[0,12],[4,14],[8,12]],col,1.5);diamond(0,-3,2,3,"#ffffff");
  } else if (fam === "z-pisces") {
    for(const side of [-1,1]){g.strokeStyle=dark;g.lineWidth=4;g.beginPath();g.arc(side*4,0,6,side===-1?-.9:Math.PI-.9,side===-1?Math.PI+.9:Math.PI*2+.9);g.stroke();
      g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.arc(side*4,0,5,side===-1?-.9:Math.PI-.9,side===-1?Math.PI+.9:Math.PI*2+.9);g.stroke();}
    ln([[-1,-1],[1,1]],hi,2);diamond(-7,0,2,3,hi);diamond(7,0,2,3,hi);
  } else if (fam === "z-ophiuchus") {
    g.strokeStyle=dark;g.lineWidth=5;g.beginPath();g.moveTo(-7,9);g.bezierCurveTo(-13,1,8,4,3,-5);g.bezierCurveTo(0,-11,9,-12,11,-7);g.stroke();
    g.strokeStyle=col;g.lineWidth=2.5;g.beginPath();g.moveTo(-7,9);g.bezierCurveTo(-13,1,8,4,3,-5);g.bezierCurveTo(0,-11,9,-12,11,-7);g.stroke();
    ln([[0,10],[0,-12]],hi,2);poly([[8,-11],[14,-13],[12,-7]],hi);p(10,-10,2,2,"#ffffff");
  } else if (fam === "frost") {
    poly([[0,-13],[3,-5],[10,-9],[6,-2],[13,0],[6,2],[10,9],[3,5],[0,13],[-3,5],[-10,9],[-6,2],[-13,0],[-6,-2],[-10,-9],[-3,-5]],dark);
    poly([[0,-10],[2,-3],[8,-6],[4,-1],[10,0],[4,1],[8,6],[2,3],[0,10],[-2,3],[-8,6],[-4,1],[-10,0],[-4,-1],[-8,-6],[-2,-3]],col);
    ln([[-1,-8],[0,8]],hi,2);ln([[-8,-1],[8,1]],hi,2);diamond(0,0,2,4,"#ffffff");
  } else if (fam === "storm") {
    poly([[2,-13],[9,-13],[2,-2],[9,-2],[-5,13],[-2,3],[-9,3]],dark);
    poly([[2,-10],[6,-10],[0,-1],[6,-1],[-3,9],[-1,1],[-6,1]],col);
    ln([[2,-9],[0,-2],[-4,2]],hi,2);p(-11,-8,3,2,hi);p(8,7,3,2,"#ffffff");
  } else if (fam === "crystal") {
    poly([[0,-13],[8,-6],[7,5],[0,13],[-7,5],[-8,-6]],dark);
    poly([[0,-10],[5,-5],[4,4],[0,9],[-4,4],[-5,-5]],col);
    poly([[0,-10],[0,9],[-4,4],[-5,-5]],hi);ln([[0,-10],[5,-5],[4,4],[0,9]],"#ffffff",1);
    p(-12,0,3,2,hi);p(9,-2,3,2,hi);
  } else if (fam === "serpent") {
    g.strokeStyle=dark;g.lineWidth=5;g.beginPath();g.arc(0,1,9,-2.5,2.5);g.stroke();
    g.strokeStyle=col;g.lineWidth=3;g.beginPath();g.arc(0,1,8,-2.45,2.35);g.stroke();
    poly([[2,-9],[11,-12],[9,-5],[4,-3]],dark);poly([[4,-9],[9,-10],[7,-6],[4,-5]],hi);
    p(6,-8,2,2,"#ffffff");diamond(-3,2,3,4,hi);
  } else if (fam === "core") {
    g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, 8, 0, Math.PI * 2); g.stroke();
    poly([[0,-9],[7,-3],[5,6],[0,10],[-5,6],[-7,-3]], dark);
    diamond(0, 0, 4, 7, hi); p(-1,-4,2,5,"#ffffff");
    p(-13,-2,3,1,col); p(10,3,3,1,hi);
  } else if (fam === "blade") {
    poly([[-10,9],[-4,2],[4,-10],[9,-13],[11,-10],[3,2],[-4,10]], dark);
    poly([[-7,7],[-2,2],[5,-9],[8,-10],[7,-6],[0,5],[-4,9]], col);
    ln([[-2,3],[6,-9]], hi, 1.5); ln([[-9,5],[-3,11],[1,7]], dark, 3);
    p(-10,4,7,2,hi); diamond(-4,9,2,2,hi); p(5,-6,2,2,"#ffffff");
  } else if (fam === "wheel") {
    g.strokeStyle = dark; g.lineWidth = 5; g.beginPath(); g.arc(0,0,9,0,Math.PI*2); g.stroke();
    g.strokeStyle = col; g.lineWidth = 2; g.beginPath(); g.arc(0,0,8,0,Math.PI*2); g.stroke();
    for(let i=0;i<8;i++){const a=i*Math.PI/4;ln([[Math.cos(a)*8,Math.sin(a)*8],[Math.cos(a)*13,Math.sin(a)*13]],hi,2);}
    g.fillStyle=dark;g.beginPath();g.arc(0,0,4,0,Math.PI*2);g.fill();
    diamond(0,0,2.5,4,hi);p(-1,-2,2,3,"#ffffff");
  } else if (fam === "wing") {
    poly([[-1,1],[-12,-10],[-13,-3],[-8,4],[-12,8],[-3,7],[1,3]],dark);
    poly([[1,1],[12,-10],[13,-3],[8,4],[12,8],[3,7],[-1,3]],dark);
    for(let i=0;i<4;i++){ln([[-2,-1-i*2],[-9,-7+i]],i%2?col:hi,2);ln([[2,-1-i*2],[9,-7+i]],i%2?col:hi,2);}
    diamond(0,1,3,5,hi);
  } else if (fam === "crown") {
    poly([[-12,-5],[-9,4],[9,4],[12,-5],[5,-1],[0,-10],[-5,-1]],dark);
    poly([[-10,-3],[-8,2],[8,2],[10,-3],[5,0],[0,-7],[-5,0]],col);
    p(-9,4,18,3,hi); diamond(0,0,2,4,"#ffffff");
    p(-10,-7,2,3,hi); p(8,-7,2,3,hi);
  } else if (fam === "plate") {
    poly([[-11,-9],[-5,-12],[0,-8],[5,-12],[11,-9],[9,3],[0,12],[-9,3]],dark);
    poly([[-8,-7],[-4,-9],[0,-5],[4,-9],[8,-7],[6,2],[0,9],[-6,2]],col);
    ln([[-7,-4],[0,0],[7,-4]],hi,2); ln([[0,-5],[0,7]],dark,1);
    diamond(0,-1,3,4,hi);
  } else if (fam === "rune") {
    g.strokeStyle=dark;g.lineWidth=5;g.beginPath();g.arc(0,0,10,0,Math.PI*2);g.stroke();
    g.strokeStyle=col;g.lineWidth=1.5;g.beginPath();g.arc(0,0,9,0,Math.PI*2);g.stroke();
    poly([[-7,-5],[0,-11],[7,-5],[5,7],[0,11],[-5,7]],dark);
    ln([[-5,5],[0,-6],[5,5]],hi,2);ln([[-4,0],[4,0]],hi,1);
    diamond(0,0,2,3,"#ffffff");
  } else if (fam === "twin") {
    g.strokeStyle=dark;g.lineWidth=5;g.beginPath();g.arc(-5,0,7,-2.2,2.2);g.stroke();g.beginPath();g.arc(5,0,7,0.9,5.4);g.stroke();
    g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.arc(-5,0,6,-2.2,2.2);g.stroke();g.beginPath();g.arc(5,0,6,0.9,5.4);g.stroke();
    diamond(-5,0,2,4,hi);diamond(5,0,2,4,hi);p(-1,-1,2,2,"#ffffff");
  } else if (fam === "bloom") {
    for(let i=0;i<8;i++){const a=i*Math.PI/4;g.fillStyle=i%2?col:hi;g.beginPath();g.ellipse(Math.cos(a)*6,Math.sin(a)*6,3,5,a,0,Math.PI*2);g.fill();}
    g.fillStyle=dark;g.beginPath();g.arc(0,0,4,0,Math.PI*2);g.fill();diamond(0,0,2,3,hi);
    p(-12,7,3,1,col);p(9,-8,3,1,hi);
  } else if (fam === "star") {
    const pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?5:12;pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
    poly(pts,dark);const inner=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?3:9;inner.push([Math.cos(a)*r,Math.sin(a)*r]);}
    poly(inner,col);diamond(0,0,3,5,hi);p(-1,-3,2,3,"#ffffff");
  } else if (fam === "toxin") {
    poly([[-9,-10],[-2,-12],[2,-7],[9,-10],[11,-1],[5,8],[0,12],[-6,7],[-11,0]],dark);
    poly([[-7,-8],[-2,-9],[2,-4],[7,-7],[8,-1],[4,6],[0,9],[-4,5],[-8,0]],col);
    diamond(0,0,3,5,hi);p(-1,-3,2,3,"#ffffff");
    for(let i=0;i<3;i++)p(-11+i*10,10-i*4,2,2,hi);
  } else {
    poly([[-9,-8],[0,-12],[9,-8],[12,2],[0,12],[-12,2]],dark);
    poly([[-7,-6],[0,-9],[7,-6],[9,2],[0,9],[-9,2]],col);
    ln([[-6,2],[0,-5],[6,2]],hi,2);diamond(0,0,3,4,"#ffffff");
  }
  g.restore();
}

function premiumItemIcon(it) {
  const mi = matIndex(it), def = it.unique ? UNIQUES[it.unique] : null;
  const key = ["premium32",it.slot,it.type,it.variant,it.rarity,mi,it.unique ?? "",it.relic ?? "",it.title ?? "",it.ench ?? ""].join("|");
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement("canvas"); cv.width = cv.height = 32;
  const g = cv.getContext("2d"); g.imageSmoothingEnabled = false;
  const p = (x,y,w,h,c) => { g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w)),Math.max(1,Math.round(h))); };
  const poly = (pts,c) => { g.fillStyle=c;g.beginPath();pts.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.closePath();g.fill(); };
  const ln = (pts,c,w=1) => { g.strokeStyle=c;g.lineWidth=w;g.lineCap="square";g.lineJoin="miter";g.beginPath();pts.forEach((v,i)=>i?g.lineTo(v[0],v[1]):g.moveTo(v[0],v[1]));g.stroke(); };
  const diamond = (x,y,rx,ry,c) => poly([[x,y-ry],[x+rx,y],[x,y+ry],[x-rx,y]],c);
  const ring = (x,y,r,c,w=1) => { g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.stroke(); };
  const mat = MAT_RAMP[mi], cloth = CLOTH[it.rarity] ?? CLOTH.일반;
  const metal = def?.col ?? mat[1], light = def?.hi ?? mat[0], shade = def?.dark ?? mat[3];
  const gold = "#f7d36f", ink = "#090d18", base = "#171b2a";
  const rarityRim = def ? "#f044ff" : it.rarity === "심연" ? "#70f4e8" : it.rarity === "신화" ? "#ff7189" : it.rarity === "전설" ? "#ffc45a" : it.rarity === "영웅" ? "#c59aff" : it.rarity === "희귀" ? "#69baff" : "#8c98aa";
  const bg = g.createLinearGradient(2,2,30,30); bg.addColorStop(0,"#222b3b");bg.addColorStop(0.52,base);bg.addColorStop(1,"#080b14");
  g.fillStyle=ink;g.fillRect(0,0,32,32);g.fillStyle=bg;g.fillRect(2,2,28,28);
  if(def){
    const aura=g.createRadialGradient(16,15,1,16,15,20);
    aura.addColorStop(0,def.col+"88");aura.addColorStop(.55,def.dark+"66");aura.addColorStop(1,"#09061300");
    g.fillStyle=aura;g.fillRect(2,2,28,28);
  }
  p(3,3,26,1,shade);p(3,28,26,1,shade);p(3,4,1,23,shade);p(28,4,1,23,shade);
  p(4,4,4,1,rarityRim);p(24,4,4,1,rarityRim);p(4,27,4,1,rarityRim);p(24,27,4,1,rarityRim);
  for(let i=0;i<4;i++){p(6+i*6,6,2,1,"#ffffff12");p(6+i*6,25,2,1,"#ffffff10");}
  if (it.slot === "weapon") {
    if (it.type === "bow") {
      g.strokeStyle=shade;g.lineWidth=4;g.beginPath();g.moveTo(9,25);g.quadraticCurveTo(-1,15,11,5);g.stroke();
      g.strokeStyle=metal;g.lineWidth=2;g.beginPath();g.moveTo(9,24);g.quadraticCurveTo(3,15,11,6);g.stroke();
      ln([[10,6],[22,16],[10,24]],light,1);ln([[11,16],[24,16]],"#e9edf6",1);
      diamond(10,15,2,3,gold);
    } else if (it.type === "hammer" || it.type === "mace" || it.type === "club") {
      ln([[9,26],[20,14]],shade,5);ln([[9,25],[20,14]],"#8b5b36",2);
      if(it.type==="hammer"){
        poly([[13,4],[25,4],[28,8],[25,14],[13,14],[10,10]],shade);
        poly([[14,5],[24,5],[26,8],[24,11],[14,11],[12,8]],metal);
        ln([[14,6],[23,6]],light,1);diamond(19,9,2,2,gold);
      } else {
        ring(21,10,it.type==="mace"?7:6,shade,4);ring(21,10,it.type==="mace"?6:5,metal,2);
        for(let i=0;i<6;i++){const a=i*Math.PI/3;ln([[21+Math.cos(a)*5,10+Math.sin(a)*5],[21+Math.cos(a)*8,10+Math.sin(a)*8]],light,2);}
        diamond(21,10,2,3,gold);
      }
    } else if (it.type === "staff") {
      ln([[8,26],[19,8]],shade,4);ln([[8,25],[19,8]],"#bd8c54",2);
      ring(21,7,6,shade,3);ring(21,7,5,metal,2);diamond(21,7,3,5,light);p(20,4,2,3,"#ffffff");
      for(let i=0;i<4;i++)p(25+i%2,8+i*2,2,2,gold);
    } else if (it.type === "knuckle") {
      poly([[5,10],[8,6],[24,6],[27,10],[25,18],[20,20],[11,20],[6,17]],shade);
      poly([[8,9],[10,8],[23,8],[24,11],[22,16],[11,17],[8,14]],metal);
      for(let x=10;x<=22;x+=4){p(x,7,2,4,light);p(x,11,2,2,shade);}
      p(8,19,16,4,"#5b392f");p(9,19,14,1,gold);diamond(16,13,3,4,light);
    } else {
      const wide=it.type==="greatsword";
      poly(wide?[[7,23],[18,5],[25,2],[27,6],[13,27]]:[[10,23],[20,6],[24,4],[26,7],[15,26]],shade);
      poly(wide?[[10,22],[19,7],[24,4],[24,7],[13,25]]:[[12,22],[20,8],[23,6],[23,8],[15,24]],metal);
      ln(wide?[[18,8],[12,22]]:[[20,9],[14,22]],light,1.5);
      ln([[7,22],[16,27],[20,23]],gold,2);ln([[8,25],[5,28]],"#81512e",3);
      diamond(13,24,2,3,light);p(21,6,2,2,"#ffffff");
      if(it.type==="dagger"){p(17,13,2,2,gold);p(15,16,2,2,light);}
    }
  } else if (it.slot === "offhand") {
    if(it.type==="quiver"){
      poly([[8,7],[23,7],[25,23],[16,28],[7,23]],shade);poly([[10,9],[21,9],[22,22],[16,25],[10,22]],"#754a35");
      for(let i=0;i<4;i++){ln([[10+i*4,5],[14+i*4,16]],metal,2);poly([[9+i*4,5],[11+i*4,1],[13+i*4,5]],light);}
      p(11,18,10,2,gold);
    } else if(it.type==="tome"){
      poly([[5,6],[16,4],[27,7],[26,25],[16,28],[5,25]],shade);poly([[7,8],[16,7],[24,9],[23,23],[16,25],[7,23]],"#e0d2b2");
      ln([[16,7],[16,25]],gold,2);ln([[9,12],[14,11]],"#94784b",1);ln([[18,12],[22,13]],"#94784b",1);ln([[9,17],[14,16]],"#94784b",1);ln([[18,17],[22,18]],"#94784b",1);diamond(16,15,3,4,metal);
    } else if(it.type==="offdagger"){
      poly([[11,24],[21,7],[25,4],[25,9],[15,27]],shade);poly([[13,23],[21,9],[23,7],[22,11],[15,25]],metal);ln([[9,22],[16,27]],gold,2);diamond(14,24,2,2,light);
    } else {
      poly([[5,5],[27,5],[26,19],[16,28],[6,19]],shade);poly([[8,8],[24,8],[23,18],[16,24],[9,18]],metal);
      ln([[16,8],[16,23]],gold,2);ln([[9,13],[23,13]],gold,2);diamond(16,13,4,5,light);p(15,11,2,2,"#ffffff");
      for(let i=0;i<4;i++)p(5+i*7,6,2,1,light);
    }
  } else if (it.slot === "helmet") {
    if((it.variant??0)===0){
      poly([[7,22],[7,12],[10,6],[16,4],[23,7],[26,17],[25,23],[7,23]],shade);
      poly([[9,20],[9,12],[12,8],[17,6],[22,8],[24,17],[22,21]],cloth[1]);
      p(9,17,14,2,metal);p(13,18,6,2,shade);p(15,10,3,2,light);
    } else if(it.variant===1){
      poly([[5,12],[8,5],[16,3],[24,5],[27,12],[25,23],[7,23]],shade);
      poly([[8,12],[10,7],[16,5],[22,7],[24,12],[23,20],[9,20]],metal);
      p(8,16,16,2,shade);p(13,13,6,2,ink);ln([[16,5],[16,11]],light,1);diamond(16,7,2,3,gold);
    } else if(it.variant===2){
      poly([[5,7],[27,7],[26,18],[22,24],[10,24],[6,18]],shade);
      poly([[8,9],[24,9],[23,17],[20,21],[12,21],[9,17]],metal);
      p(8,15,16,3,shade);p(12,16,8,1,light);p(14,10,4,2,gold);
    } else {
      poly([[6,7],[13,3],[19,3],[26,7],[24,23],[8,23]],shade);
      poly([[9,8],[14,5],[18,5],[23,8],[22,21],[10,21]],cloth[1]);
      poly([[12,9],[20,9],[18,18],[14,18]],shade);p(13,10,6,2,metal);diamond(16,7,2,3,light);
    }
  } else if (it.slot === "armor") {
    if((it.variant??0)===0){
      poly([[8,5],[12,7],[20,7],[24,5],[28,11],[24,16],[23,27],[9,27],[8,16],[4,11]],shade);
      poly([[9,8],[13,9],[19,9],[23,8],[25,12],[21,16],[21,24],[11,24],[11,16],[7,12]],cloth[1]);
      ln([[16,9],[16,24]],gold,1);p(10,17,4,2,light);p(18,17,4,2,metal);
    } else if(it.variant===1){
      poly([[8,5],[13,7],[19,7],[24,5],[28,12],[23,16],[23,27],[9,27],[9,16],[4,12]],shade);
      for(let y=9;y<23;y+=3)ln([[9,y],[23,y]],metal,2);
      ln([[9,9],[23,22]],light,1);ln([[23,9],[9,22]],shade,1);diamond(16,15,3,4,gold);
    } else if(it.variant===2){
      poly([[6,5],[12,7],[20,7],[26,5],[29,13],[24,17],[23,28],[9,28],[8,17],[3,13]],shade);
      poly([[8,8],[13,9],[19,9],[24,8],[25,13],[21,16],[20,25],[12,25],[11,16],[7,13]],metal);
      for(let x of [8,22]){p(x,10,3,5,light);p(x,18,3,5,shade);}
      ln([[16,10],[16,25]],gold,2);diamond(16,15,3,4,light);
    } else {
      poly([[7,6],[13,7],[19,7],[25,6],[28,12],[23,18],[22,28],[10,28],[9,18],[4,12]],shade);
      poly([[9,8],[13,9],[19,9],[23,8],[25,12],[20,17],[20,25],[12,25],[12,17],[7,12]],cloth[1]);
      p(10,22,12,2,metal);ln([[16,9],[16,24]],gold,1);diamond(16,14,2,3,light);
    }
  } else {
    if((it.variant??0)===0){
      ring(16,17,8,shade,4);ring(16,17,7,gold,2);diamond(16,9,4,6,light);p(15,6,2,3,"#ffffff");
    } else if(it.variant===1){
      ring(16,16,10,gold,3);ring(16,16,7,shade,2);diamond(16,16,5,7,metal);diamond(16,15,2,4,light);
    } else if(it.variant===2){
      poly([[9,6],[23,6],[25,22],[16,28],[7,22]],shade);poly([[11,8],[21,8],[22,21],[16,25],[10,21]],cloth[1]);
      ln([[16,9],[16,23]],gold,1);ln([[12,15],[20,15]],metal,1);diamond(16,13,2,3,light);
    } else {
      ring(11,11,5,gold,2);ring(21,21,5,gold,2);diamond(11,11,3,5,light);diamond(21,21,3,5,metal);
      ln([[13,13],[19,19]],shade,2);p(16,15,2,2,"#ffffff");
    }
  }
  if (def) {
    // 보스별 상징을 크게 배치하고, 다층 문장판·룬 궤도·마젠타 테두리로 유니크 등급을 강조한다.
    g.globalAlpha=.24;g.fillStyle=def.col;g.beginPath();g.arc(16,16,13,0,Math.PI*2);g.fill();g.globalAlpha=1;
    ring(16,16,12,def.dark,3);ring(16,16,11,def.col,1.5);ring(16,16,9,def.hi,1);
    for(let i=0;i<8;i++){const a=i*Math.PI/4,sx=16+Math.cos(a)*12,sy=16+Math.sin(a)*12;diamond(sx,sy,1.5,2,i%2?def.hi:"#ffffff");}
    g.globalAlpha=.78;g.fillStyle=def.dark;g.beginPath();g.arc(16,16,8.3,0,Math.PI*2);g.fill();g.globalAlpha=1;
    drawBossGlyph(g,def.art,def.col,def.hi,def.dark,.72);
    diamond(26,6,2,3,"#ffffff");p(25,5,2,1,def.hi);p(5,25,2,2,def.hi);p(7,27,2,1,"#ffffff");
    ln([[5,9],[8,6],[11,5]],def.hi,1);ln([[21,27],[24,26],[27,22]],def.hi,1);
  } else if (it.title && TITLE_AURA[it.title]) {
    const c=TITLE_AURA[it.title];diamond(16,7,3,4,c);p(15,5,2,3,"#ffffff");
  } else if (it.relic) {
    ring(16,16,8,it.relicColor??"#70f4e8",1.5);diamond(16,16,3,5,it.relicColor??"#70f4e8");
  } else if (it.rarity==="신화" || it.rarity==="심연") {
    const c=it.rarity==="신화"?"#ff7189":"#70f4e8";diamond(16,7,3,4,c);p(15,5,2,3,"#ffffff");
  }
  // 유니크 외에도 등급별 전용 문장이 남도록 모든 장비에 작은 희귀도 장식을 추가한다.
  if(!def){
    if(it.rarity==="심연"){
      ring(16,16,11,"#70f4e8",1.3);ring(16,16,7,"#d8fffb",1);
      diamond(25,7,2.2,3,"#70f4e8");diamond(6,25,1.5,2,"#cafffa");
    } else if(it.rarity==="신화"){
      diamond(25,7,2.5,4,"#ff7189");diamond(7,25,1.8,3,"#ffb5c0");
      p(24,5,2,2,"#ffffff");p(6,24,2,2,"#ffd0d8");
    } else if(it.rarity==="전설"){
      diamond(25,7,2.5,4,"#ffc45a");diamond(7,25,1.5,2,"#ffe7a8");
      p(24,5,2,2,"#fff4d0");
    } else if(it.rarity==="영웅"){
      diamond(25,7,2,3,"#c59aff");diamond(7,25,2,3,"#ead7ff");
      p(24,5,2,2,"#ffffff");
    } else if(it.rarity==="희귀"){
      diamond(25,7,1.8,3,"#69baff");p(24,5,2,2,"#ffffff");
    } else {
      p(25,7,2,2,light);
    }
  }
  if(it.ench){
    const ec=it.ench==="mend"?"#ffe08a":"#d8a8ff";
    p(4,23,5,5,ink);ln([[5,26],[7,24],[8,27]],ec,1.5);p(6,24,1,1,"#ffffff");
  }
  g.strokeStyle="#03050d";g.lineWidth=2;g.strokeRect(1,1,30,30);
  if(def){
    g.strokeStyle="#3b104d";g.lineWidth=3;g.strokeRect(2.5,2.5,27,27);
    g.strokeStyle="#f044ff";g.lineWidth=1.2;g.strokeRect(3.5,3.5,25,25);
    p(3,3,5,1,"#ffb8ff");p(24,3,5,1,"#ffb8ff");p(3,28,5,1,def.dark);p(24,28,5,1,def.dark);
    for(const [x,y] of [[5,5],[26,5],[5,26],[26,26]])diamond(x,y,1.5,2,"#ffffff");
  } else {
    g.strokeStyle=rarityRim;g.lineWidth=1;g.strokeRect(2.5,2.5,27,27);
    p(3,3,4,1,light);p(25,3,4,1,light);p(3,28,4,1,shade);p(25,28,4,1,shade);
  }
  cache.set(key,cv);
  if(cache.size>900)cache.delete(cache.keys().next().value);
  return cv;
}

export function itemIcon(it) {
  return premiumItemIcon(it);
  const mi = matIndex(it);
  const key = `${it.slot}|${it.type}|${it.variant}|${it.rarity}|${mi}|${it.relic ?? ""}|${it.relicColor ?? ""}|${it.title ?? ""}|${it.ench ?? ""}|${it.unique ?? ""}`;
  const ud = it.unique ? UNIQUES[it.unique] : null;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement("canvas");
  cv.width = N; cv.height = N;
  const g = cv.getContext("2d");
  const B = makeBuf();
  shape(B, it);
  // 유니크: 보석·천 색을 그 보스의 색으로
  const gem = ud ? [ud.hi, ud.col, ud.col, ud.dark] : GEM[it.rarity] ?? (it.rarity === "심연" ? ["#efffff", "#8efff2", "#36c8c0", "#12666c"] : null);
  const RAMP = { M: MAT_RAMP[mi], W: WOOD, G: GOLD, L: LEATHER, S: STRING, P: PAPER, K: CORE, C: CLOTH[it.rarity] ?? CLOTH.일반, R: gem ?? MAT_RAMP[mi] };
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? null : B.c[y * N + x]);
  // 오라 (전설·신화·제2 던전 유물): 외곽선 바깥으로 은은한 빛. 유물은 유물 고유 색
  const aura = ud ? ud.col : it.relic ? it.relicColor ?? "#ff75d8" : (TITLE_AURA[it.title] ?? AURA[it.rarity]);
  if (aura) {
    // 부드러운 빛: 외곽선 바깥으로 갈수록 옅게 (대각선 방향은 더 옅게)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (at(x, y)) continue;
      let d = 9;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (at(x + dx, y + dy)) d = Math.min(d, Math.hypot(dx, dy));
      if (d > 1.05 && d < 3.2) { g.globalAlpha = d < 2.1 ? 0.24 : 0.09; P(g, aura, x, y); }
    }
    g.globalAlpha = 1;
  }
  // 외곽선: 바로 옆 재질의 가장 어두운 색을 더 어둡게 (선택적 외곽선). 전설·신화·각인은 외곽선에 빛 색을 섞음
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (at(x, y)) continue;
    const nb = at(x, y - 1) ?? at(x - 1, y) ?? at(x + 1, y) ?? at(x, y + 1);
    if (nb) { const o = mix(RAMP[nb][3], "#07050c", nb === "K" ? 0.3 : 0.62); P(g, o, x, y); if (aura) { g.globalAlpha = 0.3; P(g, aura, x, y); g.globalAlpha = 1; } }
  }
  // 칠하기: 빛은 왼쪽 위에서. 위·왼쪽이 비면 밝게, 아래·오른쪽이 비면 어둡게
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const ch = at(x, y);
    if (!ch) continue;
    const same = (dx, dy) => at(x + dx, y + dy) === ch;
    let tone = 2;
    const lit = !same(0, -1) || !same(-1, 0), dark = !same(0, 1) || !same(1, 0);
    if (lit && !dark) tone = !same(-1, -1) && !same(0, -1) && !same(-1, 0) ? 0 : 1;
    else if (dark && !lit) tone = 3;
    else if (lit && dark) tone = 1;
    else tone = (x + y) % 7 === 0 ? 1 : 2;
    if (ch === "R" && gem) tone = Math.min(tone, 2) === 0 ? 0 : tone === 3 ? 2 : 1; // 보석은 밝게
    if (B.hi.has(y * N + x)) tone = 0;
    P(g, RAMP[ch][tone], x, y);
  }
  // 보석 반짝임 (영웅 이상) · 신화 별빛
  if (gem && it.rarity !== "희귀") for (let i = 0; i < N * N; i++) if (B.c[i] === "R" && B.c[i - N] !== "R" && B.c[i - 1] !== "R") { P(g, "#ffffff", i % N, (i / N) | 0); break; }
  if (it.rarity === "신화") for (const [x, y] of [[1, 1], [16, 13], [2, 9]]) if (!at(x, y)) { P(g, "#ffd0d8", x, y); g.globalAlpha = 0.5; P(g, "#ff8a9a", x - 1, y); P(g, "#ff8a9a", x + 1, y); P(g, "#ff8a9a", x, y - 1); P(g, "#ff8a9a", x, y + 1); g.globalAlpha = 1; }
  // 접두 수식어별 작은 문장: 같은 재료·종류라도 이름의 개성이 아이콘에 드러난다.
  if (TITLE_AURA[it.title]) {
    const tc = TITLE_AURA[it.title];
    P(g, "#080612", 1, 1, 5, 5);
    P(g, tc, 2, 2, 3, 1); P(g, tc, 3, 1, 1, 3); P(g, "#ffffff", 3, 2);
  }
  // 인챈트 각인: 수선은 금색, 나머지는 보랏빛 작은 룬.
  if (it.ench) {
    const ec = it.ench === "mend" ? "#ffe08a" : "#d8a8ff";
    P(g, "#080612", 1, 14, 4, 3); P(g, ec, 2, 14, 2, 1); P(g, ec, 3, 13, 1, 3); P(g, "#ffffff", 3, 14);
  }
  // 제2 던전 유물 표시: 오른쪽 아래 작은 마름모 (유물 색)
  if (it.relic) { const rc = it.relicColor ?? "#ff75d8"; P(g, "#0a0612", 14, 15, 3, 1); P(g, "#0a0612", 15, 14, 1, 3); P(g, "#ffffff", 15, 15); g.globalAlpha = 0.85; P(g, rc, 14, 15); P(g, rc, 16, 15); P(g, rc, 15, 14); P(g, rc, 15, 16); g.globalAlpha = 1; }
  // 보스 유니크 표시: 오른쪽 위 금빛 별
  if (ud) { P(g, "#140c00", 13, 0, 5, 5); P(g, "#f044ff", 15, 0, 1, 5); P(g, "#f044ff", 13, 2, 5, 1); P(g, "#ffffff", 15, 2); }
  cache.set(key, cv);
  return cv;
}

// ── 스킬 아이콘: 스킬 종류(근접·투사체·범위·버프·회복·이동…)로 모양, 이펙트 속성(불·얼음·신성…)으로 색
// ── 스킬 아이콘 v2: 직업·행동·원소별 고유 실루엣을 가진 32px 픽셀풍 엠블럼
const urls = new Map();
const GRADE_TINT = { 일반: "#b9c4d4", 희귀: "#62b9ff", 영웅: "#c18aff", 전설: "#ffbf59", 신화: "#ff617f", "2차": "#5af0d0" };
const CLASS_TINT = {
  sword: ["#b84b54", "#ffb08c", "#571d36"],
  fist: ["#e36c32", "#ffd18a", "#5c281b"],
  archer: ["#4aa979", "#b8f2a2", "#183b37"],
  rogue: ["#8a5bc2", "#e2a9ff", "#281943"],
  mage: ["#596fe0", "#b4d6ff", "#202b68"],
  priest: ["#d5a63c", "#fff0a0", "#59401c"],
  smith: ["#3eaaa5", "#b2fff0", "#173f4b"],
};
function skillPalette(sk) {
  const source = String(sk.name ?? "") + " " + String(sk.id ?? "") + " " + JSON.stringify(sk.fx ?? {});
  const rules = [
    [/화룡|화염|불꽃|폭염|화상|fire|flame|meteor/i, ["#ff6537", "#ffe39a", "#6a1d24"]],
    [/얼음|빙|서리|눈보라|frost|ice|blizzard/i, ["#54bce8", "#e0fbff", "#163f70"]],
    [/번개|뇌령|천둥|전격|연쇄|lightning|thunder|chain/i, ["#f3d34f", "#fff9bf", "#604719"]],
    [/독|맹독|부식|poison|toxic/i, ["#82cb4d", "#e0ff9b", "#244a25"]],
    [/성역|성광|신의|천상|백광|광휘|축복|holy|radiance/i, ["#e8c35d", "#fff6c9", "#59441c"]],
    [/그림자|암살|어둠|혈월|무음|shadow|void|curse/i, ["#a16be0", "#f0d4ff", "#321b5a"]],
    [/바람|질풍|회오리|돌풍|wind|gale/i, ["#55cbb7", "#d6fff1", "#194e51"]],
    [/대지|산사태|지진|진동|quake|earth/i, ["#bd8a50", "#ffe0a6", "#563821"]],
  ];
  for (const [re, colors] of rules) if (re.test(source)) return colors;
  const cls = CLASS_TINT[sk.cls];
  if (cls) return cls;
  return [GRADE_TINT[sk.grade] ?? "#b9c4d4", "#ffffff", "#302a3c"];
}
export function skillColor(sk) { return skillPalette(sk)[0]; }

const ICON_MOTIF = {
  c_thrust:"ray", c_shot:"ray", c_bolt:"crystal", c_bash:"impact", c_smite:"impact", c_jab:"impact", c_stab:"shadow", c_pound:"impact", c_slash:"arc", c_dash:"dash", c_firstaid:"heart",
  sw_gale:"wind", sw_thrust:"ray", sw_block:"shield", sw_charge:"dash", sw_raid:"impact", sw_lowcut:"moon", sw_kick:"kick", sw_shoulder:"impact", sw_fiveslash:"twin", sw_moon:"moon", sw_draw:"arc", sw_vital:"target", sw_firedragon:"dragon", sw_thunder:"lightning", sw_eo_burst:"orbit", sw_eo_guard:"shield", sw_eo_rain:"rain", sw_final:"arc",
  fi_jab:"impact", fi_counter:"shield", fi_imun:"impact", fi_combo:"twin", fi_palm:"wave", fi_twinclaw:"twin", fi_meteorkick:"meteor", fi_thousand:"impact", fi_sidestep:"wind", fi_dive:"dash", fi_burst:"impact", fi_tiger:"dragon", fi_reddragon:"dragon", fi_spinkick:"kick", fi_whiteheat:"flame", fi_rising:"kick", fi_trip:"trap", fi_landslide:"vortex", fi_dance:"wind", fi_acupoint:"target", fi_suppress:"target", fi_final:"impact",
  ar_shot:"ray", ar_mastery:"crest", ar_double:"twin", ar_regain:"crest", ar_triple:"twin", ar_multi:"rain", ar_volley:"rain", ar_entangle:"vines", ar_lethal:"target", ar_evasion:"dash", ar_absolute:"crest", ar_storm:"wind", ar_explosion:"meteor", ar_bombard:"rain", ar_pierce:"lightning", ar_rain:"rain", ar_snipe:"target", ar_pinpoint:"target", ar_final:"rain",
  ro_cut:"shadow", ro_twin:"twin", ro_smoke:"smoke", ro_footwork:"wind", ro_shadowstep:"dash", ro_poison:"poison", ro_wire:"trap", ro_check:"target", ro_open:"shadow", ro_afterimage:"dash", ro_track:"target", ro_fan:"vortex", ro_bloodmoon:"moon", ro_finale:"shadow", ro_hunt:"target", ro_final:"shadow",
  ma_arcane:"crystal", ma_frostseal:"ice", ma_precise:"target", ma_firetrail:"flame", ma_blink:"vortex", ma_echo:"wave", ma_gravity:"vortex", ma_meteor:"meteor", ma_cut:"arc", ma_recall:"orbit", ma_chain:"lightning", ma_blizzard:"ice", ma_final:"meteor",
  pr_bolt:"ray", pr_answer:"holy", pr_afterglow:"orbit", pr_shard:"crystal", pr_bell:"bell", pr_halo:"holy", pr_sanctum:"holy", pr_ward:"shield", pr_relief:"heart", pr_corridor:"rune", pr_hymn:"crest", pr_convert:"vortex", pr_radiance:"holy", pr_martyr:"heart", pr_lightray:"ray", pr_grace:"wave", pr_final:"holy",
  sm_hammer:"forge", sm_rivet:"shield", sm_armor:"shield", sm_taunt:"crest", sm_mine:"trap", sm_drone:"orbit", sm_repair:"heart", sm_wall:"shield", sm_moth:"orbit", sm_circuit:"lightning", sm_rivetgun:"ray", sm_overload:"forge", sm_final:"forge",
};
function motifOf(sk) {
  if (sk.motif) return sk.motif; // 2차 전직 스킬은 데이터에 아이콘 모티프를 직접 지정
  const id = sk.id ?? "", name = sk.name ?? "";
  if (ICON_MOTIF[id]) return ICON_MOTIF[id];
  const source = String(id) + " " + String(name) + " " + JSON.stringify(sk.fx ?? {});
  if (/ar_(rain|bombard)|애로우 레인|화살 폭격/.test(source)) return "rain";
  if (/sw_moon|ro_bloodmoon|만월|혈월/.test(source)) return "moon";
  if (/sw_fiveslash|ro_twin|ar_triple|ar_multi|double|twin|쌍날|오연|연환|천수/.test(source)) return "twin";
  if (/fi_meteorkick|fi_spinkick|fi_rising|발차기|유성각|회천각|승룡각/.test(source)) return "kick";
  if (/sw_gale|fi_sidestep|질풍|횡이동|wind/.test(source)) return "wind";
  if (/ro_wire|sm_mine|덫|철사|지뢰|trap/.test(source)) return "trap";
  if (/ar_entangle|root-snare|인탱글|뿌리/.test(source)) return "vines";
  if (/ar_evasion|ar_absolute|ar_mastery|ar_regain|ma_precise|정밀 시전|마스터리|리게인|이베이젼|앱솔루트/.test(source)) return "crest";
  if (/ro_check|ro_track|fi_acupoint|급소|약점 추적|점혈|표식/.test(source)) return "target";
  if (/ma_firetrail|화염 궤적|flame/.test(source)) return "flame";
  if (/ma_gravity|중력 우물|vortex/.test(source)) return "vortex";
  if (/ma_echo|잔향|echo|공명/.test(source)) return "wave";
  if (/pr_bell|징벌의 종|bell/.test(source)) return "bell";
  if (/sm_drone|sm_moth|축전 방벽 드론|수리 나방/.test(source)) return "orbit";
  if (/ma_chain|연쇄 번개|번개|뇌령|lightning/.test(source)) return "lightning";
  if (/ma_blizzard|눈보라|서리|얼음|frost|ice/.test(source)) return "ice";
  if (/firedragon|reddragon|화룡|적룡/.test(source)) return "dragon";
  if (/meteor|유성|낙점/.test(source)) return "meteor";
  if (/final|궁극|종막|아포칼립스|신의 심판|천궁 강림|천공의 망치/.test(source)) {
    if (sk.cls === "archer") return "rain";
    if (sk.cls === "priest") return "holy";
    if (sk.cls === "smith") return "forge";
    if (sk.cls === "rogue") return "shadow";
    if (sk.cls === "mage") return "meteor";
    if (sk.cls === "fist") return "impact";
    if (sk.cls === "sword") return "blade";
  }
  if (/heal|회복|응급|구휼|은총|relief|firstaid/.test(source) || (sk.steps ?? []).some((s) => s.do === "heal")) return "heart";
  if (/shield|guard|막기|수호|방벽|검막|rivet/.test(source) || (sk.steps ?? []).some((s) => s.do === "shield" || s.do === "parry")) return "shield";
  if (/sm_|hammer|망치|리벳|회로|드론|지뢰|수리|forge|gear|armor/.test(source)) return "forge";
  if (/pr_|성역|성가|기도|찬가|빛|광휘|은총|holy/.test(source)) return "holy";
  if (/ro_|단검|그림자|독날|연막|암살|절개|처형|poison|shadow/.test(source)) return "shadow";
  if (/ar_|화살|사격|샷|보우|저격|arrow|bow/.test(source)) return "ray";
  if (/fi_|권|주먹|권무|권왕|정권|punch/.test(source)) return "impact";
  if (/sw_|검|베기|발도|일섬|어검|sword|blade|slash/.test(source)) return "arc";
  if (/dash|blink|도약|돌진|활주|횡이동|발놀림/.test(source) || (sk.steps ?? []).some((s) => s.do === "dash" || s.do === "blink")) return "dash";
  if (/buff|강화|마스터리|숙련|자세|기백|오라|절대|정밀/.test(source)) return "crest";
  if (/circle|zone|channel|area|우물|회랑|룬|문양|공명/.test(source)) return "rune";
  if ((sk.steps ?? []).some((s) => s.do === "device")) return "forge";
  if ((sk.steps ?? []).some((s) => s.do === "proj" || s.do === "line")) return sk.anim === "shoot" ? "ray" : "crystal";
  if ((sk.steps ?? []).some((s) => s.do === "melee")) return "arc";
  return "orb";
}
function hashId(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

function skillArt(sk) {
  const key = "skill-v2:" + sk.id;
  if (cache.has(key)) return cache.get(key);
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  const [c, hi, deep] = skillPalette(sk);
  const seed = hashId(sk.id ?? sk.name ?? "skill");
  const v = seed % 5;
  const motif = motifOf(sk);
  const ink = "#090b16", steel = "#d9e7f2", white = "#ffffff";
  const px = (x, y, color, w = 1, h = w) => P(g, color, Math.round(x), Math.round(y), w, h);
  const poly = (pts, color) => { g.fillStyle = color; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const line = (pts, color, width = 1) => { g.strokeStyle = color; g.lineWidth = width; g.lineCap = "square"; g.lineJoin = "miter"; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  const diamond = (x, y, rx, ry, color) => poly([[x,y-ry],[x+rx,y],[x,y+ry],[x-rx,y]],color);
  const ring = (x, y, r, color, width = 1) => { g.strokeStyle = color; g.lineWidth = width; g.beginPath(); g.arc(x,y,r,0,Math.PI*2); g.stroke(); };
  const star = (x, y, r, color) => { const pts=[]; for(let i=0;i<8;i++){const a=-Math.PI/2+i*Math.PI/4,rr=i%2?r*0.42:r;pts.push([x+Math.cos(a)*rr,y+Math.sin(a)*rr]);} poly(pts,color); };

  // 어두운 보석 바탕 + 절제된 방사광. 각 아이콘은 고유 패턴과 실루엣을 갖는다.
  g.fillStyle = "#090b16"; g.fillRect(0,0,32,32);
  const bg = g.createLinearGradient(2,1,30,31); bg.addColorStop(0,deep); bg.addColorStop(0.48,"#1a1b32"); bg.addColorStop(1,"#080a13");
  g.fillStyle=bg;g.fillRect(2,2,28,28);
  const halo=g.createRadialGradient(16,14,1,16,15,19);halo.addColorStop(0,c+"88");halo.addColorStop(0.45,c+"28");halo.addColorStop(1,"#00000000");
  g.fillStyle=halo;g.fillRect(2,2,28,28);
  g.globalAlpha=0.22;g.strokeStyle=hi;g.lineWidth=0.6;
  for(let i=0;i<3;i++){const yy=5+i*10+(v%3);g.beginPath();g.moveTo(3,yy);g.lineTo(29,yy-4);g.stroke();}
  g.globalAlpha=1;
  for(let i=0;i<6;i++){const x=4+((seed>>(i*3))&15),y=4+((seed>>(i*2+5))&15);px(x,y,i%2?hi:c,1);}
  g.save();
  switch(motif){
    case "arc": {
      g.strokeStyle=ink;g.lineWidth=8;g.beginPath();g.arc(15,17,11,-2.45,0.65);g.stroke();
      g.strokeStyle=c;g.lineWidth=5;g.beginPath();g.arc(15,17,11,-2.45,0.65);g.stroke();
      g.strokeStyle=hi;g.lineWidth=1.5;g.beginPath();g.arc(15,17,8,-2.35,0.45);g.stroke();
      star(25,7,3,white);px(5,24,hi,2,2);break;
    }
    case "ray":
    case "rain": {
      const n=motif==="rain"?5:1;
      for(let j=0;j<n;j++){
        const ox=motif==="rain"?(j-2)*5:0, oy=motif==="rain"?Math.abs(j-2)*2:0;
        line([[6+ox,23-oy],[22+ox,7-oy]],ink,5);
        line([[6+ox,22-oy],[21+ox,7-oy]],motif==="rain"?(j===2?white:hi):c,2);
        diamond(22+ox,7-oy,2,3,hi);
        px(6+ox,22-oy,white,2,2);
      }
      if(motif==="rain"){ring(16,18,12,c,1);star(16,18,3,white);}
      break;
    }
    case "impact": {
      poly([[16,2],[19,10],[28,7],[22,15],[29,22],[19,21],[16,30],[12,21],[3,24],[9,16],[3,9],[13,11]],ink);
      poly([[16,5],[18,12],[25,9],[21,16],[26,21],[18,20],[16,26],[13,20],[6,22],[11,16],[6,11],[14,13]],c);
      diamond(16,15,4,7,hi);px(15,13,white,2,4);
      for(let i=0;i<4;i++)line([[16,3+i%2],[16+(i-1.5)*6,0]],hi,1);
      break;
    }
    case "shadow": {
      g.strokeStyle=ink;g.lineWidth=6;g.beginPath();g.arc(16,16,9,-1.1,2.3);g.stroke();
      g.strokeStyle=c;g.lineWidth=3;g.beginPath();g.arc(16,16,9,-1.1,2.3);g.stroke();
      g.strokeStyle=hi;g.lineWidth=1.2;g.beginPath();g.arc(16,16,6,-0.8,2.1);g.stroke();
      for(let i=0;i<3;i++)line([[5+i*2,9+i*2],[11+i*2,15+i*2],[17+i*2,21+i*2]],i===1?white:hi,1);
      diamond(20,11,3,4,c);px(20,10,white,1,2);
      break;
    }
    case "holy": {
      ring(16,15,10,ink,4);ring(16,15,9,hi,1);ring(16,15,6,c,1);
      poly([[14,4],[18,4],[18,12],[26,12],[26,17],[18,17],[18,25],[14,25],[14,17],[6,17],[6,12],[14,12]],ink);
      poly([[15,5],[17,5],[17,13],[25,13],[25,16],[17,16],[17,24],[15,24],[15,16],[7,16],[7,13],[15,13]],white);
      line([[7,22],[10,26],[13,22]],hi,2);line([[19,22],[22,26],[25,22]],hi,2);
      star(16,4,3,hi);
      break;
    }
    case "forge": {
      ring(16,15,10,ink,5);ring(16,15,9,c,2);ring(16,15,5,hi,1);
      for(let i=0;i<8;i++){const a=i*Math.PI/4;line([[16+Math.cos(a)*9,15+Math.sin(a)*9],[16+Math.cos(a)*13,15+Math.sin(a)*13]],ink,3);px(16+Math.cos(a)*11,15+Math.sin(a)*11,hi,2);}
      poly([[16,8],[22,12],[21,20],[16,24],[11,20],[10,12]],ink);
      poly([[16,10],[20,13],[19,19],[16,22],[13,19],[12,13]],c);
      diamond(16,15,3,5,white);px(15,13,hi,2,3);
      break;
    }
    case "lightning": {
      poly([[18,1],[8,15],[14,15],[10,29],[25,11],[18,11],[23,1]],ink);
      poly([[18,4],[11,14],[16,14],[12,25],[22,12],[17,12],[21,4]],hi);
      line([[7,9],[10,12],[8,16]],white,1);line([[23,17],[26,20],[24,24]],c,2);
      px(18,11,white,2,2);break;
    }
    case "ice":
    case "crystal": {
      poly([[16,2],[24,11],[21,25],[16,30],[10,24],[8,11]],ink);
      poly([[16,4],[22,12],[19,23],[16,27],[12,22],[10,12]],c);
      poly([[16,5],[16,25],[12,22],[10,12]],hi);line([[16,5],[21,12],[16,25]],white,1);
      for(const [x,y] of [[5,7],[26,7],[5,23],[27,22]])diamond(x,y,2,4,hi);
      break;
    }
    case "dragon": {
      g.strokeStyle=ink;g.lineWidth=7;g.beginPath();g.moveTo(5,24);g.bezierCurveTo(2,10,17,4,25,10);g.bezierCurveTo(29,14,23,21,17,18);g.stroke();
      g.strokeStyle=c;g.lineWidth=4;g.beginPath();g.moveTo(5,23);g.bezierCurveTo(3,11,17,5,24,11);g.bezierCurveTo(27,14,22,19,18,17);g.stroke();
      poly([[20,7],[29,5],[25,12],[21,12]],ink);poly([[22,8],[27,6],[24,10]],hi);
      star(8,12,4,white);for(let i=0;i<3;i++)px(5+i*3,27-i*2,hi,2,2);
      break;
    }
    case "meteor": {
      g.save();g.translate(16,16);g.rotate(-0.65);
      poly([[-12,1],[-3,-5],[8,-4],[12,1],[7,8],[-4,9]],ink);
      poly([[-8,1],[-2,-3],[7,-3],[10,1],[6,6],[-3,7]],c);
      poly([[-2,-2],[7,-2],[9,1],[3,2]],hi);
      for(let i=0;i<4;i++)line([[-16,5+i*3],[-7,5+i*3]],i%2?c:hi,1);
      g.restore();star(25,7,3,white);break;
    }
    case "shield": {
      poly([[16,2],[27,6],[25,19],[16,29],[7,19],[5,6]],ink);
      poly([[16,5],[24,8],[22,18],[16,25],[10,18],[8,8]],c);
      line([[16,6],[16,24]],hi,1);line([[10,12],[22,12]],hi,1);
      diamond(16,12,3,4,white);px(15,11,white,2,2);break;
    }
    case "heart": {
      poly([[16,27],[4,16],[3,10],[6,6],[11,6],[16,11],[21,6],[26,6],[29,11],[27,17]],ink);
      poly([[16,24],[6,15],[5,10],[8,8],[12,8],[16,13],[21,8],[25,8],[27,12],[25,16]],c);
      diamond(16,15,3,5,hi);px(13,9,white,2,2);break;
    }
    case "dash": {
      poly([[3,8],[13,16],[3,24],[3,19],[8,16],[3,12]],ink);
      poly([[11,5],[23,16],[11,27],[11,21],[17,16],[11,10]],c);
      line([[4,5],[11,10]],hi,1);line([[13,7],[21,15]],white,1);
      star(25,7,3,hi);px(6,26,white,2,1);break;
    }
    case "rune": {
      ring(16,16,11,ink,4);ring(16,16,10,c,1.5);ring(16,16,6,hi,1);
      poly([[16,5],[19,13],[25,16],[19,19],[16,27],[13,19],[7,16],[13,13]],ink);
      poly([[16,7],[18,14],[23,16],[18,18],[16,24],[14,18],[9,16],[14,14]],hi);
      diamond(16,16,3,4,white);
      for(let i=0;i<4;i++){const a=i*Math.PI/2;px(16+Math.cos(a)*10-1,16+Math.sin(a)*10-1,c,2,2);}break;
    }
    case "wind": {
      g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.ellipse(16,16,12,5,-0.45,-2.7,2.6);g.stroke();
      g.strokeStyle=c;g.lineWidth=2.5;g.beginPath();g.ellipse(16,16,12,5,-0.45,-2.7,2.6);g.stroke();
      g.strokeStyle=hi;g.lineWidth=1.5;g.beginPath();g.ellipse(16,16,7,3,0.45,-2.4,2.3);g.stroke();
      star(24,8,3,white);px(7,23,hi,2,2);break;
    }
    case "poison":
    case "smoke": {
      for(let i=0;i<6;i++){const a=i*Math.PI/3,xx=16+Math.cos(a)*7,yy=16+Math.sin(a)*6;g.fillStyle=motif==="smoke"?"#7b7892":c;g.beginPath();g.arc(xx,yy,4+(i%2),0,Math.PI*2);g.fill();}
      ring(16,16,7,hi,1);diamond(16,15,3,5,white);break;
    }
    case "moon": {
      ring(16,16,11,ink,4);ring(16,16,10,hi,1);
      g.fillStyle=c;g.beginPath();g.arc(15,16,9,0,Math.PI*2);g.fill();
      g.fillStyle=deep;g.beginPath();g.arc(20,12,8,0,Math.PI*2);g.fill();
      star(9,22,3,white);px(24,7,hi,2,2);break;
    }
    case "twin": {
      g.strokeStyle=ink;g.lineWidth=7;g.beginPath();g.arc(11,16,8,-2.1,1.1);g.stroke();g.beginPath();g.arc(21,16,8,2.1,5.3);g.stroke();
      g.strokeStyle=c;g.lineWidth=4;g.beginPath();g.arc(11,16,8,-2.1,1.1);g.stroke();g.beginPath();g.arc(21,16,8,2.1,5.3);g.stroke();
      star(16,16,4,hi);px(15,15,white,2,2);break;
    }
    case "kick": {
      g.strokeStyle=ink;g.lineWidth=7;g.beginPath();g.arc(15,16,11,-2.3,0.8);g.stroke();
      g.strokeStyle=c;g.lineWidth=4;g.beginPath();g.arc(15,16,11,-2.3,0.8);g.stroke();
      ring(16,16,5,hi,1);star(24,8,4,white);line([[5,25],[9,22]],hi,2);break;
    }
    case "trap": {
      poly([[7,7],[25,7],[25,25],[7,25]],ink);poly([[9,9],[23,9],[23,23],[9,23]],c);
      line([[9,9],[23,23]],hi,2);line([[23,9],[9,23]],hi,2);
      ring(16,16,5,white,1);diamond(16,16,2,4,hi);break;
    }
    case "vines": {
      g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.moveTo(5,25);g.bezierCurveTo(8,6,22,27,26,7);g.stroke();
      g.strokeStyle=c;g.lineWidth=2.5;g.beginPath();g.moveTo(5,25);g.bezierCurveTo(8,6,22,27,26,7);g.stroke();
      for(const [x,y,a] of [[9,13,-0.7],[17,17,0.3],[23,12,-0.4]]){g.save();g.translate(x,y);g.rotate(a);poly([[-1,0],[0,-5],[4,-2],[2,2]],hi);g.restore();}
      star(7,25,2,white);break;
    }
    case "target": {
      ring(16,16,12,ink,3);ring(16,16,10,c,1.5);ring(16,16,5,hi,1.5);
      line([[16,2],[16,10]],white,1);line([[16,22],[16,30]],white,1);
      line([[2,16],[10,16]],white,1);line([[22,16],[30,16]],white,1);
      diamond(16,16,2,3,hi);px(15,15,white,2,2);break;
    }
    case "flame": {
      poly([[16,2],[21,11],[27,16],[24,25],[17,29],[8,26],[5,19],[10,13],[12,7],[15,14]],ink);
      poly([[16,7],[20,14],[24,18],[21,24],[16,26],[10,23],[9,19],[14,14]],c);
      poly([[16,14],[19,20],[16,25],[13,22]],hi);px(15,19,white,2,2);break;
    }
    case "vortex": {
      g.strokeStyle=ink;g.lineWidth=5;g.beginPath();g.arc(16,16,11,-2.7,4.4);g.stroke();
      g.strokeStyle=c;g.lineWidth=2.5;g.beginPath();g.arc(16,16,11,-2.6,4.2);g.stroke();
      g.strokeStyle=hi;g.lineWidth=1.5;g.beginPath();g.arc(16,16,6,-2,3.6);g.stroke();
      star(16,16,3,white);for(let i=0;i<3;i++)px(5+i*10,6+(i%2)*19,hi,2,2);break;
    }
    case "wave": {
      for(let i=0;i<3;i++){g.strokeStyle=i===1?hi:c;g.lineWidth=3-i;g.beginPath();g.arc(8,16,6+i*5,-1.1,1.1);g.stroke();g.beginPath();g.arc(24,16,6+i*5,Math.PI-1.1,Math.PI+1.1);g.stroke();}
      diamond(16,16,3,6,white);break;
    }
    case "bell": {
      poly([[11,7],[13,3],[19,3],[21,7],[24,19],[27,22],[5,22],[8,19]],ink);
      poly([[12,8],[14,5],[18,5],[20,8],[22,18],[24,20],[8,20],[10,18]],hi);
      line([[9,13],[23,13]],c,2);ring(16,24,3,white,1);star(16,3,2,white);break;
    }
    case "orbit": {
      g.strokeStyle=ink;g.lineWidth=4;g.beginPath();g.ellipse(16,16,12,6,0.7,0,Math.PI*2);g.stroke();
      g.strokeStyle=c;g.lineWidth=2;g.beginPath();g.ellipse(16,16,12,6,0.7,0,Math.PI*2);g.stroke();
      g.strokeStyle=hi;g.lineWidth=2;g.beginPath();g.ellipse(16,16,6,12,-0.7,0,Math.PI*2);g.stroke();
      star(16,16,4,white);for(const [x,y] of [[6,10],[25,21],[20,5]]){diamond(x,y,2,3,hi);}break;
    }
    case "crest":
    case "orb":
    default: {
      ring(16,16,10,ink,4);ring(16,16,9,c,1.5);
      const points=[];for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3;points.push([16+Math.cos(a)*7,16+Math.sin(a)*7]);}
      poly(points,ink);const inner=[];for(let i=0;i<6;i++){const a=-Math.PI/2+i*Math.PI/3;inner.push([16+Math.cos(a)*5,16+Math.sin(a)*5]);}
      poly(inner,hi);diamond(16,15,3,5,white);
      for(let i=0;i<4;i++)star(5+(i%2)*22,7+Math.floor(i/2)*18,2,c);
      break;
    }
  }
  g.restore();

  const grade = sk.path ? (sk.tier <= 3 ? 4 : 3) : ["일반","희귀","영웅","전설","신화"].indexOf(sk.grade);
  const rim = sk.path ? (sk.tier <= 2 ? "#ffe9a0" : "#5af0d0") : grade >= 3 ? (sk.grade === "신화" ? "#ff607c" : "#ffc45e") : grade === 2 ? "#b58aff" : grade === 1 ? "#5fbaff" : "#687487";
  g.strokeStyle="#03040a";g.lineWidth=2;g.strokeRect(1,1,30,30);
  g.strokeStyle=rim;g.lineWidth=1;g.strokeRect(2.5,2.5,27,27);
  line([[3,7],[3,3],[7,3]],hi,1);line([[25,3],[29,3],[29,7]],rim,1);
  line([[3,25],[3,29],[7,29]],rim,1);line([[25,29],[29,29],[29,25]],rim,1);
  if(grade>=1){diamond(27,5,2,3,grade>=3?"#fff1bd":rim);px(27,4,white,1,1);}
  if(grade>=3){g.globalAlpha=0.7;star(5,5,2,hi);star(27,27,2,hi);g.globalAlpha=1;}
  if(sk.kind==="ultimate"){star(16,4,3,white);g.globalAlpha=0.5;ring(16,16,13,hi,1);g.globalAlpha=1;}
  if(sk.kind==="passive"){px(5,15,hi,2,2);px(25,15,hi,2,2);}
  cv._motif = motif;
  cache.set(key,cv);
  return cv;
}
export function skillIconURL(sk) {
  if (!urls.has(sk.id)) urls.set(sk.id, skillArt(sk).toDataURL());
  return urls.get(sk.id);
}
export function skillIcon(sk) { return skillArt(sk); }
