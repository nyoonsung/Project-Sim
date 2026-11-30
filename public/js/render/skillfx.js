// 스킬 연출 레이어: 등급(일반→희귀→영웅→전설→궁극기)과 숙련도(Lv.5·10)가 오를수록 화려해짐
//  - 바닥 충격파 고리, 회전하는 룬 진, 빛 기둥, 궤적 섬광, 가산 합성 불꽃, 숙련 오라
//  - 모두 월드 좌표, 'lighter' 합성으로 어둠 속에서 빛나게, 입자 수 상한으로 최적화
import { G } from "../game.js";
import { othersScale } from "../quality.js";
import { SKILLS } from "/shared/skills.js";
import { PLAYER_HIT } from "/shared/constants.js";
import { profTier } from "/shared/prof.js";
import { skillColor } from "../ui/icons.js";
import { addGlow } from "./glow.js";
import { addTrauma } from "../feel.js";

const now = () => performance.now() / 1000;
const GT = { 일반: 0, 희귀: 1, 영웅: 2, 전설: 3, 신화: 3 };
const FX = { rings: [], runes: [], pillars: [], streaks: [], motes: [], stars: [], sweeps: [], specials: [], impacts: [] };
export const SFX_LIMITS = { motes: 420, rings: 100, runes: 56, pillars: 36, streaks: 140, stars: 64, sweeps: 80, specials: 28, impacts: 96 };
function pushFx(kind, effect) {
  const list = FX[kind], limit = SFX_LIMITS[kind] ?? 64;
  if (list.length >= limit) return false;
  list.push(effect);
  return true;
}

const beams = new Map();
function beam(col) {
  let c = beams.get(col);
  if (c) return c;
  c = new OffscreenCanvas(32, 1);
  const g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 32, 0);
  gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(0.5, col); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 32, 1);
  beams.set(col, c);
  return c;
}
/** 스킬의 연출 등급 0~4 */
export function fxTier(sk) {
  if (!sk) return 0;
  if (sk.cls === "common") return sk.kind === "basic" ? 0 : 1;
  let t = GT[sk.grade] ?? 0;
  if (sk.kind === "ultimate") t = Math.max(t, 3) + 1;
  return Math.min(4, t);
}
function lighten(hex, k) {
  const n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (c) => Math.round(c + (255 - c) * k);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function burst(x, y, n, cols, spd = 140, opt = {}) {
  for (let i = 0; i < n && FX.motes.length < SFX_LIMITS.motes; i++) {
    const a = opt.dir != null ? opt.dir + (Math.random() - 0.5) * (opt.spread ?? 1.4) : Math.random() * Math.PI * 2;
    const v = spd * (0.35 + Math.random() * 0.9);
    FX.motes.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * (opt.flat ?? 0.6) - (opt.lift ?? 30), g: opt.g ?? 60, t: 0,
      life: (opt.life ?? 0.45) * (0.6 + Math.random() * 0.8), c: cols[(Math.random() * cols.length) | 0], s: Math.random() < 0.25 ? 3 : 2, tw: Math.random() < 0.3 });
  }
}
function ring(x, y, r0, r1, col, life, w = 2, k = 0.5) { pushFx("rings", { x, y, r0, r1, col, life, w, k, t0: now() }); }

// 스킬 이름으로 속성 색 (불·얼음·번개·독·빛·어둠·바람·땅)
const ELEM = [
  [/화염|불|화룡|열|용암|태양|작열|폭염|화상|잔불/, ["#ff7a2a", "#ffd35a", "#fff1b0"]],
  [/서리|얼음|빙|눈|한기|냉기/, ["#7ad8ff", "#d6f6ff", "#ffffff"]],
  [/번개|뇌|전격|천둥|섬광|전기|회로/, ["#ffe94a", "#fff8c0", "#9ad0ff"]],
  [/독|맹독|부식|역병/, ["#7ae05a", "#c8ff9a", "#2a8a3a"]],
  [/성|빛|신성|축복|기도|찬가|새벽|종|백광|광휘/, ["#ffe08a", "#ffffff", "#ffd35a"]],
  [/그림자|어둠|암|연막|그늘|심연/, ["#9a6aff", "#d0b0ff", "#3a2a5a"]],
  [/바람|질풍|돌풍|회오리/, ["#a0ffd8", "#ffffff", "#6ad0b0"]],
  [/대지|땅|산사태|붕괴|지진|망치|강타/, ["#d8a060", "#ffe0a0", "#8a6030"]],
];
function elemOf(sk) { for (const [re, cols] of ELEM) if (re.test(sk.name)) return cols; return null; }
const elemCache = new Map();
const elemColors = (sk) => { if (!elemCache.has(sk.id)) elemCache.set(sk.id, elemOf(sk)); return elemCache.get(sk.id); };

