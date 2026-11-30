// 장비 아이템: 등급(일반~신화), 옵션, 강화(최대 +99). 쿨타임 감소 효과는 이 게임에 존재하지 않는다.
import { goldCost } from "./constants.js";
import { UNIQUES, uniqueDepth, uniqueIlvl, uniqueSignature, uniqueEffectOf } from "./uniques.js";

// 유니크(보스 전용)는 맨 뒤에 붙여 기존 등급 번호를 바꾸지 않는다
export const RARITIES = ["일반", "희귀", "영웅", "전설", "신화", "심연", "유니크"];
export const RARITY_COLOR = { 일반: "#c9d1d9", 희귀: "#58a6ff", 영웅: "#d2a8ff", 전설: "#ffb347", 신화: "#ff5a6e", 심연: "#70f4e8", 유니크: "#f044ff" };
export const UNIQUE_RI = 6;
// 드롭 등급 확률(합 100). 신화는 항상 0.5%
export const RARITY_WEIGHTS = {
  normal: [62, 26, 9, 2.5, 0.5],
  elite: [40, 38, 16, 5.5, 0.5],
  boss: [22, 42, 26, 9.5, 0.5],
};
// 베르단 섬 던전 등급 확률(2차 업데이트 7장): 전설 3.5% · 신화 1.5% · 심연 0.5%, 나머지 94.5%는 일반~영웅
export const VERDAN_RARITY_WEIGHTS = {
  normal: [52, 30, 12.5, 3.5, 1.5, 0.5],
  elite: [36, 38, 20.5, 3.5, 1.5, 0.5],
  boss: [16, 46, 32.5, 3.5, 1.5, 0.5],
};
export const RARITY_MUL = [1, 1.12, 1.26, 1.42, 3.7, 5.22, 6.0]; // 기존 심연 깡스탯 대비 1.2배 상향 · 유니크 6.0(심연보다 위)
export const MYTHIC_OPT_MUL = 2;                              // 신화 추가 옵션 값 2배
const MYTHIC_V = 3;                                           // 신화 성능 버전 (옛 신화를 한 번만 올려 주기용)
const ABYSS_V = 3;                                             // 심연 깡스탯 1.2배 상향 마이그레이션 버전
export const RARITY_OPTS = [0, 1, 2, 3, 4, 5, 5];           // 추가 옵션 수 (유니크 5 + 보스 서명 능력치 + 전용 특수 능력)

export const SLOTS = ["weapon", "offhand", "helmet", "armor", "trinket"];
export const SLOT_NAME = { weapon: "무기", offhand: "보조장비", helmet: "투구", armor: "갑옷", trinket: "장신구" };

// 무기 종류: 사용 가능 직업, 리그 무기 모양, 공격력 배율
export const WEAPON_TYPES = {
  club: { name: "몽둥이", cls: ["adventurer", "priest"], rig: "club", mul: 0.95 },
  sword: { name: "장검", cls: ["adventurer", "sword"], rig: "sword", mul: 1.0 },
  greatsword: { name: "대검", cls: ["sword"], rig: "greatsword", mul: 1.08 },
  knuckle: { name: "너클", cls: ["adventurer", "fist"], rig: null, mul: 1.0 },
  bow: { name: "활", cls: ["adventurer", "archer"], rig: "bow", mul: 1.0 },
  dagger: { name: "단검", cls: ["adventurer", "rogue"], rig: "dagger", mul: 0.98 },
  staff: { name: "지팡이", cls: ["adventurer", "mage"], rig: "staff", mul: 1.05 },
  mace: { name: "메이스", cls: ["adventurer", "priest"], rig: "mace", mul: 0.95 },
  hammer: { name: "망치", cls: ["adventurer", "smith"], rig: "hammer", mul: 1.0 },
};
export const OFFHAND_TYPES = {
  shield: { name: "방패", cls: ["adventurer", "sword", "fist", "smith", "priest"] },
  quiver: { name: "화살통", cls: ["adventurer", "archer"] },
  tome: { name: "마도서", cls: ["adventurer", "mage", "priest"] },
  offdagger: { name: "보조 단검", cls: ["adventurer", "rogue"] },
};
// 직업 → 주로 떨어지는 무기·보조장비
export const CLASS_GEAR = {
  adventurer: { w: ["club", "sword", "dagger", "bow", "staff", "knuckle", "mace", "hammer"], o: ["shield", "quiver", "tome", "offdagger"] },
  sword: { w: ["sword", "greatsword"], o: ["shield"] },
  fist: { w: ["knuckle"], o: ["shield"] },
  archer: { w: ["bow"], o: ["quiver"] },
  rogue: { w: ["dagger"], o: ["offdagger"] },
  mage: { w: ["staff"], o: ["tome"] },
  priest: { w: ["mace", "club"], o: ["tome", "shield"] },
  smith: { w: ["hammer"], o: ["shield"] },
};

// 구역별 재료 이름 (아이템 레벨 = 드롭 층)
export const MATERIALS = ["나무", "청동", "철", "강철", "미스릴", "흑철", "아다만", "용골", "성은", "혼돈",
  // 101~150: 심연 성장 구간, 151~250: 베르단 재료 (20레벨씩)
  "심연", "심연", "심연", "심연", "심연", "침식 흑철", "침식 흑철", "봉인 아다만", "봉인 아다만", "유리수림", "유리수림", "폭풍시계강", "폭풍시계강", "혼돈 심장석", "혼돈 심장석"];
/** 아이템 레벨 상한: 2차 업데이트로 250까지 (베르단 장비·신화/심연 성장) */
export const ILVL_CAP = 250;
export const ARMOR_NAMES = { helmet: ["두건", "투구", "철모", "면갑"], armor: ["가죽 갑옷", "사슬 갑옷", "판금 갑옷", "전투복"], trinket: ["반지", "목걸이", "부적", "귀걸이"] };

// 추가 옵션 (쿨타임 감소 없음). v(ilvl, rarityIndex) → 값
export const OPTIONS = {
  atk: { name: "공격력", fmt: (v) => `+${v}`, roll: (l, r, R) => Math.round((2 + l * 0.9) * (0.6 + R() * 0.6) * (1 + r * 0.1)) },
  atkPct: { name: "공격력", fmt: (v) => `+${(v * 100).toFixed(1)}%`, roll: (l, r, R) => +(0.02 + R() * 0.03 + r * 0.004).toFixed(3) },
  def: { name: "방어력", fmt: (v) => `+${v}`, roll: (l, r, R) => Math.round((2 + l * 0.8) * (0.6 + R() * 0.6)) },
  hp: { name: "최대 HP", fmt: (v) => `+${v}`, roll: (l, r, R) => Math.round((12 + l * 8) * (0.6 + R() * 0.6)) },
  mp: { name: "최대 MP", fmt: (v) => `+${v}`, roll: (l, r, R) => Math.round((6 + l * 1.5) * (0.6 + R() * 0.6)) },
  crit: { name: "치명타 확률", fmt: (v) => `+${(v * 100).toFixed(1)}%p`, roll: (l, r, R) => +(0.01 + R() * 0.02 + r * 0.003).toFixed(3) },
  critDmg: { name: "치명타 피해", fmt: (v) => `+${(v * 100).toFixed(1)}%p`, roll: (l, r, R) => +(0.03 + R() * 0.05 + r * 0.006).toFixed(3) },
  aspd: { name: "공격 속도", fmt: (v) => `+${(v * 100).toFixed(1)}%`, roll: (l, r, R) => +(0.02 + R() * 0.03).toFixed(3) },
  move: { name: "이동 속도", fmt: (v) => `+${(v * 100).toFixed(1)}%`, roll: (l, r, R) => +(0.02 + R() * 0.03).toFixed(3) },
  dmg: { name: "주는 피해", fmt: (v) => `+${(v * 100).toFixed(1)}%`, roll: (l, r, R) => +(0.02 + R() * 0.03 + r * 0.004).toFixed(3) },
  dr: { name: "받는 피해 감소", fmt: (v) => `${(v * 100).toFixed(1)}%`, roll: (l, r, R) => +(0.015 + R() * 0.02).toFixed(3) },
  hpRegen: { name: "초당 HP 회복", fmt: (v) => `+${v}`, roll: (l, r, R) => +((0.5 + l * 0.2) * (0.6 + R() * 0.6)).toFixed(1) },
  mpRegen: { name: "MP 회복 속도", fmt: (v) => `+${(v * 100).toFixed(0)}%`, roll: (l, r, R) => +(0.05 + R() * 0.1).toFixed(2) },
  heal: { name: "치유량", fmt: (v) => `+${(v * 100).toFixed(1)}%`, roll: (l, r, R) => +(0.03 + R() * 0.04).toFixed(3) },
};
const OPTION_KEYS = Object.keys(OPTIONS);

// 베르단 수식어 (2차 업데이트 8.2): 인챈트와 별개, 추가 옵션 칸을 하나 쓴다. 지역 각인 번호(1~10)와 1:1
//  v는 효과 크기. 상한·내부 쿨타임은 서버 판정(server/game/skills.js · combat.js)에서 적용
export const VMODS = {
  vm_erosion: { name: "침식의", zone: 1, desc: (v) => `지속 피해에 걸린 적에게 주는 피해 +${(v * 100).toFixed(1)}% (보스 상대 상한 15%)`, roll: (R) => +(0.10 + R() * 0.08).toFixed(3) },
  vm_oblivion: { name: "망각의", zone: 2, desc: (v) => `감속·속박·기절 등 제어된 적에게 주는 피해 +${(v * 100).toFixed(1)}% (보스는 그로기 중에만)`, roll: (R) => +(0.10 + R() * 0.08).toFixed(3) },
  vm_constellation: { name: "성좌의", zone: 3, desc: (v) => `표식이 새겨진 정예·보스에게 치명타 피해 +${(v * 100).toFixed(1)}%p`, roll: (R) => +(0.15 + R() * 0.15).toFixed(3) },
  vm_trench: { name: "해구의", zone: 4, desc: (v) => `회피·막기 성공 시 최대 HP ${(v * 100).toFixed(1)}% 보호막 (재사용 6초)`, roll: (R) => +(0.06 + R() * 0.04).toFixed(3) },
  vm_glassblade: { name: "유리칼날의", zone: 5, desc: (v) => `치명타 피해 +${(v * 100).toFixed(1)}%p, 방어력 -${(v * 40).toFixed(1)}%`, roll: (R) => +(0.20 + R() * 0.15).toFixed(3) },
  vm_primeval: { name: "원시림의", zone: 6, desc: (v) => `연속 타격 중 적중마다 최대 HP ${(v * 100).toFixed(2)}% 회복 (0.5초마다, 초당 최대 2%)`, roll: (R) => +(0.004 + R() * 0.004).toFixed(4) },
  vm_stormstep: { name: "폭풍걸음의", zone: 7, desc: (v) => `이동기 사용 후 2.5초간 이동 속도 +${(v * 100).toFixed(1)}%, 공격 속도 +${(v * 50).toFixed(1)}% (재사용 6초)`, roll: (R) => +(0.10 + R() * 0.08).toFixed(3) },
  vm_clockwork: { name: "시계태엽의", zone: 8, desc: (v) => `회피·막기 성공 시 모든 스킬 재사용 대기 ${v.toFixed(2)}초 감소 (재사용 5초)`, roll: (R) => +(0.5 + R() * 0.5).toFixed(2) },
  vm_lightless: { name: "무광의", zone: 9, desc: (v) => `약화·표식 상태의 적에게 주는 피해 +${(v * 100).toFixed(1)}% (침식·성좌와 합산 상한 35%)`, roll: (R) => +(0.10 + R() * 0.08).toFixed(3) },
  vm_heartcore: { name: "심장부의", zone: 10, desc: (v) => `보스의 예고 공격을 피하면 4초 안의 다음 공격 피해 +${(v * 100).toFixed(1)}% (재사용 8초)`, roll: (R) => +(0.20 + R() * 0.15).toFixed(3) },
};
export const VMOD_KEYS = Object.keys(VMODS);
/** 옵션 정보 (일반 옵션 또는 베르단 수식어) */
export function optInfo(k) {
  if (OPTIONS[k]) return OPTIONS[k];
  const m = VMODS[k];
  return m ? { name: m.name + " 수식어", fmt: (v) => m.desc(v), vmod: true } : null;
}
/** 지역 번호(1~10) → 수식어 키 */
export const VMOD_BY_ZONE = Object.fromEntries(VMOD_KEYS.map((k) => [VMODS[k].zone, k]));
function rollOptions(R, ilvl, rarityIndex, existing = []) {
  const out = Array.isArray(existing)
    ? existing.filter((o) => o && (OPTIONS[o.k] || VMODS[o.k]) && Number.isFinite(o.v)).slice(0, RARITY_OPTS[rarityIndex])
    : [];
  const used = new Set(out.map((o) => o.k));
  const keys = OPTION_KEYS.filter((k) => !used.has(k));
  while (out.length < RARITY_OPTS[rarityIndex] && keys.length) {
    const k = keys.splice(Math.floor(R() * keys.length), 1)[0];
    const v = OPTIONS[k].roll(ilvl, rarityIndex, R);
    out.push({ k, v: rarityIndex === 4 ? +(v * MYTHIC_OPT_MUL).toFixed(3) : v });
  }
  return out;
}

// 신화 고유 효과 (상향됨)
export const MYTHIC_EFFECTS = {
  swift_kill: { name: "질주하는 사냥꾼", desc: "적 처치 시 3초간 이동 속도 +40%, 주는 피해 +10%" },
  thunder_echo: { name: "천둥의 메아리", desc: "치명타 시 25% 확률로 공격력 180%의 번개 추가 피해 (내부 쿨타임 0.8초)" },
  iron_will: { name: "강철 의지", desc: "HP 40% 이하일 때 받는 피해 -30%" },
  vampiric: { name: "핏빛 갈증", desc: "준 피해의 5%만큼 HP 회복 (초당 최대 HP 8% 상한)" },
  mana_font: { name: "마력의 샘", desc: "적 처치 시 최대 MP 10% 회복" },
  guardian: { name: "수호자의 가호", desc: "10초마다 최대 HP 16%의 보호막 (중첩 불가)" },
  berserk: { name: "광전사의 피", desc: "HP 50% 이하일 때 주는 피해 +24%" },
  ember: { name: "잔불", desc: "적중 시 15% 확률로 화상 (3초간 초당 공격력 60%)" },
};