// 스킬별 고유 연출 계열: 같은 등급이라도 타격·원소·직업에 따라 움직임과 형태가 달라진다.
function visualMode(sk) {
  const id = sk.id ?? "", name = sk.name ?? "";
  const source = id + " " + name + " " + JSON.stringify(sk.fx ?? {});
  const bySkill = {
    sw_gale:"wind", sw_thrust:"blade", sw_block:"guard", sw_charge:"wind", sw_raid:"impact", sw_lowcut:"blade", sw_kick:"impact", sw_shoulder:"impact", sw_fiveslash:"blade", sw_moon:"moon", sw_draw:"blade", sw_vital:"lightning", sw_firedragon:"dragon", sw_thunder:"lightning", sw_eo_burst:"arcane", sw_eo_guard:"guard", sw_eo_rain:"rain", sw_final:"blade",
    fi_jab:"impact", fi_counter:"guard", fi_imun:"impact", fi_combo:"impact", fi_palm:"wave", fi_twinclaw:"impact", fi_meteorkick:"meteor", fi_thousand:"impact", fi_sidestep:"wind", fi_dive:"wind", fi_burst:"impact", fi_tiger:"dragon", fi_reddragon:"dragon", fi_spinkick:"wind", fi_whiteheat:"flame", fi_rising:"impact", fi_trip:"impact", fi_landslide:"impact", fi_dance:"wind", fi_acupoint:"holy", fi_suppress:"impact", fi_final:"impact",
    ar_shot:"rays", ar_mastery:"arcane", ar_double:"rays", ar_regain:"arcane", ar_triple:"rays", ar_multi:"rain", ar_volley:"rain", ar_entangle:"vines", ar_lethal:"lightning", ar_evasion:"wind", ar_absolute:"holy", ar_storm:"wind", ar_explosion:"meteor", ar_bombard:"rain", ar_pierce:"lightning", ar_rain:"rain", ar_snipe:"lightning", ar_pinpoint:"arcane", ar_final:"rain",
    ro_cut:"shadow", ro_twin:"shadow", ro_smoke:"smoke", ro_footwork:"wind", ro_shadowstep:"shadow", ro_poison:"poison", ro_wire:"vortex", ro_check:"lightning", ro_open:"shadow", ro_afterimage:"shadow", ro_track:"arcane", ro_fan:"wind", ro_bloodmoon:"moon", ro_finale:"shadow", ro_hunt:"shadow", ro_final:"shadow",
    ma_arcane:"arcane", ma_frostseal:"ice", ma_precise:"lightning", ma_firetrail:"flame", ma_blink:"vortex", ma_echo:"wave", ma_gravity:"vortex", ma_meteor:"meteor", ma_cut:"arcane", ma_recall:"arcane", ma_chain:"lightning", ma_blizzard:"ice", ma_final:"meteor",
    pr_bolt:"rays", pr_answer:"holy", pr_afterglow:"holy", pr_shard:"ice", pr_bell:"wave", pr_halo:"holy", pr_sanctum:"holy", pr_ward:"guard", pr_relief:"holy", pr_corridor:"arcane", pr_hymn:"holy", pr_convert:"vortex", pr_radiance:"holy", pr_martyr:"holy", pr_lightray:"rays", pr_grace:"wave", pr_final:"holy",
    sm_hammer:"forge", sm_rivet:"guard", sm_armor:"guard", sm_taunt:"forge", sm_mine:"vortex", sm_drone:"forge", sm_repair:"holy", sm_wall:"guard", sm_moth:"forge", sm_circuit:"lightning", sm_rivetgun:"rays", sm_overload:"forge", sm_final:"forge",
  };
  if (bySkill[id]) return bySkill[id];
  if (/ar_(rain|bombard)|애로우 레인|화살 폭격/.test(source)) return "rain";
  if (/ma_chain|sw_thunder|연쇄 번개|뇌령|번개|lightning/.test(source)) return "lightning";
  if (/ma_blizzard|눈보라|서리|빙결|ice/.test(source)) return "ice";
  if (/firedragon|reddragon|화룡|적룡/.test(source)) return "dragon";
  if (/ma_meteor|meteorkick|유성|meteor/.test(source)) return "meteor";
  if (/ma_gravity|중력 우물|black.?hole/.test(source)) return "vortex";
  if (/ro_smoke|연막/.test(source)) return "smoke";
  if (/ro_poison|독날|맹독|poison/.test(source)) return "poison";
  if (/sw_gale|fi_sidestep|질풍|횡이동|바람|wind/.test(source)) return "wind";
  if (sk.cls === "sword") return "blade";
  if (sk.cls === "fist") return "impact";
  if (sk.cls === "archer") return "rays";
  if (sk.cls === "rogue") return "shadow";
  if (sk.cls === "mage") return "arcane";
  if (sk.cls === "priest") return "holy";
  if (sk.cls === "smith") return "forge";
  const steps = (sk.steps ?? []).map((step) => step.do);
  if (steps.includes("heal")) return "holy";
  if (steps.includes("shield") || steps.includes("parry")) return "guard";
  if (steps.includes("device")) return "forge";
  if (steps.includes("dash") || steps.includes("blink")) return "wind";
  if (steps.includes("melee")) return "blade";
  return "arcane";
}

const runeGlyphs = new Map();
function runeGlyph(sigil, color) {
  const key = `${sigil ?? "star"}|${color}`;
  let cv = runeGlyphs.get(key);
  if (cv) return cv;
  cv = new OffscreenCanvas(16, 16);
  const g = cv.getContext("2d");
  g.translate(8, 8); g.strokeStyle = color; g.lineWidth = 1.5; g.lineJoin = "miter"; g.beginPath();
  if (sigil === "heal") {
    g.moveTo(-1,-5); g.lineTo(1,-5); g.lineTo(1,-1); g.lineTo(5,-1); g.lineTo(5,1); g.lineTo(1,1); g.lineTo(1,5); g.lineTo(-1,5); g.lineTo(-1,1); g.lineTo(-5,1); g.lineTo(-5,-1); g.lineTo(-1,-1); g.closePath();
  } else if (sigil === "shield") {
    g.moveTo(0,-6); g.lineTo(5,-3); g.lineTo(4,3); g.lineTo(0,6); g.lineTo(-4,3); g.lineTo(-5,-3); g.closePath();
  } else if (sigil === "dash") {
    g.moveTo(-5,-4); g.lineTo(0,0); g.lineTo(-5,4); g.moveTo(0,-4); g.lineTo(5,0); g.lineTo(0,4);
  } else if (sigil === "blade") {
    g.moveTo(-5,4); g.lineTo(4,-5); g.moveTo(-2,5); g.lineTo(5,-2);
  } else if (sigil === "gear") {
    g.rect(-4,-4,8,8); g.moveTo(0,-7); g.lineTo(0,-4); g.moveTo(0,4); g.lineTo(0,7); g.moveTo(-7,0); g.lineTo(-4,0); g.moveTo(4,0); g.lineTo(7,0);
  } else {
    g.moveTo(0,-6); g.lineTo(2,-2); g.lineTo(6,0); g.lineTo(2,2); g.lineTo(0,6); g.lineTo(-2,2); g.lineTo(-6,0); g.lineTo(-2,-2); g.closePath();
  }
  g.stroke();
  if (sigil === "gear") { g.beginPath(); g.arc(0,0,1.7,0,Math.PI*2); g.stroke(); }
  if (runeGlyphs.size >= 96) runeGlyphs.clear();
  runeGlyphs.set(key, cv);
  return cv;
}