// 심연 고유 효과. 다섯 유물은 서로 다른 효과 2개씩 고정으로 가진다.
export const ABYSS_EFFECTS = {
  rift_surge: { name: "균열 폭주", desc: "직접 공격 적중 시 12% 확률로 공격력 160% 추가 피해 (재사용 1.2초)" },
  rift_hunt: { name: "차원 사냥", desc: "적 처치 시 4초간 이동 속도 +25%, 주는 피해 +12%" },
  null_guard: { name: "무효 장벽", desc: "HP가 40% 이하로 떨어지면 최대 HP 20% 보호막 (재사용 18초)" },
  null_rebound: { name: "공허 반사", desc: "몬스터에게 피격되면 공격력 50% 피해 반사 (재사용 3초)" },
  eclipse_focus: { name: "일식 집중", desc: "치명타 피해 +20%p" },
  eclipse_mark: { name: "황혼 각인", desc: "직접 공격 적중 시 20% 확률로 4초간 대상에게 주는 피해 +15% (재사용 3초)" },
  chrono_step: { name: "시간 도약", desc: "피격 시 2.5초간 이동 속도 +25% (재사용 8초)" },
  chrono_guard: { name: "시간의 방패", desc: "피격 시 받는 피해 18% 감소 (재사용 12초)" },
  star_siphon: { name: "별빛 흡수", desc: "직접 공격 피해의 7%만큼 HP 회복 (초당 최대 HP 10% 제한)" },
  star_bloom: { name: "성운 개화", desc: "적 처치 시 HP와 MP 각각 최대치의 8% 회복" },
};
const ABYSS_KEYS = Object.keys(ABYSS_EFFECTS);
export const ABYSS_WEAPON_BONUS = { dmg: 0.216 };
/** 신화 무기 기본 추가 능력치 */
export const MYTHIC_WEAPON_BONUS = { dmg: 0.12 }; // 2배 상향 (6% → 12%)
const MYTHIC_KEYS = Object.keys(MYTHIC_EFFECTS);
const MYTHIC_TITLES = ["태초의", "몰락한 왕의", "별을 삼킨", "영원한", "잊힌 신의", "끝없는", "심연을 본", "황혼의"];

const pickW = (R, weights) => {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = R() * total;
  for (let i = 0; i < weights.length; i++) if ((x -= weights[i]) < 0) return i;
  return weights.length - 1;
};
const pick = (R, arr) => arr[Math.floor(R() * arr.length)];
/** 현재 효과를 제외한 신화 고유 효과 중 하나를 선택한다. */
export function rollMythicEffect(R, current) {
  const candidates = MYTHIC_KEYS.filter((key) => key !== current);
  return pick(R, candidates.length ? candidates : MYTHIC_KEYS);
}
/** 심연 고유 효과 리롤: 현재 효과와 같은 아이템의 다른 효과를 제외한다. */
export function rollAbyssEffect(R, current, other) {
  const candidates = ABYSS_KEYS.filter((key) => key !== current && key !== other);
  return pick(R, candidates.length ? candidates : ABYSS_KEYS.filter((key) => key !== current));
}

// 방어구 종류별 특징 (이름만 다르고 똑같던 문제 해결). [방어 배율, HP 배율, MP 배율, 덤 능력치]
//  갑옷: 가죽(가볍고 빠름) · 사슬(균형+피해 감소) · 판금(단단하지만 무거움) · 전투복(치명타)
//  투구: 두건(마나) · 투구(균형) · 철모(방어) · 면갑(체력)
//  장신구: 반지(공격) · 목걸이(체력) · 부적(마나·회복) · 귀걸이(치명타)
export const VARIANT_TRAITS = {
  armor: [
    { def: 0.75, hp: 0.9, extra: { move: 0.04 }, desc: "가벼움: 이동 속도 +4%" },
    { def: 1.0, hp: 1.0, extra: { dr: 0.02 }, desc: "균형: 받는 피해 -2%" },
    { def: 1.35, hp: 1.15, extra: { move: -0.03 }, desc: "단단함: 방어·HP 높음, 이동 속도 -3%" },
    { def: 0.85, hp: 0.95, extra: { crit: 0.02 }, desc: "날렵함: 치명타 +2%p" },
  ],
  helmet: [
    { def: 0.7, hp: 0.85, mp: 12, desc: "마나: 최대 MP +" },
    { def: 1.0, hp: 1.0, desc: "균형" },
    { def: 1.3, hp: 0.9, desc: "방어 위주" },
    { def: 0.85, hp: 1.3, desc: "체력 위주" },
  ],
  trinket: [
    { hp: 0.6, mpm: 0.6, extra: { atkPct: 0.02 }, desc: "공격력 +2%" },
    { hp: 1.4, mpm: 0.7, desc: "체력 위주" },
    { hp: 0.7, mpm: 1.6, extra: { mpRegen: 0.08 }, desc: "마나 위주, MP 회복 +8%" },
    { hp: 0.7, mpm: 0.8, extra: { crit: 0.015 }, desc: "치명타 +1.5%p" },
  ],
};
/** 장비 기본 능력치 (variant = 방어구 종류) */
export function baseStats(slot, type, ilvl, rarityIndex, variant = 1) {
  const m = RARITY_MUL[rarityIndex];
  const tr = VARIANT_TRAITS[slot]?.[variant];
  if (tr) {
    let o;
    if (slot === "armor") o = { def: Math.round((4 + ilvl * 1.8) * m * tr.def), hp: Math.round((14 + ilvl * 9) * m * tr.hp) };
    else if (slot === "helmet") o = { def: Math.round((2 + ilvl * 1.0) * m * tr.def), hp: Math.round((8 + ilvl * 5) * m * tr.hp) };
    else o = { hp: Math.round((6 + ilvl * 4) * m * tr.hp), mp: Math.round((4 + ilvl * 1) * m * tr.mpm) };
    if (tr.mp) o.mp = Math.round((tr.mp + ilvl * 1.2) * m);
    return { ...o, ...(tr.extra ?? {}) };
  }
  switch (slot) {
    case "weapon": return { atk: Math.round((5 + ilvl * 2.4) * (WEAPON_TYPES[type]?.mul ?? 1) * m) };
    case "offhand":
      if (type === "shield") return { def: Math.round((3 + ilvl * 1.3) * m), hp: Math.round((10 + ilvl * 6) * m) };
      if (type === "quiver") return { atk: Math.round((1 + ilvl * 0.8) * m), crit: 0.01 };
      if (type === "tome") return { atk: Math.round((1 + ilvl * 0.7) * m), mp: Math.round((10 + ilvl * 2) * m) };
      return { atk: Math.round((1 + ilvl * 0.8) * m), aspd: 0.02 };
    case "helmet": return { def: Math.round((2 + ilvl * 1.0) * m), hp: Math.round((8 + ilvl * 5) * m) };
    case "armor": return { def: Math.round((4 + ilvl * 1.8) * m), hp: Math.round((14 + ilvl * 9) * m) };
    case "trinket": return { hp: Math.round((6 + ilvl * 4) * m), mp: Math.round((4 + ilvl * 1) * m) };
  }
  return {};
}

/** 아이템 이름 */
export function itemName(it) {
  if (typeof it.uniqueName === "string" && it.uniqueName) return it.uniqueName;
  if (typeof it.relicName === "string" && it.relicName) return it.relicName;
  // 재료 이름: 관리자가 정한 게 있으면 그대로(it.mat), 아니면 아이템 레벨에 따라
  const mat = Number.isInteger(it.mat) && MATERIALS[it.mat] ? MATERIALS[it.mat] : MATERIALS[Math.min(MATERIALS.length - 1, Math.floor((it.ilvl - 1) / 10))];
  let n;
  if (it.slot === "weapon") n = `${mat} ${WEAPON_TYPES[it.type].name}`;
  else if (it.slot === "offhand") n = `${mat} ${OFFHAND_TYPES[it.type].name}`;
  else n = `${mat} ${ARMOR_NAMES[it.slot][it.variant ?? 0]}`;
  if (it.mythic) n = `${it.title ?? "태초의"} ${n}`;
  return n;
}

/**
 * 장비 생성. R: 0~1 난수 함수(서버는 보안 난수 사용)
 * opts: { ilvl, cls, tier: 'normal'|'elite'|'boss', rarity?: 강제 등급 }
 */
export function rollItem(R, { ilvl, cls = "adventurer", tier = "normal", rarity }) {
  const ri = rarity != null ? RARITIES.indexOf(rarity) : pickW(R, RARITY_WEIGHTS[tier] ?? RARITY_WEIGHTS.normal);
  const slot = pick(R, ["weapon", "weapon", "offhand", "helmet", "armor", "armor", "trinket"]);
  const gear = CLASS_GEAR[cls] ?? CLASS_GEAR.adventurer;
  let type = null, variant = 0;
  if (slot === "weapon") type = R() < 0.75 ? pick(R, gear.w) : pick(R, Object.keys(WEAPON_TYPES));
  else if (slot === "offhand") type = R() < 0.75 ? pick(R, gear.o) : pick(R, Object.keys(OFFHAND_TYPES));
  else variant = Math.floor(R() * 4);
  const it = { slot, type, variant, rarity: RARITIES[ri], ilvl, enh: 0, base: baseStats(slot, type, ilvl, ri, variant), opts: rollOptions(R, ilvl, ri) };
  if (ri === 4 && slot === "weapon") Object.assign(it.base, MYTHIC_WEAPON_BONUS);
  if (ri === 5 && slot === "weapon") Object.assign(it.base, ABYSS_WEAPON_BONUS);
  if (ri === 4) {
    it.mythicV = MYTHIC_V;
    it.mythic = pick(R, MYTHIC_KEYS);
    it.title = pick(R, MYTHIC_TITLES);
  } else if (ri === 5) {
    it.abyssV = ABYSS_V;
    it.abyssEffects = ABYSS_KEYS.slice(0, 2);
  }
  it.name = itemName(it);
  it.dur = it.maxDur = maxDurability(it);
  it.durV = DURABILITY_VERSION;
  return it;
}

/** 옵션 값의 일반적인 최대치(관리자 지정 아이템 기본값·검증용): 난수를 최대로 굴린 값 */
export function optionMax(k, ilvl, ri) { const v = OPTIONS[k].roll(ilvl, ri, () => 0.999); return ri === 4 ? +(v * MYTHIC_OPT_MUL).toFixed(3) : v; }
export const MYTHIC_TITLE_LIST = MYTHIC_TITLES;
/**
 * 관리자가 고른 그대로 장비 만들기 (무작위 아님). 잘못된 값은 고치거나 null.
 * spec: { slot, type?, variant?, rarity, ilvl, enh?, opts?: [{k, v}], mythic?, title?, ench?, mat?: 재료 번호(없으면 레벨대로) }
 */
export function makeItem(spec) {
  const slot = SLOTS.includes(spec.slot) ? spec.slot : null;
  if (!slot) return null;
  const ri = Math.max(0, RARITIES.indexOf(spec.rarity));
  const ilvlCap = spec.ilvlCap ?? ILVL_CAP;
  const ilvl = Math.max(1, Math.min(ilvlCap, Math.floor(Number(spec.ilvl) || 1)));
  let type = null, variant = 0;
  if (slot === "weapon") { type = WEAPON_TYPES[spec.type] ? spec.type : "sword"; }
  else if (slot === "offhand") { type = OFFHAND_TYPES[spec.type] ? spec.type : "shield"; }
  else variant = Math.max(0, Math.min(3, Math.floor(Number(spec.variant) || 0)));
  const it = { slot, type, variant, rarity: RARITIES[ri], ilvl, enh: Math.max(0, Math.min(MAX_ENH, Math.floor(Number(spec.enh) || 0))), base: baseStats(slot, type, ilvl, ri, variant), opts: [] };
  if (ri === 4 && slot === "weapon") Object.assign(it.base, MYTHIC_WEAPON_BONUS);
  if (ri === 5 && slot === "weapon") Object.assign(it.base, ABYSS_WEAPON_BONUS);
  // 추가 옵션: 같은 옵션 중복 없이, 등급별 개수까지, 값은 0 ~ 일반 최대치의 3배
  const seen = new Set();
  for (const o of Array.isArray(spec.opts) ? spec.opts : []) {
    if (!o || !(OPTIONS[o.k] || VMODS[o.k]) || seen.has(o.k) || it.opts.length >= RARITY_OPTS[ri]) continue;
    if (VMODS[o.k] && it.opts.some((x) => VMODS[x.k])) continue; // 수식어는 장비 하나에 하나
    const max = VMODS[o.k] ? VMODS[o.k].roll(() => 0.999) : Math.abs(optionMax(o.k, ilvl, ri)) * 3 * (ri === 4 ? MYTHIC_OPT_MUL : 1);
    const v = Number(o.v);
    if (!Number.isFinite(v)) continue;
    seen.add(o.k);
    it.opts.push({ k: o.k, v: +Math.max(0, Math.min(max, v)).toFixed(3) });
  }
  // 심연 등급은 일반 옵션도 정확히 5개를 갖도록 부족분을 보충한다.
  if (ri === 5) it.opts = rollOptions(Math.random, ilvl, ri, it.opts);
  if (ri === 4) {
    it.mythicV = MYTHIC_V;
    it.mythic = MYTHIC_EFFECTS[spec.mythic] ? spec.mythic : MYTHIC_KEYS[0];
    it.title = MYTHIC_TITLES.includes(spec.title) ? spec.title : MYTHIC_TITLES[0];
  } else if (ri === 5) {
    const effects = Array.isArray(spec.abyssEffects) ? [...new Set(spec.abyssEffects.filter((k) => ABYSS_EFFECTS[k]))].slice(0, 2) : [];
    for (const k of ABYSS_KEYS) if (effects.length < 2 && !effects.includes(k)) effects.push(k);
    it.abyssV = ABYSS_V;
    it.abyssEffects = effects;
  }
  if (ri === UNIQUE_RI) {
    // 유니크는 반드시 보스 ID와 부위가 정확히 일치해야 한다.
    const def = typeof spec.unique === "string" ? UNIQUES[spec.unique] : null;
    if (!def || def.slot !== slot) return null;
    applyUnique(it, def, Number(spec.uDepth) || ilvl);
  }
  if (spec.ench && ENCHANTS[spec.ench]) it.ench = spec.ench;
  const mat = Number(spec.mat);
  if (Number.isInteger(mat) && mat >= 0 && mat < MATERIALS.length) it.mat = mat; // 재료 이름 고정 (신화가 레벨 따라 커져도 유지)
  it.name = itemName(it);
  it.dur = it.maxDur = maxDurability(it);
  it.durV = DURABILITY_VERSION;
  return it;
}