/** 스킬 시전: 서버 cast 이벤트 { id, s, pl, x, y, ax, ay } */
export function castFx(e, ent) {
  const sk = SKILLS[e.s];
  if (!sk) return;
  // 모든 스킬(기본 공격 제외)은 최소 1단계 연출
  let tier = Math.max(fxTier(sk), sk.kind === "basic" ? 0 : 1), pt = profTier(e.pl ?? 0);
  // 다른 사람 스킬: 품질·설정에 따라 연출 줄임 (내 스킬은 그대로)
  if (e.id !== G.you) { const k = othersScale(); if (k < 0.5) { tier = Math.min(tier, k < 0.3 ? 1 : 2); pt = 0; } if (Math.random() > k + 0.2) return; }
  // 근접 공격: 실제로 닿는 거리(사거리 + 적 몸 크기)에 휘두름 궤적을 그림 → 보이는 것 = 맞는 범위
  const mel = (sk.steps ?? []).find((s) => s.do === "melee");
  if (mel && ent) pushFx("sweeps", { id: e.id, r: mel.range * PLAYER_HIT.melee + PLAYER_HIT.meleeReach, arc: (mel.arc ?? 60) + PLAYER_HIT.meleeArc, a: (e.a ?? 0) / 1000, t0: now(), life: 0.18, col: sk.kind === "basic" ? "#ffffff" : skillColor(sk) });
  const el = elemColors(sk);
  const col = el?.[0] ?? skillColor(sk), hi = el?.[1] ?? lighten(col, 0.55);
  const x = ent?.rx ?? e.x, y = ent?.ry ?? e.y;
  const ax = e.ax ?? x, ay = e.ay ?? y;
  const steps = (sk.steps ?? []).map((s) => s.do);
  const ranged = steps.some((d) => d === "proj" || d === "line" || d === "beam");
  const areaAt = steps.includes("area") || steps.includes("zone");
  const range = sk.range ?? 200;
  const dx = ax - x, dy = ay - y, d = Math.hypot(dx, dy) || 1;
  const tx = areaAt ? x + (dx / d) * Math.min(d, range) : x, ty = areaAt ? y + (dy / d) * Math.min(d, range) : y;
  const aim = Math.atan2(dy, dx);
  const mine = e.id === G.you;
  // 매 스킬마다 전용 실루엣 연출을 하나 더한다. 상위 등급은 크기·잔광·지속 시간이 함께 상승.
  if (sk.kind !== "basic") {
    const mode = visualMode(sk);
    const life = mode === "lightning" ? 0.34 : mode === "rain" ? 1.0 : mode === "dragon" ? 0.9 : 0.72;
    pushFx("specials", {
      mode, x: tx, y: ty, sx: x, sy: y, ex: x + Math.cos(aim) * Math.min(d, range), ey: y + Math.sin(aim) * Math.min(d, range),
      a: aim, col, hi, tier, n: 5 + tier * 2, t0: now(), life: life + tier * 0.08,
    });
  }
  // 기본 공격: 앞쪽 섬광 + 작은 불꽃 (숙련도가 오르면 더 크게)
  if (sk.kind === "basic") {
    burst(x + Math.cos(aim) * 16, y - 12 + Math.sin(aim) * 10, 4 + pt * 3, pt >= 2 ? ["#fff6c0", "#ffd35a", hi] : [hi, "#ffffff", col], 120, { dir: aim, spread: 0.9, life: 0.25 });
    if (ranged) pushFx("streaks", { x, y: y - 14, x2: x + Math.cos(aim) * 40, y2: y - 14 + Math.sin(aim) * 40, col, hi, t0: now(), life: 0.12, w: 2 });
    addGlow(x + Math.cos(aim) * 14, y - 12, 30 + pt * 10, pt >= 2 ? "#ffd35a" : col, 0.18 + pt * 0.05);
    return;
  }
  // 종류별 대표 연출 (모든 스킬)
  const kinds = new Set(steps);
  const sigil = kinds.has("heal") ? "heal"
    : kinds.has("shield") || kinds.has("parry") ? "shield"
      : kinds.has("dash") || kinds.has("blink") ? "dash"
        : kinds.has("melee") ? "blade"
          : kinds.has("device") ? "gear" : "star";
  if (kinds.has("dash") || kinds.has("blink")) {
    // 잔상 줄기 + 출발점 먼지
    const dist = (sk.steps.find((s) => s.dist)?.dist ?? 100);
    pushFx("streaks", { x, y: y - 10, x2: x + Math.cos(aim) * dist, y2: y - 10 + Math.sin(aim) * dist, col, hi, t0: now(), life: 0.3, w: 4 + tier });
    burst(x, y - 4, 8 + tier * 3, [hi, "#ffffff", col], 90, { dir: aim + Math.PI, spread: 1.2, life: 0.4 });
  }
  if (kinds.has("buff") || kinds.has("shield") || kinds.has("parry") || kinds.has("taunt")) {
    // 위로 솟는 오라 + 두 겹 고리
    ring(x, y, 8, 34 + tier * 6, hi, 0.5, 2, 0.5); ring(x, y, 4, 22 + tier * 4, col, 0.4, 3, 0.5);
    burst(x, y - 6, 10 + tier * 4, [col, hi, "#ffffff"], 50, { life: 0.9, lift: 80, g: -40 });
    pushFx("pillars", { x, y, col, hi, t0: now(), life: 0.45, w: 8 + tier * 3 });
  }
  if (kinds.has("heal")) {
    const hc = ["#8aff9a", "#e0ffe0", "#ffffff"];
    burst(tx, ty - 6, 14 + tier * 4, hc, 40, { life: 1.0, lift: 70, g: -50 });
    ring(tx, ty, 6, 40 + tier * 6, "#8aff9a", 0.6, 2, 0.5);
    addGlow(tx, ty - 10, 80, "#8aff9a", 0.4);
  }
  if (kinds.has("melee")) {
    // 휘두른 방향으로 불꽃 부채
    burst(x + Math.cos(aim) * 28, y - 12 + Math.sin(aim) * 16, 8 + tier * 4, [col, hi, "#ffffff"], 170, { dir: aim, spread: 1.6, life: 0.32 });
  }
  if (ranged) {
    // 발사 섬광 + 궤적
    burst(x + Math.cos(aim) * 14, y - 14 + Math.sin(aim) * 8, 6 + tier * 3, [hi, "#ffffff", col], 150, { dir: aim, spread: 0.7, life: 0.25 });
    pushFx("streaks", { x, y: y - 14, x2: x + Math.cos(aim) * Math.min(d, range), y2: y - 14 + Math.sin(aim) * Math.min(d, range), col, hi, t0: now(), life: 0.18, w: 1 + tier });
  }
  if (kinds.has("circle") || kinds.has("zone") || kinds.has("area") || kinds.has("device")) {
    pushFx("runes", { x: tx, y: ty, r: 22 + tier * 6, col, hi, sigil, t0: now(), life: 0.6, n: 6 + tier * 2 });
  }
  // 1단계(희귀~): 발밑 충격파
  ring(x, y, 6, 30 + tier * 9 + pt * 6, col, 0.35 + tier * 0.05, 2);
  addGlow(x, y - 8, 60 + tier * 25, col, 0.25 + tier * 0.08);
  burst(x, y - 10, 5 + tier * 5 + pt * 6, [col, hi, "#ffffff"], 110 + tier * 25, { life: 0.4 + tier * 0.06 });
  // 2단계(영웅~): 회전 룬 진 + 궤적 섬광
  if (tier >= 2 || pt >= 1) pushFx("runes", { x, y, r: 26 + tier * 6, col, hi, sigil, t0: now(), life: 0.55 + tier * 0.1, n: 6 + tier * 2 });
  if (ranged && tier >= 2) pushFx("streaks", { x, y: y - 14, x2: x + Math.cos(aim) * Math.min(d, range), y2: y - 14 + Math.sin(aim) * Math.min(d, range), col, hi, t0: now(), life: 0.22, w: 2 + tier });
  if (areaAt && tier >= 1) { ring(tx, ty, 4, 34 + tier * 12, col, 0.5, 3, 0.5); ring(tx, ty, 2, 20 + tier * 8, hi, 0.4, 1.5, 0.5); }
  // 3단계(전설~): 빛 기둥 + 두 겹 고리 + 화면 흔들림
  if (tier >= 3) {
    pushFx("pillars", { x: tx, y: ty, col, hi, t0: now(), life: 0.55 + (tier - 3) * 0.25, w: 14 + (tier - 3) * 10 });
    ring(tx, ty, 10, 70 + (tier - 3) * 30, "#ffffff", 0.5, 2, 0.45);
    burst(tx, ty - 20, 18 + (tier - 3) * 14, [hi, "#ffffff", col, "#ffe08a"], 220, { life: 0.7, lift: 60 });
    addGlow(tx, ty - 20, 150 + (tier - 3) * 60, col, 0.55);
    if (mine) addTrauma(tier >= 4 ? 0.5 : 0.35);
  } else if (tier >= 2 && mine) addTrauma(0.18);
  // 4단계(궁극기): 사방으로 뻗는 빛살 별
  if (tier >= 4) pushFx("stars", { x: tx, y: ty - 18, col, hi, t0: now(), life: 0.7, n: 12 });
  // 숙련 Lv.5: 푸른 잔광, Lv.10: 황금 오라
  if (pt >= 1) burst(x, y - 18, 6, pt >= 2 ? ["#ffd35a", "#fff6c0", "#ffb347"] : ["#8ae0ff", "#d0f4ff"], 60, { life: 0.8, lift: 70, g: -30 });
  if (pt >= 2) { ring(x, y, 4, 46, "#ffd35a", 0.6, 2, 0.5); addGlow(x, y - 10, 90, "#ffb347", 0.35); }
}