/** 유니크 정의를 장비에 입힌다: 이름·보스·깊이 + 서명 능력치를 기본 능력치에 더함 */
function applyUnique(it, def, depth) {
  if (!def) return it;
  it.unique = def.id;
  it.uniqueName = def.name;
  it.uDepth = Math.max(1, Math.floor(depth));
  it.uniqueV = UNIQUE_V;
  for (const [k, v] of Object.entries(uniqueSignature(def, it.uDepth, it.ilvl))) it.base[k] = +((it.base[k] ?? 0) + v).toFixed(3);
  it.name = def.name;
  return it;
}
/**
 * 보스 유니크 드롭: 그 보스의 유니크 하나. 무기·보조장비 종류는 줍는 사람 직업에 맞춘다.
 * opts: { boss, dungeon, floor, cls }
 */
export function rollUnique(R, { boss, dungeon = 1, floor = 1, cls = "adventurer" } = {}) {
  const def = UNIQUES[boss];
  if (!def) return null;
  const depth = uniqueDepth(dungeon, floor);
  const ilvl = Math.min(ILVL_CAP, uniqueIlvl(depth));
  const gear = CLASS_GEAR[cls] ?? CLASS_GEAR.adventurer;
  const type = def.slot === "weapon" ? pick(R, gear.w) : def.slot === "offhand" ? pick(R, gear.o) : undefined;
  const variant = ["helmet", "armor", "trinket"].includes(def.slot) ? Math.floor(R() * 4) : 0;
  const it = makeItem({ slot: def.slot, type, variant, rarity: "유니크", ilvl, unique: def.id, uDepth: depth });
  if (!it) return null;
  it.opts = rollOptions(R, ilvl, UNIQUE_RI);
  it.dur = it.maxDur = maxDurability(it);
  return it;
}

// 제2 던전 전용 심연 유물: 다섯 종류 모두 심연 등급, 고정 능력치와 고유 효과 2개를 가진다.
const ABYSS_RELICS = [
  { id: "rift-edge", name: "균열 절단자", color: "#ff647d", slot: "weapon", base: { dmg: 0.264, crit: 0.048 }, effects: ["rift_surge", "rift_hunt"] },
  { id: "null-aegis", name: "무효의 방벽", color: "#65d9e5", slot: "offhand", base: { def: 66, hp: 360, dr: 0.084 }, effects: ["null_guard", "null_rebound"] },
  { id: "eclipse-visor", name: "일식의 면갑", color: "#c18aff", slot: "helmet", base: { def: 43.2, hp: 264, critDmg: 0.156 }, effects: ["eclipse_focus", "eclipse_mark"] },
  { id: "chrono-mantle", name: "무음의 망토", color: "#65d9e5", slot: "armor", base: { def: 81.6, hp: 432, move: 0.06, dr: 0.072 }, effects: ["chrono_step", "chrono_guard"] },
  { id: "star-heart", name: "심연의 인장", color: "#d0a0ff", slot: "trinket", base: { hp: 288, mp: 192, atkPct: 0.12, crit: 0.048 }, effects: ["star_siphon", "star_bloom"] },
];
export function rollAbyssRelic(R, { ilvl, cls = "adventurer" } = {}) {
  const gear = CLASS_GEAR[cls] ?? CLASS_GEAR.adventurer;
  const relic = pick(R, ABYSS_RELICS);
  const level = Math.max(1, Math.min(ILVL_CAP, Math.floor(ilvl || 1)));
  const type = relic.slot === "weapon" ? pick(R, gear.w) : relic.slot === "offhand" ? pick(R, gear.o) : undefined;
  const variant = ["helmet", "armor", "trinket"].includes(relic.slot) ? Math.floor(R() * 4) : 0;
  const it = makeItem({ slot: relic.slot, type, variant, rarity: "심연", ilvl: level, abyssEffects: relic.effects, opts: rollOptions(R, level, 5) });
  if (!it) return null;
  it.relic = relic.id;
  it.relicName = relic.name;
  it.relicColor = relic.color;
  for (const [k, v] of Object.entries(relic.base)) it.base[k] = (it.base[k] ?? 0) + v;
  it.abyssEffects = relic.effects.slice();
  it.abyssV = ABYSS_V;
  it.name = relic.name;
  it.dur = it.maxDur = maxDurability(it);
  it.durV = DURABILITY_VERSION;
  return it;
}

/** 기존에 전설로 지급된 다섯 유물은 로그인 시 심연 등급으로 한 번만 승급한다. */
export function ensureAbyss(it) {
  if (!it || typeof it !== "object") return it;
  const relic = ABYSS_RELICS.find((r) => r.id === it.relic);
  if (relic) {
    if ((it.abyssV ?? 0) < ABYSS_V || it.rarity !== "심연") {
      const oldMax = Number.isFinite(it.maxDur) && it.maxDur > 0 ? it.maxDur : maxDurability({ ...it, rarity: "전설" });
      const oldDur = Number.isFinite(it.dur) ? it.dur : oldMax;
      const ratio = Math.max(0, Math.min(1, oldDur / oldMax));
      it.rarity = "심연";
      it.base = baseStats(it.slot, it.type, it.ilvl, 5, it.variant ?? 1);
      if (it.slot === "weapon") Object.assign(it.base, ABYSS_WEAPON_BONUS);
      for (const [k, v] of Object.entries(relic.base)) it.base[k] = (it.base[k] ?? 0) + v;
      it.opts = rollOptions(Math.random, it.ilvl, 5, it.opts);
      it.abyssV = ABYSS_V;
      it.maxDur = maxDurability(it);
      it.dur = +(it.maxDur * ratio).toFixed(2);
      it.durV = DURABILITY_VERSION;
    }
    it.relicName = relic.name;
    it.relicColor = relic.color;
    // 리롤된 효과는 유지하고, 누락·잘못된 효과만 유물의 기본 효과로 채운다.
    const effects = Array.isArray(it.abyssEffects)
      ? [...new Set(it.abyssEffects.filter((key) => ABYSS_EFFECTS[key]))].slice(0, 2)
      : [];
    for (const key of relic.effects) if (effects.length < 2 && !effects.includes(key)) effects.push(key);
    it.abyssEffects = effects;
    it.name = relic.name;
    return it;
  }
  if (it.rarity === "심연") {
    if ((it.abyssV ?? 0) < ABYSS_V) {
      it.base = baseStats(it.slot, it.type, it.ilvl, 5, it.variant ?? 1);
      if (it.slot === "weapon") Object.assign(it.base, ABYSS_WEAPON_BONUS);
      it.opts = rollOptions(Math.random, it.ilvl, 5, it.opts);
      it.abyssV = ABYSS_V;
    }
    const effects = Array.isArray(it.abyssEffects) ? [...new Set(it.abyssEffects.filter((k) => ABYSS_EFFECTS[k]))].slice(0, 2) : [];
    for (const k of ABYSS_KEYS) if (effects.length < 2 && !effects.includes(k)) effects.push(k);
    it.abyssEffects = effects;
  }
  return it;
}