/** 스킬에 맞은 적: 상위 등급일수록 큰 불꽃 */
export function hitFx(ent, e) {
  const sk = e.sk && SKILLS[e.sk];
  if (!sk || !ent) return;
  const tier = Math.max(fxTier(sk), sk.kind === "basic" ? 0 : 1);
  if (tier < 1 && !e.c && e.b !== G.you) return; // 남의 기본 공격 적중은 생략
  if (e.b !== G.you && othersScale() < 0.18) return;
  const el = elemColors(sk);
  const col = el?.[0] ?? skillColor(sk), hi = el?.[1] ?? lighten(col, 0.6);
  // 적중 프레임은 시전 이펙트와 별개로 재생: 칼날/충격/원소별로 다른 파편·충격파가 터진다.
  pushFx("impacts", {
    x: ent.rx, y: ent.ry - 12, mode: visualMode(sk), col, hi, tier,
    crit: !!e.c, seed: (ent.id * 31 + (e.b ?? 0) * 17 + Math.round(now() * 60)) >>> 0,
    t0: now(), life: 0.38 + Math.min(0.2, tier * 0.045),
  });
  if (FX.motes.length > SFX_LIMITS.motes * 0.8) { addGlow(ent.rx, ent.ry - 12, 44 + tier * 9, col, 0.28); return; }
  burst(ent.rx, ent.ry - 14, 5 + tier * 4 + (e.c ? 8 : 0), [col, hi, "#ffffff"], 170 + tier * 28, { life: 0.4, spread: 2.4 });
  if (tier >= 3 || e.c) ring(ent.rx, ent.ry - 2, 4, 22 + tier * 4, e.c ? "#ffe08a" : col, 0.28, 2, 0.5);
  if (e.c && tier >= 3) pushFx("stars", { x: ent.rx, y: ent.ry - 16, col: "#ffe08a", hi: "#ffffff", t0: now(), life: 0.3, n: 8, small: true });
  addGlow(ent.rx, ent.ry - 12, 36 + tier * 10, col, 0.25 + (e.c ? 0.2 : 0));
}

/** 숙련도 레벨업: 황금 기둥 + 별빛 */
export function profUpFx(e, ent) {
  const x = ent?.rx ?? e.x, y = ent?.ry ?? e.y, big = e.lv >= 5;
  pushFx("pillars", { x, y, col: big ? "#ffb347" : "#8ab0ff", hi: "#ffffff", t0: now(), life: big ? 1.1 : 0.7, w: big ? 20 : 12 });
  ring(x, y, 6, big ? 80 : 50, big ? "#ffd35a" : "#9ad0ff", 0.8, 3, 0.45);
  burst(x, y - 24, big ? 40 : 20, big ? ["#ffd35a", "#fff6c0", "#ffffff", "#ffb347"] : ["#9ad0ff", "#ffffff"], 170, { life: 1, lift: 90, g: 20 });
  addGlow(x, y - 20, big ? 200 : 120, big ? "#ffb347" : "#8ab0ff", 0.6);
}

export function tickSkillFx(dt) {
  // 모트는 제자리에서 압축해 만료 목록을 정리한다(매 프레임 새 배열 생성 방지).
  let write = 0;
  for (let i = 0; i < FX.motes.length; i++) {
    const p = FX.motes[i];
    p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; p.vx *= 1 - 3 * dt;
    if (p.t < p.life) FX.motes[write++] = p;
  }
  FX.motes.length = Math.min(write, SFX_LIMITS.motes);
  const t = now();
  for (const key of ["rings", "runes", "pillars", "streaks", "stars", "sweeps", "specials", "impacts"]) {
    const list = FX[key], limit = SFX_LIMITS[key] ?? 64;
    let kept = 0;
    for (let i = 0; i < list.length; i++) {
      const effect = list[i];
      if (t - effect.t0 < effect.life) list[kept++] = effect;
    }
    if (kept > limit) {
      const excess = kept - limit;
      for (let i = 0; i < limit; i++) list[i] = list[i + excess];
      kept = limit;
    }
    list.length = kept;
  }
}

/**
 * 지금 남아 있는 연출이 그려질 수 있는 월드 범위를 넉넉히 알려 준다 (3D 지면 층이 바뀐 곳만 올리도록).
 * touch(x0, y0, x1, y1)를 연출마다 부른다. 2D 그리기에는 쓰지 않는다.
 */
export function skillFxBounds(touch) {
  for (const r of FX.rings) { const R = Math.max(r.r0, r.r1) + (r.w ?? 2) + 4; touch(r.x - R, r.y - R, r.x + R, r.y + R); }
  for (const r of FX.runes) { const R = r.r + 14; touch(r.x - R, r.y - R, r.x + R, r.y + R); }
  for (const s of FX.streaks) { const p = (s.w ?? 2) + 8; touch(Math.min(s.x, s.x2) - p, Math.min(s.y, s.y2) - p, Math.max(s.x, s.x2) + p, Math.max(s.y, s.y2) + p); }
  for (const p of FX.pillars) { const w = (p.w ?? 8) + 6; touch(p.x - w, p.y - 196, p.x + w, p.y + 6); }
  for (const s of FX.stars) { const R = (s.small ? 26 : 90) * 1.25 + 6; touch(s.x - R, s.y - R, s.x + R, s.y + R); }
  for (const p of FX.motes) touch(p.x - 4, p.y - 4, p.x + 4 + (p.s ?? 2), p.y + 4 + (p.s ?? 2));
  for (const w of FX.sweeps) { const u = G.ents.get(w.id); if (!u) continue; const R = w.r + 8; touch(u.rx - R, u.ry - 4 - R, u.rx + R, u.ry - 4 + R); }
  for (const s of FX.specials) {
    const R = 190;
    touch(s.x - R, s.y - R, s.x + R, s.y + R);
    if (s.sx != null) touch(s.sx - R, s.sy - R, s.sx + R, s.sy + R);
  }
  for (const h of FX.impacts) { const R = 140; touch(h.x - R, h.y - R, h.x + R, h.y + R); }
}