/** 심연 장비도 신화처럼 캐릭터 레벨을 따라 성장한다. 기존 유물 고정 보너스는 재계산 때 다시 더한다. */
export function syncAbyss(ch) {
  let changed = false;
  const targetLevel = Math.max(1, Math.floor(Number(ch?.level) || 1));
  for (const it of [...Object.values(ch?.equip ?? {}), ...(ch?.inv ?? [])]) {
    if (!it || it.rarity !== "심연") continue;
    if ((it.ilvl ?? 1) >= targetLevel) continue;
    it.ilvl = Math.min(ILVL_CAP, targetLevel);
    it.base = baseStats(it.slot, it.type, it.ilvl, 5, it.variant ?? 1);
    if (it.slot === "weapon") Object.assign(it.base, ABYSS_WEAPON_BONUS);
    const relic = ABYSS_RELICS.find((r) => r.id === it.relic);
    if (relic) for (const [k, v] of Object.entries(relic.base)) it.base[k] = (it.base[k] ?? 0) + v;
    it.abyssV = ABYSS_V;
    it.name = itemName(it);
    changed = true;
  }
  return changed;
}

/**
 * 유니크 기준 변경(배율·옵션 수) 반영: 예전 기준으로 만들어진 유니크를 지금 기준으로 다시 계산한다.
 * 기본 능력치 = 지금 배율의 기본치 + 서명 능력치, 옵션이 모자라면 채운다. 이미 맞으면 손대지 않는다.
 */
export const UNIQUE_V = 2;
export function syncUnique(ch, R = Math.random) {
  let changed = false;
  for (const it of [...Object.values(ch?.equip ?? {}), ...(ch?.inv ?? [])]) {
    if (!it || it.rarity !== "유니크" || !UNIQUES[it.unique] || (it.uniqueV ?? 1) >= UNIQUE_V) continue;
    it.base = baseStats(it.slot, it.type, it.ilvl, UNIQUE_RI, it.variant ?? 1);
    for (const [k, v] of Object.entries(uniqueSignature(UNIQUES[it.unique], it.uDepth ?? it.ilvl, it.ilvl))) it.base[k] = +((it.base[k] ?? 0) + v).toFixed(3);
    if ((it.opts?.length ?? 0) < RARITY_OPTS[UNIQUE_RI]) it.opts = rollOptions(R, it.ilvl, UNIQUE_RI, it.opts ?? []); // 있던 옵션은 두고 모자란 만큼만 추가
    it.uniqueV = UNIQUE_V;
    changed = true;
  }
  return changed;
}

/** 보관고 심연 유물 5종은 각각 1%(총 5%), 나머지 95%는 일반~전설 장비. */
export function rollAbyssVaultItem(R, opts = {}) {
  if (R() < 0.05) return rollAbyssRelic(R, opts);
  const rarityIndex = pickW(R, [62, 26, 9, 2.5]);
  // 일반~전설 보상은 기존 레벨 100 기준을 유지한다. 심연 유물만 캐릭터 레벨까지 성장한다.
  return rollItem(R, { ...opts, ilvl: Math.min(100, opts.ilvl ?? 100), rarity: RARITIES[rarityIndex] });
}

// ── 장비 내구도 (모든 장비): 무기·보조장비(방패 제외)·장신구는 스킬을 쓸 때, 갑옷·투구·방패는 맞을 때 닳고,
//    쓰러지면 장착한 장비 모두 최대치의 10% 감소. 0이 되면 '부서짐' → 그 장비 능력치 30%만, 강화 보너스 없음. 대장장이에게 수선.
export const DUR_PER_CAST = 0.1;
export const DUR_CAST = { weapon: 0.1, offhand: 0.05, trinket: 0.05 }; // 스킬 1번
export const DUR_HIT = { armor: 0.1, helmet: 0.08, offhand: 0.1 };     // 맞을 때 1번 (offhand는 방패만)
export const isBroken = (it) => it?.dur != null && it.dur <= 0;
export const DUR_DEATH = 0.1;
export const BROKEN_MUL = 0.3;
export const DURABILITY_VERSION = 3;
/** 일반~전설 내구도는 기존 배율, 신화·심연은 높은 내구도를 가진다. */
export function maxDurability(it) {
  const rarityIndex = Math.max(0, RARITIES.indexOf(it?.rarity));
  const oldMaximum = 100 + rarityIndex * 20;
  return oldMaximum * (rarityIndex >= 4 ? 6 : 4.5);
}
/** 신화 장비는 아이템 레벨이 캐릭터 레벨을 따라 같이 성장 (능력치·재료 이름 다시 계산). 바뀌었으면 true */
export function syncMythic(ch) {
  let changed = false;
  for (const it of [...Object.values(ch.equip ?? {}), ...(ch.inv ?? [])]) {
    if (!it || it.rarity !== "신화") continue;
    if ((it.mythicV ?? 0) < MYTHIC_V) { upgradeMythic(it); changed = true; }
    const lv = Math.max(1, Math.min(ILVL_CAP, ch.level));
    if (it.ilvl === lv) continue;
    it.ilvl = lv;
    it.base = baseStats(it.slot, it.type, it.ilvl, 4, it.variant ?? 1);
    if (it.slot === "weapon") Object.assign(it.base, MYTHIC_WEAPON_BONUS);
    it.name = itemName(it);
    changed = true;
  }
  return changed;
}
/** 예전에 얻은 신화 장비도 상향된 능력치로 다시 계산 (버전이 낮을 때 한 번만: 기본 능력치 재계산 + 추가 옵션 2배) */
export function upgradeMythic(it) {
  if (!it || it.rarity !== "신화" || (it.mythicV ?? 0) >= MYTHIC_V) return it;
  try {
    it.base = baseStats(it.slot, it.type, it.ilvl, 4, it.variant ?? 1);
    if (it.slot === "weapon") Object.assign(it.base, MYTHIC_WEAPON_BONUS);
    if (Array.isArray(it.opts)) for (const o of it.opts) if (Number.isFinite(o.v)) o.v = +(o.v * MYTHIC_OPT_MUL).toFixed(3);
    it.mythicV = MYTHIC_V;
  } catch {}
  return it;
}
/** 내구도 상태가 없던 옛 장비도 꽉 찬 상태로 맞춤. 구버전 장비는 남은 비율을 보존해 새 최대치로 환산. */
export function ensureDur(it) {
  if (!it || !SLOTS.includes(it.slot)) return it;
  const targetMax = maxDurability(it);
  const oldMax = Number.isFinite(it.maxDur) && it.maxDur > 0 ? it.maxDur : targetMax;
  const oldDur = Number.isFinite(it.dur) ? it.dur : oldMax;
  if (it.durV !== DURABILITY_VERSION) {
    const ratio = Math.max(0, Math.min(1, oldDur / oldMax));
    it.maxDur = targetMax;
    it.dur = +(targetMax * ratio).toFixed(2);
    it.durV = DURABILITY_VERSION;
    return it;
  }
  if (!Number.isFinite(it.maxDur) || it.maxDur <= 0) it.maxDur = targetMax;
  if (!Number.isFinite(it.dur)) it.dur = it.maxDur;
  it.dur = Math.max(0, Math.min(it.maxDur, it.dur));
  return it;
}
/** 수선 비용(골드): 닳은 만큼 × 아이템 레벨·등급 */
export function repairCost(it, level = 1) {
  if (!it || it.dur == null) return 0;
  const miss = Math.max(0, (it.maxDur ?? 100) - (it.dur ?? it.maxDur ?? 100));
  return goldCost(Math.ceil(miss * (1 + it.ilvl * 0.12) * (1 + RARITIES.indexOf(it.rarity) * 0.3)), level);
}

/** 모험가 시작 장비 */
export function starterGear() {
  const club = { slot: "weapon", type: "club", rarity: "일반", ilvl: 1, enh: 0, base: { atk: 5 }, opts: [], name: "나무 몽둥이" };
  const shield = { slot: "offhand", type: "shield", rarity: "일반", ilvl: 1, enh: 0, base: { def: 3, hp: 12 }, opts: [], name: "나무 방패" };
  ensureDur(club); ensureDur(shield);
  return { weapon: club, offhand: shield };
}

/** 장착 가능 여부 */
export function canEquip(it, cls) {
  if (it.slot === "weapon") return WEAPON_TYPES[it.type]?.cls.includes(cls);
  if (it.slot === "offhand") return OFFHAND_TYPES[it.type]?.cls.includes(cls);
  return true;
}

// ── 강화: +n → +n+1 성공 (99-n)%, 파괴 항상 1%, 나머지 실패(유지)
export const MAX_ENH = 99;
export function enhanceOdds(n) {
  const success = Math.max(0, 99 - n) / 100;
  const destroy = 0.01;
  return { success, destroy, fail: Math.max(0, 1 - success - destroy) };
}
// 강화 한 단계(한 번 시도) 비용은 레벨 배율을 적용해도 최대 100만 골드
export const ENH_COST_CAP = 1_000_000;
export function enhanceCost(it, level = 1) {
  const ri = RARITIES.indexOf(it.rarity);
  return Math.min(ENH_COST_CAP, goldCost(Math.round((15 + it.ilvl * 4) * (1 + it.enh * 0.18) * (1 + ri * 0.3)), level));
}
/** 강화 단계마다 기본 능력치 +2% */
export function enhMul(enh) {
  return 1 + 0.02 * enh;
}
// ── 인챈트(마법 부여): 장비 하나에 하나. 다시 하면 새로 뽑아 바뀜. 수선은 0.1%, 나머지는 같은 확률
export const ENCHANTS = {
  dmg: { name: "파괴", desc: "주는 피해 +3%", mods: { dmg: 0.03 } },
  move: { name: "질풍", desc: "이동 속도 +15%", mods: { move: 0.15 } },
  crit: { name: "예리함", desc: "치명타 확률 +5%p", mods: { crit: 0.05 } },
  critDmg: { name: "치명", desc: "치명타 피해 +15%p", mods: { critDmg: 0.15 } },
  hp: { name: "생명", desc: "최대 HP +10%", mods: { hpPct: 0.1 } },
  mend: { name: "수선", desc: "내구도가 닳지 않음", mods: {}, rare: true },
};
export const MEND_CHANCE = 0.001;
/** 인챈트 확률표 */
export function enchantOdds() {
  const keys = Object.keys(ENCHANTS).filter((k) => !ENCHANTS[k].rare);
  const each = (1 - MEND_CHANCE) / keys.length;
  return [...keys.map((k) => [k, each]), ["mend", MEND_CHANCE]];
}
export function rollEnchant(r) {
  let acc = 0;
  for (const [k, p] of enchantOdds()) { acc += p; if (r < acc) return k; }
  return "dmg";
}
export function enchantCost(it, level = 1) {
  return goldCost(Math.round((150 + it.ilvl * 20) * (1 + RARITIES.indexOf(it.rarity) * 0.45)), level); // 인하: 예전의 약 40~50%
}
/** 신화·심연 고유 효과 리롤 비용: 아이템 레벨에 따라 1만~5만 골드 */
export function specialRerollCost(it, charLevel = 1) {
  const maxLevel = it?.rarity === "심연" ? 150 : 100; // 레벨 150(신화 100)부터는 기본 비용 5만 골드로 고정
  const level = Math.max(1, Math.min(maxLevel, Math.floor(Number(it?.ilvl) || 1)));
  const base = Math.round((10_000 + ((level - 1) / (maxLevel - 1)) * 40_000) / 1_000) * 1_000;
  return charLevel > 1 ? Math.round(goldCost(base, charLevel) / 100) * 100 : base;
}
// 구버전 클라이언트·코드 호환용 별칭
export const mythicRerollCost = specialRerollCost;
/** 강화 단계마다 부위별로 능력치 하나가 +1%씩 (부서지면 없음) */
export const ENH_PCT = {
  weapon: { k: "dmg", name: "주는 피해" },
  offhand: { k: "critDmg", name: "치명타 피해" },
  helmet: { k: "hpPct", name: "최대 HP" },
  armor: { k: "defPct", name: "방어력" },
  trinket: { k: "atkPct", name: "공격력" },
};
export const ENH_PCT_PER = 0.01;
/** 판매 가격 */
export function sellPrice(it) {
  // 오래된 저장 데이터에는 ilvl/enh가 없을 수 있다. NaN 판매가가 골드를 망가뜨리지 않게 기본값으로 보정.
  const ri = Math.max(0, RARITIES.indexOf(it?.rarity));
  const ilvl = Number.isFinite(it?.ilvl) ? Math.max(1, it.ilvl) : 1;
  const enh = Number.isFinite(it?.enh) ? Math.max(0, it.enh) : 0;
  return Math.max(1, Math.round((4 + ilvl * 2) * Math.pow(2.2, ri) * (1 + enh * 0.1)));
}