export function drawSkillFx(ctx, cx, cy) {
  const t = now();
  if (!FX.rings.length && !FX.motes.length && !FX.runes.length && !FX.pillars.length && !FX.streaks.length && !FX.stars.length && !FX.sweeps.length && !FX.specials.length && !FX.impacts.length) return;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // 근접 휘두름 궤적 (초승달 모양, 시전자를 따라감)
  for (const w of FX.sweeps) {
    const u = G.ents.get(w.id);
    if (!u) continue;
    const k = (t - w.t0) / w.life, x = u.rx - cx, y = u.ry - cy - 4;
    const half = (w.arc * Math.PI) / 360, a0 = w.a - half, a1 = w.a + half;
    ctx.globalAlpha = (1 - k) * 0.55;
    ctx.fillStyle = w.col;
    ctx.beginPath();
    if (w.arc <= 50) {
      // 찌르기: 앞으로 뻗는 창끝 모양
      const ca = Math.cos(w.a), sa = Math.sin(w.a), px = -sa, py = ca, len = w.r * (0.6 + k * 0.4);
      ctx.moveTo(x + px * 4, y + py * 4); ctx.lineTo(x + ca * len, y + sa * len); ctx.lineTo(x - px * 4, y - py * 4);
    } else {
      ctx.arc(x, y, w.r, a0, a1); ctx.arc(x, y, w.r * 0.62, a1, a0, true);
    }
    ctx.closePath(); ctx.fill();
    ctx.globalAlpha = (1 - k) * 0.9; ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
    ctx.beginPath(); if (w.arc > 50) ctx.arc(x, y, w.r, a0, a1); else { ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(w.a) * w.r, y + Math.sin(w.a) * w.r); } ctx.stroke();
  }
  // 직업·스킬 계열별 시그니처 연출
  for (const s of FX.specials) {
    const k = Math.max(0, Math.min(1, (t - s.t0) / s.life));
    const fade = Math.sin(Math.PI * k) * (1 - k * 0.25);
    const x = s.x - cx, y = s.y - cy, ox = s.sx - cx, oy = s.sy - cy;
    const a = s.a, sc = 0.72 + s.tier * 0.16;
    ctx.save();
    ctx.globalAlpha = fade;
    // 신화 궁극기: 작은 장식 대신 바깥 고리·회전 룬·별 파편이 차례로 펼쳐진다.
    if (s.tier >= 4) {
      const pulse = 0.72 + Math.sin(k * Math.PI * 5) * 0.18;
      for (let q = 0; q < 3; q++) {
        const rr = (22 + q * 15 + k * (18 + q * 7)) * pulse;
        ctx.globalAlpha = fade * (0.78 - q * 0.16);
        ctx.strokeStyle = q === 1 ? s.hi : s.col; ctx.lineWidth = q === 0 ? 2.5 : 1.25;
        ctx.beginPath();
        for (let i = 0; i <= 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + (q % 2 ? -k : k) * (q + 1);
          const px = Math.round((x + Math.cos(ang) * rr) / 2) * 2;
          const py = Math.round((y + Math.sin(ang) * rr * 0.55) / 2) * 2;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 - k * 2.8, rr = 34 + k * 40;
        const px = x + Math.cos(ang) * rr, py = y + Math.sin(ang) * rr * 0.55;
        ctx.globalAlpha = fade * (0.55 + 0.35 * Math.sin(k * 12 + i));
        ctx.fillStyle = i % 3 ? s.hi : "#ffffff";
        ctx.fillRect(Math.round(px / 2) * 2, Math.round(py / 2) * 2, i % 3 ? 3 : 5, i % 3 ? 3 : 5);
      }
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (s.mode === "blade" || s.mode === "shadow" || s.mode === "wind" || s.mode === "moon") {
      const rot = a - 0.95 + k * 0.9, radius = (34 + s.tier * 9) * (0.65 + k * 0.4);
      const count = s.mode === "shadow" ? 3 : s.mode === "wind" ? 2 : 1;
      for (let j = 0; j < count; j++) {
        const rr = radius - j * 7, start = rot - 0.5 + j * 0.12, end = rot + 0.55 + j * 0.12;
        ctx.globalAlpha = fade * (j === 0 ? 0.95 : 0.48);
        ctx.strokeStyle = j === 0 ? s.col : s.hi; ctx.lineWidth = (s.mode === "wind" ? 3 : 6 - j) * (1 - k * 0.35);
        ctx.beginPath(); ctx.arc(x, y, rr, start, end); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, rr, start + 0.08, end - 0.08); ctx.stroke();
      }
      if (s.mode === "wind") {
        ctx.strokeStyle = s.hi; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(x, y, radius * 0.9, radius * 0.42, a, -0.8 + k, 1.9 + k); ctx.stroke();
      }
    } else if (s.mode === "impact" || s.mode === "meteor" || s.mode === "dragon" || s.mode === "flame") {
      const r = (18 + s.tier * 9) * (0.55 + k * 0.9);
      ctx.strokeStyle = s.col; ctx.lineWidth = 5 * (1 - k * 0.7);
      ctx.beginPath(); ctx.ellipse(x, y, r * 1.25, r * 0.58, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = s.hi; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const q = (i / 8) * Math.PI * 2 + a;
        const inner = r * 0.3, outer = r * (0.7 + (i % 2) * 0.4);
        ctx.strokeStyle = i % 2 ? s.col : s.hi; ctx.lineWidth = i % 2 ? 2.5 : 1.3;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * inner, y + Math.sin(q) * inner * 0.55);
        ctx.lineTo(x + Math.cos(q) * outer, y + Math.sin(q) * outer * 0.55); ctx.stroke();
      }
      if (s.mode === "dragon") {
        ctx.strokeStyle = s.hi; ctx.lineWidth = 7 * (1 - k * 0.65);
        ctx.beginPath(); ctx.moveTo(ox, oy - 8); ctx.bezierCurveTo(ox + Math.cos(a - 1) * 42, oy - 38, x + Math.cos(a + 1) * 36, y - 20, x, y); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 1.5; ctx.stroke();
      }
      if (s.mode === "flame") {
        for (let i = 0; i < 5; i++) {
          const q = a - 0.8 + i * 0.4;
          ctx.strokeStyle = i % 2 ? s.hi : s.col; ctx.lineWidth = 3 - k;
          ctx.beginPath(); ctx.arc(x, y, r * (0.5 + i * 0.08), q, q + 0.8); ctx.stroke();
        }
      }
      if (s.mode === "meteor") {
        for (let i = 0; i < 4; i++) {
          const sx = x - 34 + i * 22, sy = y - 72 + i * 4;
          ctx.strokeStyle = s.col; ctx.lineWidth = 4 - k * 2;
          ctx.beginPath(); ctx.moveTo(sx, sy + k * 74); ctx.lineTo(sx - 8, sy + 17 + k * 74); ctx.stroke();
          ctx.fillStyle = s.hi; ctx.fillRect(sx - 2, sy + k * 74, 3, 3);
        }
      }
    } else if (s.mode === "rain" || s.mode === "rays") {
      const count = s.mode === "rain" ? 11 : 4 + s.tier;
      for (let i = 0; i < count; i++) {
        const col = (i % 5) - 2, row = Math.floor(i / 5);
        const xx = s.mode === "rain" ? x + col * (10 + s.tier) + Math.sin(k * 9 + i) * 3 : ox + Math.cos(a) * (16 + i * 6);
        const yy = s.mode === "rain" ? y - 82 + ((k * 1.35 + row * 0.16 + (i % 5) * 0.07) % 1) * 92 : oy + Math.sin(a) * (16 + i * 6);
        const angle = s.mode === "rain" ? 1.32 : a;
        ctx.save(); ctx.translate(xx, yy); ctx.rotate(angle);
        ctx.strokeStyle = s.col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-2, -10); ctx.lineTo(2, 5); ctx.stroke();
        ctx.strokeStyle = s.hi; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-1, -7); ctx.lineTo(1, 3); ctx.stroke();
        ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 4, 2, 2);
        ctx.restore();
      }
      if (s.mode === "rain") {
        ctx.strokeStyle = s.hi; ctx.lineWidth = 1; ctx.globalAlpha = fade * 0.65;
        ctx.beginPath(); ctx.ellipse(x, y + 5, 36 + s.tier * 8, 12 + s.tier * 2, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.strokeStyle = s.hi; ctx.lineWidth = 2 + s.tier;
        ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(s.ex - cx, s.ey - cy); ctx.stroke();
      }
    } else if (s.mode === "lightning") {
      const ex = s.ex - cx, ey = s.ey - cy, dx = ex - ox, dy = ey - oy;
      const len = Math.hypot(dx, dy) || 1, px = -dy / len, py = dx / len;
      for (let branch = 0; branch < 3; branch++) {
        ctx.beginPath(); ctx.moveTo(ox, oy);
        const steps = 7, phase = branch * 1.7 + k * 5;
        for (let i = 1; i < steps; i++) {
          const q = i / steps, off = Math.sin(i * 8.7 + phase) * (10 + s.tier * 2) * (1 - q * 0.25);
          ctx.lineTo(ox + dx * q + px * off, oy + dy * q + py * off);
        }
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = branch === 0 ? s.hi : s.col; ctx.lineWidth = branch === 0 ? 2.5 : 1.3; ctx.stroke();
      }
      ctx.fillStyle = "#ffffff"; ctx.fillRect(ex - 2, ey - 2, 4, 4);
    } else if (s.mode === "ice") {
      for (let i = 0; i < 10; i++) {
        const q = (i / 10) * Math.PI * 2 + k * 4, rr = 12 + (i % 3) * 7 + s.tier * 2;
        const px = x + Math.cos(q) * rr, py = y + Math.sin(q) * rr * 0.65;
        ctx.save(); ctx.translate(px, py); ctx.rotate(q + Math.PI / 4);
        ctx.fillStyle = s.col; ctx.fillRect(-2, -7, 4, 14); ctx.fillStyle = s.hi; ctx.fillRect(-1, -6, 1, 10);
        ctx.restore();
      }
      ctx.strokeStyle = s.hi; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 18 + k * 28, 0, Math.PI * 2); ctx.stroke();
    } else if (s.mode === "holy" || s.mode === "guard") {
      const r = 12 + k * (34 + s.tier * 7);
      ctx.strokeStyle = s.col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = s.hi; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, r * 0.68, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = fade * 0.9; ctx.fillStyle = s.hi;
      ctx.fillRect(x - 2, y - 19, 4, 38); ctx.fillRect(x - 14, y - 2, 28, 4);
      for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * 9, y + Math.sin(q) * 9); ctx.lineTo(x + Math.cos(q) * (r + 12), y + Math.sin(q) * (r + 12)); ctx.stroke(); }
    } else if (s.mode === "wave") {
      for (let i = 0; i < 4; i++) {
        const r = 10 + k * (24 + i * 8);
        ctx.globalAlpha = fade * (1 - i * 0.16);
        ctx.strokeStyle = i % 2 ? s.col : s.hi; ctx.lineWidth = 2 - i * 0.25;
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, -0.72, 0.72); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.42, 0, Math.PI - 0.72, Math.PI + 0.72); ctx.stroke();
      }
      ctx.fillStyle = s.hi; ctx.fillRect(x - 2, y - 2, 4, 4);
    } else if (s.mode === "forge") {
      const r = 16 + k * 16, rot = k * Math.PI * 1.8;
      ctx.strokeStyle = s.col; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r, rot, rot + Math.PI * 1.65); ctx.stroke();
      ctx.strokeStyle = s.hi; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x, y, r * 0.64, -rot, -rot + Math.PI * 1.65); ctx.stroke();
      for (let i = 0; i < 8; i++) { const q = rot + i * Math.PI / 4; ctx.strokeStyle = i % 2 ? s.col : s.hi; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(x + Math.cos(q) * (r - 3), y + Math.sin(q) * (r - 3)); ctx.lineTo(x + Math.cos(q) * (r + 4), y + Math.sin(q) * (r + 4)); ctx.stroke(); }
      ctx.fillStyle = s.hi; ctx.fillRect(x - 3, y - 3, 6, 6);
    } else if (s.mode === "vortex") {
      // 중력 우물: 바깥 파편이 중심으로 빨려 들어가며 소용돌이 궤도를 그린다.
      const radius = 42 - k * 26;
      for (let arm = 0; arm < 3; arm++) {
        ctx.strokeStyle = arm === 1 ? s.hi : s.col; ctx.lineWidth = arm === 1 ? 2.2 : 1.4;
        ctx.beginPath();
        for (let i = 0; i <= 18; i++) {
          const q = i / 18, ang = q * Math.PI * 2.4 + k * 4 + arm * Math.PI * 2 / 3;
          const rr = radius * (1 - q * 0.88);
          const px = Math.round((x + Math.cos(ang) * rr) / 2) * 2;
          const py = Math.round((y + Math.sin(ang) * rr * 0.52) / 2) * 2;
          i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "#080611"; ctx.beginPath(); ctx.arc(x, y, 7 + k * 4, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = s.hi; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, 9 + k * 5, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 - k * 5, rr = radius * (0.72 + (i % 3) * 0.08);
        ctx.fillStyle = i % 2 ? s.col : s.hi;
        ctx.fillRect(Math.round(x + Math.cos(a) * rr), Math.round(y + Math.sin(a) * rr * 0.52), 3, 3);
      }
    } else if (s.mode === "vines") {
      // 뿌리 덫: 중심에서 뻗는 휘감는 뿌리와 잎 조각.
      for (let arm = 0; arm < 6; arm++) {
        const a = arm * Math.PI / 3 + k * 0.18;
        ctx.strokeStyle = arm % 2 ? s.col : s.hi; ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const q = i / 8, rr = 8 + q * (24 + s.tier * 5);
          const bend = Math.sin(q * Math.PI * 2 + arm) * 4;
          const px = x + Math.cos(a) * rr - Math.sin(a) * bend;
          const py = y + Math.sin(a) * rr * 0.55 + Math.cos(a) * bend * 0.55;
          i ? ctx.lineTo(Math.round(px), Math.round(py)) : ctx.moveTo(Math.round(px), Math.round(py));
        }
        ctx.stroke();
        const leafX = x + Math.cos(a) * 23, leafY = y + Math.sin(a) * 13;
        ctx.fillStyle = s.hi; ctx.fillRect(Math.round(leafX), Math.round(leafY), 4, 2);
      }
      ctx.strokeStyle = s.hi; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 13 + k * 18, 0, Math.PI * 2); ctx.stroke();
    } else if (s.mode === "smoke" || s.mode === "poison") {
      for (let i = 0; i < 8; i++) {
        const q = i * Math.PI / 4 + k * 1.2, rr = 10 + (i % 3) * 7 + k * 10;
        const px = x + Math.cos(q) * rr, py = y + Math.sin(q) * rr * 0.66;
        ctx.globalAlpha = fade * (s.mode === "smoke" ? 0.28 : 0.55);
        ctx.fillStyle = s.mode === "smoke" ? "#8d8ba6" : s.col;
        ctx.beginPath(); ctx.arc(px, py, s.mode === "smoke" ? 7 : 3 + (i % 3), 0, Math.PI * 2); ctx.fill();
        if (s.mode === "poison") { ctx.fillStyle = s.hi; ctx.fillRect(px - 1, py - 1, 2, 2); }
      }
    } else {
      const r = 10 + k * 34;
      ctx.strokeStyle = s.col; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.48, k * 1.4, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = s.hi; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, r * 0.6, r * 0.28, -k * 1.8, 0, Math.PI * 2); ctx.stroke();
      for (let i = 0; i < 6; i++) { const q = k * 4 + i * Math.PI / 3; ctx.fillStyle = i % 2 ? s.col : s.hi; ctx.fillRect(x + Math.cos(q) * r, y + Math.sin(q) * r * 0.48, 3, 3); }
    }
    ctx.restore();
  }
  // 적중 전용 애니메이션: 0~0.08초 섬광, 0.08~0.25초 충격파, 마지막 파편 낙하.
  for (const h of FX.impacts) {
    const k = Math.max(0, Math.min(1, (t - h.t0) / h.life));
    const x = h.x - cx, y = h.y - cy;
    const ease = 1 - Math.pow(1 - k, 3);
    const flash = Math.max(0, 1 - k / 0.16);
    const radius = 5 + ease * (22 + h.tier * 5);
    const seed = h.seed >>> 0;
    const rand = (i) => {
      let n = (seed + Math.imul(i + 1, 0x9e3779b1)) >>> 0;
      n ^= n >>> 16; n = Math.imul(n, 0x7feb352d); n ^= n >>> 15;
      return (n >>> 0) / 4294967295;
    };
    const polyline = (pts, color, width = 1) => {
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.stroke();
    };
    ctx.save();
    ctx.globalAlpha = 1 - k * 0.82;

    // 첫 프레임은 흰색 핵심 섬광, 바로 뒤에 짧고 굵은 컬러 플래시.
    if (flash > 0) {
      const r = 3 + flash * (h.crit ? 12 : 8);
      ctx.globalAlpha = flash * 0.95;
      ctx.fillStyle = h.crit ? "#fff3ad" : "#ffffff";
      ctx.fillRect(Math.round(x - r / 2), Math.round(y - 2), Math.ceil(r), 4);
      ctx.fillRect(Math.round(x - 2), Math.round(y - r / 2), 4, Math.ceil(r));
      ctx.fillStyle = h.hi;
      ctx.fillRect(Math.round(x - r), Math.round(y - 1), Math.ceil(r * 2), 2);
      ctx.fillRect(Math.round(x - 1), Math.round(y - r), 2, Math.ceil(r * 2));
    }

    // 모서리가 살아 있는 12각 픽셀 충격 링.
    const ringPoly = (r, color, width, phase = 0) => {
      ctx.globalAlpha = (1 - k) * 0.92;
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
      for (let i = 0; i <= 12; i++) {
        const a = (i / 12) * Math.PI * 2 + phase;
        const jitter = 1 + (i % 2) * 0.1;
        const px = Math.round((x + Math.cos(a) * r * jitter) / 2) * 2;
        const py = Math.round((y + Math.sin(a) * r * 0.52 * jitter) / 2) * 2;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    };
    ringPoly(radius, h.col, h.crit ? 3 : 2, h.seed % 4);
    if (k > 0.08) ringPoly(Math.max(2, radius * 0.68), h.hi, 1.2, -(h.seed % 3));
    if (h.crit) ringPoly(radius * 1.22, "#fff0a0", 1.5, 0.15);

    const mode = h.mode;
    if (mode === "blade" || mode === "shadow" || mode === "moon") {
      // X자 참격 잔상: 안쪽 흰 칼날 + 바깥 색 잔광.
      const len = 14 + h.tier * 7 + ease * 10;
      const rot = (seed % 628) / 100 + k * 0.55;
      for (let j = 0; j < (mode === "shadow" ? 3 : 2); j++) {
        const a = rot + j * Math.PI / (mode === "moon" ? 1.65 : 2);
        const dx = Math.cos(a) * len, dy = Math.sin(a) * len * 0.55;
        polyline([[x - dx, y - dy], [x - dx * 0.45 - 2, y - dy * 0.45 - 2], [x + dx, y + dy]], j === 0 ? h.hi : h.col, j === 0 ? 3 : 1.5);
      }
    } else if (mode === "impact" || mode === "meteor" || mode === "dragon" || mode === "flame") {
      // 강타: 갈라지는 바닥 균열과 튀어 오르는 네모 파편.
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + (seed % 40) / 100;
        const r1 = 3 + ease * 7, r2 = radius * (0.9 + rand(i) * 0.5);
        const mx = Math.cos(a + 0.16) * r1, my = Math.sin(a + 0.16) * r1 * 0.5;
        const ex = Math.cos(a) * r2, ey = Math.sin(a) * r2 * 0.5;
        polyline([[x + mx, y + my], [x + ex * 0.42, y + ey * 0.42 + 2], [x + ex, y + ey]], i % 2 ? h.col : h.hi, i % 2 ? 2 : 1);
        const sx = x + Math.cos(a) * (r2 + 4) * (0.4 + k);
        const sy = y + Math.sin(a) * (r2 + 4) * 0.5 - (1 - k) * (8 + rand(i + 20) * 10);
        ctx.globalAlpha = (1 - k) * 0.9; ctx.fillStyle = i % 3 ? h.col : h.hi;
        const size = 2 + (i % 3); ctx.fillRect(Math.round(sx), Math.round(sy), size, size);
      }
      if (mode === "dragon" || mode === "flame") {
        for (let i = 0; i < 5; i++) {
          const a = -1.1 + i * 0.55 + k * 0.4;
          const rr = radius * (0.35 + rand(i + 40) * 0.65);
          const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.6;
          ctx.globalAlpha = (1 - k) * 0.95; ctx.fillStyle = i % 2 ? h.hi : "#fff0b0";
          ctx.fillRect(Math.round(px), Math.round(py), 3 + (i % 2), 4 + (i % 2));
        }
      }
    } else if (mode === "lightning" || mode === "rays") {
      // 별 모양 전격 적중: 짧은 지그재그 가지가 중심에 모인다.
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4 + k * 0.3, len = radius * (0.75 + rand(i) * 0.65);
        const bx = Math.cos(a) * len, by = Math.sin(a) * len * 0.55;
        polyline([[x, y], [x + bx * 0.34 + 2, y + by * 0.34 - 2], [x + bx * 0.62 - 2, y + by * 0.62 + 2], [x + bx, y + by]], i % 2 ? h.col : h.hi, i % 2 ? 1.5 : 2.5);
      }
    } else if (mode === "ice") {
      // 얼음 결정은 중심에서 바깥쪽으로 자라난 뒤 조각나며 사라진다.
      for (let i = 0; i < 7; i++) {
        const a = i * Math.PI * 2 / 7 + k * 0.2, len = radius * (0.45 + rand(i) * 0.45);
        const px = x + Math.cos(a) * len, py = y + Math.sin(a) * len * 0.55;
        ctx.fillStyle = h.col; ctx.globalAlpha = (1 - k) * 0.9;
        ctx.beginPath(); ctx.moveTo(px, py - 6); ctx.lineTo(px + 3, py); ctx.lineTo(px, py + 6); ctx.lineTo(px - 3, py); ctx.closePath(); ctx.fill();
        polyline([[px, py - 5], [px, py + 5]], "#ffffff", 1);
      }
    } else if (mode === "holy" || mode === "guard") {
      // 빛의 십자 섬광과 8방향 광선.
      ctx.globalAlpha = (1 - k) * 0.9; ctx.fillStyle = h.hi;
      ctx.fillRect(x - 2, y - radius, 4, radius * 2);
      ctx.fillRect(x - radius, y - 2, radius * 2, 4);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, rr = radius * 1.25;
        polyline([[x + Math.cos(a) * 5, y + Math.sin(a) * 3], [x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.55]], h.col, 1.5);
      }
    } else if (mode === "forge") {
      // 금속 파편과 톱니 모양의 링.
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 + k * 0.2, rr = radius * (0.65 + rand(i) * 0.45);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.55;
        ctx.fillStyle = i % 2 ? h.col : h.hi; ctx.globalAlpha = (1 - k) * 0.95;
        ctx.fillRect(Math.round(px), Math.round(py), 3 + (i % 3), 2 + (i % 2));
      }
    } else if (mode === "smoke" || mode === "poison" || mode === "vortex") {
      // 연막·독·중력은 밝은 폭발 대신 어두운 조각이 중심으로 휘감긴다.
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI / 5 - k * 2.8, rr = radius * (1 - k * 0.55) * (0.45 + rand(i) * 0.6);
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.55;
        ctx.fillStyle = mode === "smoke" ? "#8d8ba6" : h.col;
        ctx.globalAlpha = (1 - k) * 0.65; ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }
    } else {
      // 비전·파동: 4개의 마름모 파편이 비껴 회전한다.
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2 + k * 1.7, rr = radius * 0.8;
        const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.55;
        ctx.fillStyle = h.hi; ctx.globalAlpha = (1 - k) * 0.9;
        ctx.fillRect(Math.round(px), Math.round(py), 3, 3);
      }
    }
    ctx.restore();
  }
  // 바닥 고리
  for (const r of FX.rings) {
    const k = (t - r.t0) / r.life, e = 1 - Math.pow(1 - k, 3);
    const rad = r.r0 + (r.r1 - r.r0) * e;
    ctx.globalAlpha = Math.max(0, 1 - k) * 0.9;
    ctx.strokeStyle = r.col; ctx.lineWidth = r.w * (1 - k * 0.5);
    ctx.beginPath(); ctx.ellipse(r.x - cx, r.y - cy, rad, rad * r.k, 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 회전 룬 진
  for (const r of FX.runes) {
    const k = (t - r.t0) / r.life, a = (1 - k) * (k < 0.15 ? k / 0.15 : 1);
    const rot = (t - r.t0) * 3, x = r.x - cx, y = r.y - cy;
    ctx.globalAlpha = a * 0.85;
    ctx.strokeStyle = r.col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(x, y, r.r, r.r * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(x, y, r.r * 0.7, r.r * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = r.hi;
    for (let i = 0; i < r.n; i++) {
      const q = rot + (i / r.n) * Math.PI * 2;
      ctx.fillRect(Math.round(x + Math.cos(q) * r.r * 0.85) - 1, Math.round(y + Math.sin(q) * r.r * 0.425) - 1, 3, 3);
    }
    ctx.beginPath();
    for (let i = 0; i <= 3; i++) { const q = -rot * 0.7 + (i * Math.PI * 2) / 3; const px = x + Math.cos(q) * r.r * 0.7, py = y + Math.sin(q) * r.r * 0.35; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.stroke();
    const glyph = runeGlyph(r.sigil, r.hi);
    ctx.globalAlpha = a * 0.9;
    ctx.drawImage(glyph, Math.round(x - 8), Math.round(y - 8));
  }
  // 궤적 섬광
  for (const s of FX.streaks) {
    const k = (t - s.t0) / s.life;
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.lineCap = "round";
    ctx.strokeStyle = s.col; ctx.lineWidth = s.w * 2 * (1 - k);
    ctx.beginPath(); ctx.moveTo(s.x - cx, s.y - cy); ctx.lineTo(s.x2 - cx, s.y2 - cy); ctx.stroke();
    ctx.strokeStyle = s.hi; ctx.lineWidth = Math.max(1, s.w * (1 - k));
    ctx.stroke();
  }
  // 빛 기둥
  for (const p of FX.pillars) {
    const k = (t - p.t0) / p.life, a = k < 0.12 ? k / 0.12 : 1 - (k - 0.12) / 0.88;
    const x = p.x - cx, y = p.y - cy, w = p.w * (1 - k * 0.4), h = 190;
    // 색마다 한 번 만든 빛줄기 그림을 늘려 찍음 (매 프레임 그라디언트 생성 X)
    ctx.globalAlpha = a * 0.7; ctx.drawImage(beam(p.col), x - w, y - h, w * 2, h);
    ctx.globalAlpha = a; ctx.drawImage(beam(p.hi), x - w * 0.35, y - h, w * 0.7, h);
  }
  // 빛살 별
  for (const s of FX.stars) {
    const k = (t - s.t0) / s.life, len = (s.small ? 26 : 90) * (0.4 + k * 0.8);
    ctx.globalAlpha = (1 - k) * 0.9;
    ctx.strokeStyle = s.hi; ctx.lineWidth = s.small ? 1 : 2;
    ctx.beginPath();
    for (let i = 0; i < s.n; i++) {
      const q = (i / s.n) * Math.PI * 2 + k * 0.6, l = len * (i % 2 ? 0.55 : 1);
      ctx.moveTo(s.x - cx, s.y - cy); ctx.lineTo(s.x - cx + Math.cos(q) * l, s.y - cy + Math.sin(q) * l * 0.7);
    }
    ctx.stroke();
  }
  // 불꽃·빛 입자
  for (const p of FX.motes) {
    const k = p.t / p.life;
    ctx.globalAlpha = Math.min(1, (1 - k) * 1.5) * (p.tw ? 0.6 + Math.sin(t * 40 + p.x) * 0.4 : 1);
    ctx.fillStyle = p.c;
    ctx.fillRect(Math.round(p.x - cx), Math.round(p.y - cy), p.s, p.s);
  }
  ctx.restore();
}