const PCT_KEYS = new Set(["crit", "aspd", "move", "dr", "atkPct", "critDmg", "mpRegen", "dmg", "heal", "hpPct", "defPct"]);
/** 장착 장비 전체 합산 (서버 판정·클라이언트 표시 공용) */
export function gearTotals(equip) {
  const t = { atk: 0, atkPct: 0, def: 0, hp: 0, mp: 0, crit: 0, critDmg: 0, aspd: 0, move: 0, dmg: 0, dr: 0, hpRegen: 0, mpRegen: 0, heal: 0, hpPct: 0, defPct: 0, mythic: [], abyssEffects: [], uniqueEffects: [], vmods: {} };
  for (const it of Object.values(equip ?? {})) {
    if (!it) continue;
    // 부서진 장비(내구도 0)는 기본 능력치 30%만, 강화 보너스 없음
    const broken = isBroken(it);
    const m = broken ? BROKEN_MUL : enhMul(it.enh);
    for (const [k, v] of Object.entries(it.base)) t[k] += PCT_KEYS.has(k) ? v * (broken ? BROKEN_MUL : 1) : v * m; // 비율 능력치는 강화로 안 커짐
    const ep = ENH_PCT[it.slot];
    if (ep && it.enh && !broken) t[ep.k] += it.enh * ENH_PCT_PER;
    const en = it.ench && ENCHANTS[it.ench];
    if (en && !broken) for (const [k, v] of Object.entries(en.mods)) t[k] += v;
    for (const o of it.opts) {
      if (VMODS[o.k]) {
        if (broken) continue;
        t.vmods[o.k] = (t.vmods[o.k] ?? 0) + o.v;
        if (o.k === "vm_glassblade") { t.critDmg += o.v; t.defPct -= o.v * 0.4; }
      } else if (o.k in t) t[o.k] += o.v;
    }
    if (it.mythic) t.mythic.push(it.mythic);
    if (Array.isArray(it.abyssEffects)) for (const k of it.abyssEffects) if (ABYSS_EFFECTS[k]) t.abyssEffects.push(k);
    if (it.unique) { const k = uniqueEffectOf(it.unique); if (k && !t.uniqueEffects.includes(k)) t.uniqueEffects.push(k); }
  }
  t.atk = Math.round(t.atk); t.def = Math.round(t.def); t.hp = Math.round(t.hp); t.mp = Math.round(t.mp);
  return t;
}

// ───────────────────────── 베르단 섬 (2차 업데이트) ─────────────────────────
/** 베르단 제작 재료 5단계 (20층 단위) + 지역 각인(10층 보스) + 섬 심장핵(100층) */
export const VMATS = [
  { id: "m_erosion", name: "침식 흑철", floors: [1, 20], color: "#8a7a8e" },
  { id: "m_adamant", name: "봉인 아다만", floors: [21, 40], color: "#6ab0d8" },
  { id: "m_glass", name: "유리수림 합금", floors: [41, 60], color: "#8ae0b0" },
  { id: "m_storm", name: "폭풍시계강", floors: [61, 80], color: "#e8d070" },
  { id: "m_chaos", name: "혼돈 심장석", floors: [81, 100], color: "#ff6a8a" },
];
export const SIGIL_NAMES = ["침식된 변경", "망각의 설원", "봉인된 천문대", "가라앉은 항구", "유리 사막", "잠든 원시림", "폭풍의 첨탑", "뒤틀린 시계", "별빛 없는 심연", "섬의 심장부"];
/** 층 → 재료 단계(0~4) */
export const vmatTier = (floor) => Math.max(0, Math.min(4, Math.floor((Math.max(1, floor) - 1) / 20)));
/** 제작 단계별: 재료 소모량, 아이템 레벨 상한, 골드 */
export const CRAFT_TIERS = [
  { mat: 30, ilvl: 170, gold: 60_000 },
  { mat: 30, ilvl: 190, gold: 110_000 },
  { mat: 30, ilvl: 210, gold: 180_000 },
  { mat: 30, ilvl: 230, gold: 270_000 },
  { mat: 30, ilvl: 250, gold: 400_000 },
];
export const CRAFT_SLOTS = ["weapon", "offhand", "helmet", "armor", "trinket"];

/** 베르단 던전 드롭: 등급 확률표가 다르고, 희귀 이상은 35% 확률로 옵션 한 칸이 베르단 수식어 */
export function rollVerdanItem(R, { ilvl, cls = "adventurer", tier = "normal", zone = null }) {
  const ri = pickW(R, VERDAN_RARITY_WEIGHTS[tier] ?? VERDAN_RARITY_WEIGHTS.normal);
  const it = rollItem(R, { ilvl: Math.max(1, Math.min(ILVL_CAP, ilvl)), cls, tier, rarity: RARITIES[ri] });
  if (ri >= 1 && it.opts.length && R() < 0.35) {
    const key = zone && VMOD_BY_ZONE[zone] && R() < 0.6 ? VMOD_BY_ZONE[zone] : VMOD_KEYS[Math.floor(R() * VMOD_KEYS.length)];
    it.opts[Math.floor(R() * it.opts.length)] = { k: key, v: VMODS[key].roll(R) };
  }
  return it;
}

/**
 * 베르단 공방 제작: 원하는 부위 + 원하는 지역 각인의 수식어를 확정으로 단다.
 * tier: 재료 단계(0~4). heart: 섬 심장핵을 쓰면 신화 등급(옵션 4 + 고유 효과).
 */
export function craftVerdanItem(R, { slot, vmod, tier, cls = "adventurer", level = 150, heart = false }) {
  const T = CRAFT_TIERS[tier];
  if (!T || !CRAFT_SLOTS.includes(slot) || !VMODS[vmod]) return null;
  const ilvl = Math.max(151, Math.min(T.ilvl, level, ILVL_CAP));
  const rarity = heart ? "신화" : "전설";
  let it = null;
  for (let k = 0; k < 80 && (!it || it.slot !== slot); k++) it = rollItem(R, { ilvl, cls, rarity });
  if (!it || it.slot !== slot) return null;
  // 무기·보조장비는 직업 주무기로 (제작은 원하는 것을 얻는 통로)
  const gear = CLASS_GEAR[cls] ?? CLASS_GEAR.adventurer;
  if (slot === "weapon" && !gear.w.includes(it.type)) { it.type = gear.w[0]; it.base = baseStats("weapon", it.type, ilvl, RARITIES.indexOf(rarity)); if (rarity === "신화") Object.assign(it.base, MYTHIC_WEAPON_BONUS); }
  if (slot === "offhand" && !gear.o.includes(it.type)) { it.type = gear.o[0]; it.base = baseStats("offhand", it.type, ilvl, RARITIES.indexOf(rarity)); }
  it.opts[0] = { k: vmod, v: +Math.max(VMODS[vmod].roll(R), VMODS[vmod].roll(() => 0.5)).toFixed(4) };
  it.crafted = true;
  it.name = itemName(it);
  return it;
}

// ── 레벨 250 직업 전용 아이템 (2차 업데이트 1장): 현재 직업에 맞는 고유 심연 무기 1개
const CLASS_RELIC_NAME = {
  adventurer: "개척왕의 이정표", sword: "황혼을 가르는 검", fist: "금강의 권갑", archer: "하늘문 장궁", rogue: "그림자 군주의 송곳니",
  mage: "삼원의 성좌 지팡이", priest: "최후 복음의 메이스", smith: "화산심장 워해머",
};
export function makeClassRelic(cls, level = 250) {
  const gear = CLASS_GEAR[cls] ?? CLASS_GEAR.adventurer;
  const type = cls === "adventurer" ? "sword" : gear.w[0];
  const it = makeItem({ slot: "weapon", type, rarity: "심연", ilvl: Math.min(ILVL_CAP, level), abyssEffects: ["rift_surge", "eclipse_focus"] });
  if (!it) return null;
  it.relic = "class250";
  it.relicName = CLASS_RELIC_NAME[cls] ?? "정점의 증표";
  it.relicColor = "#ffe9a0";
  it.classRelic = cls;
  Object.assign(it.base, { dmg: (it.base.dmg ?? 0) + 0.3, crit: (it.base.crit ?? 0) + 0.05, critDmg: (it.base.critDmg ?? 0) + 0.2 });
  it.name = it.relicName;
  return it;
}
