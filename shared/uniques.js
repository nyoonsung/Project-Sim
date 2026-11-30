// 보스 유니크 장비: 보스마다 하나, 그 보스를 잡았을 때만 0.3% 확률로 떨어진다.
import { DUNGEONS } from "./zones.js";
//  · 등급 "유니크": 기본 능력치 ×4.4, 추가 옵션 4개 + 보스 특징을 딴 고유 능력치(서명 능력치)
//  · 강함은 '얻은 깊이'로 정해진다: 던전을 이어 붙인 누적 층(제1 던전 1~100 → 제2 101~130 → 베르단 131~230 → 왕릉 231~260 → 성좌 261~325)
//  · 장착하면 2D·3D 캐릭터 외형에 보스 느낌이 입혀진다(무기 색·발광, 투구 장식, 갑옷 색·망토, 장신구 오라)

/** 던전별 누적 층 시작점 (뒤 던전일수록 더 깊다) */
export const UNIQUE_DEPTH_OFFSET = { 1: 0, 2: 100, 3: 130, 4: 230, 5: 260 };
export const UNIQUE_DEPTH_MAX = 325;
export const UNIQUE_DROP_RATE = 0.003;
export const UNIQUE_DUNGEON_NAME = { 1: "제1 던전", 2: "제2 던전", 3: "베르단 제1 던전", 4: "베르단 제2 던전", 5: "성좌의 시련" };

/** 누적 깊이(1~325) */
export const uniqueDepth = (dungeon, floor) => Math.max(1, Math.min(UNIQUE_DEPTH_MAX, (UNIQUE_DEPTH_OFFSET[dungeon] ?? 0) + Math.max(1, Math.floor(floor || 1))));

/**
 * 보스 ID별 실제 출현 위치. 던전 맵의 구역 구성과 floorKind 규칙을 따라 계산한다.
 * 제1~4 던전: 구역 중간 보스는 구역 5층, 주요 보스는 구역 10층.
 * 성좌의 시련: 각 별자리의 5층에 수호성이 등장한다.
 */
export const UNIQUE_BOSS_LOCATIONS = (() => {
  const locations = {};
  for (const dungeon of Object.values(DUNGEONS)) {
    const span = dungeon.span ?? 10;
    dungeon.zones.forEach((zone, index) => {
      const firstFloor = index * span + 1;
      if (dungeon.id === 5) {
        const bossId = zone.boss ?? zone.mid;
        if (bossId) locations[bossId] = { dungeon: dungeon.id, floor: firstFloor + span - 1 };
        return;
      }
      if (zone.mid) locations[zone.mid] = { dungeon: dungeon.id, floor: firstFloor + 4 };
      if (zone.boss) locations[zone.boss] = { dungeon: dungeon.id, floor: firstFloor + span - 1 };
    });
  }
  return Object.freeze(Object.fromEntries(Object.entries(locations).map(([bossId, loc]) => [
    bossId,
    Object.freeze({
      ...loc,
      depth: uniqueDepth(loc.dungeon, loc.floor),
      dungeonName: UNIQUE_DUNGEON_NAME[loc.dungeon] ?? "던전",
    }),
  ])));
})();
/** 깊이 → 아이템 레벨(1~250): 제1 던전은 층 = 레벨, 그 뒤 던전들은 101~250에 이어서 배치 */
export const uniqueIlvl = (depth, cap = 250) => {
  const d = Math.max(1, Math.min(UNIQUE_DEPTH_MAX, depth));
  const l = d <= 100 ? d : 100 + ((d - 100) / (UNIQUE_DEPTH_MAX - 100)) * 150;
  return Math.max(1, Math.min(cap, Math.round(l)));
};
/** 깊이 → 서명 능력치 배율 (0.35 ~ 1.0) */
export const uniquePower = (depth) => 0.35 + 0.65 * Math.max(0, Math.min(1, depth / UNIQUE_DEPTH_MAX));

// 능력치 성향: 보스 특징 → 어떤 능력치를 더 주는지 (p: 깊이 배율, l: 아이템 레벨)
const FLAVOR = {
  might: { desc: "파괴력", fn: (p, l) => ({ dmg: 0.12 * p, atkPct: 0.08 * p }) },
  guard: { desc: "수호", fn: (p, l) => ({ dr: 0.08 * p, hp: Math.round(l * 4), def: Math.round(l * 0.6) }) },
  swift: { desc: "질풍", fn: (p, l) => ({ move: 0.08 * p, aspd: 0.08 * p }) },
  precise: { desc: "예리함", fn: (p, l) => ({ crit: 0.06 * p, critDmg: 0.18 * p }) },
  life: { desc: "생명력", fn: (p, l) => ({ hp: Math.round(l * 5), hpRegen: +(l * 0.3).toFixed(1), heal: 0.1 * p }) },
  arcane: { desc: "비전", fn: (p, l) => ({ mp: Math.round(l * 2), mpRegen: 0.2 * p, dmg: 0.08 * p }) },
};

// 테마: [주색, 밝은색, 어두운색, 머리 장식, 등 장식, 오라, 성향]
//  머리 장식: crown·horns·halo·thorns·plume / 등 장식: cape·wings·gear / 오라: aura·shadow·wind·embers·sparks·runes
const TH = {
  slime: ["#6dff7a", "#d8ffd0", "#1c5a24", "crown", "cape", "aura", "life"],
  bone: ["#e8dcc0", "#ffffff", "#5a5040", "horns", "cape", "shadow", "guard"],
  goblin: ["#9adf4a", "#e8ff9a", "#3a5a14", "horns", "cape", "embers", "might"],
  ogre: ["#c89a5a", "#ffe0a8", "#5a3a1a", "crown", "cape", "aura", "guard"],
  rot: ["#a6c43a", "#eaff7a", "#3a4a10", "thorns", "cape", "shadow", "life"],
  fire: ["#ff6a2a", "#ffd36a", "#6a1a08", "horns", "cape", "embers", "might"],
  frost: ["#7ad8ff", "#ffffff", "#1a4a7a", "crown", "cape", "wind", "guard"],
  storm: ["#ffe060", "#ffffff", "#3a4a8a", "plume", "wings", "sparks", "swift"],
  holy: ["#ffe8a0", "#ffffff", "#8a6a2a", "halo", "wings", "aura", "life"],
  clock: ["#d8b060", "#fff0c0", "#4a3a1a", "plume", "gear", "runes", "swift"],
  void: ["#a060ff", "#e0c8ff", "#1a0838", "horns", "cape", "shadow", "precise"],
  chaos: ["#ff3a6a", "#ffb0c8", "#3a0814", "thorns", "cape", "shadow", "might"],
  crimson: ["#e8203a", "#ffd0a0", "#4a0410", "crown", "cape", "aura", "might"],
  rift: ["#ff647d", "#ffd0dc", "#3a0a1a", "horns", "wings", "sparks", "precise"],
  null: ["#65d9e5", "#e8ffff", "#0a3a44", "halo", "cape", "runes", "arcane"],
  eclipse: ["#c18aff", "#ffe080", "#14082a", "crown", "cape", "shadow", "precise"],
  rust: ["#c8763a", "#ffc890", "#3a1a08", "horns", "cape", "embers", "guard"],
  star: ["#9ab8ff", "#ffffff", "#141a4a", "halo", "cape", "runes", "arcane"],
  tide: ["#3ac8d0", "#d0ffff", "#0a2a4a", "crown", "cape", "wind", "life"],
  glass: ["#9affe0", "#ffffff", "#2a6a5a", "crown", "wings", "sparks", "precise"],
  root: ["#7ac84a", "#e0ffa8", "#2a3a10", "thorns", "cape", "aura", "life"],
  night: ["#4a4aa8", "#c0c0ff", "#04041a", "horns", "wings", "shadow", "precise"],
  heart: ["#ff6a8a", "#ffe0e8", "#4a0a1a", "halo", "wings", "aura", "arcane"],
  tomb: ["#e0c070", "#fff0c0", "#3a2a10", "crown", "cape", "shadow", "guard"],
  memory: ["#b0a0ff", "#ffffff", "#1a1440", "halo", "cape", "runes", "arcane"],
  mirror: ["#c0d0e0", "#ffffff", "#2a3040", "plume", "cape", "wind", "swift"],
  zodiac: ["#ffd860", "#ffffff", "#1a1440", "halo", "wings", "runes", "arcane"],
};

// 보스별 유니크: [보스 id, 아이템 이름, 부위, 테마, (선택) 주색 바꾸기, (선택) 성향 바꾸기]
//  무기·보조장비는 직업에 맞는 종류로 떨어지므로 이름은 종류와 상관없게 지었다.
const LIST = [
  // ── 제1 던전
  ["giant_slime", "점액왕의 심핵", "trinket", "slime"],
  ["skeleton_lord", "그라임의 망령 맹세", "weapon", "bone"],
  ["goblin_chief", "전쟁족장의 해골 투구", "helmet", "goblin"],
  ["ogre_king", "크루그의 대족장 가죽갑주", "armor", "ogre"],
  ["rot_matron", "부패 어미의 독주머니", "trinket", "rot"],
  ["rot_queen", "모르실라의 썩은 꽃관", "helmet", "rot", "#c86aff"],
  ["magma_golem", "마그마 골렘의 용암 심장", "offhand", "fire", "#ff8a2a", "guard"],
  ["furnace_giant", "이그니르의 용광로 심지", "weapon", "fire"],
  ["frost_witch", "일스베의 서리 눈물", "trinket", "frost", null, "arcane"],
  ["frost_lord", "발드림의 영구동토 판금", "armor", "frost"],
  ["storm_harpy", "폭풍 여왕의 깃관", "helmet", "storm"],
  ["thunder_apostle", "카이론의 뇌정", "weapon", "storm", null, "might"],
  ["fallen_inquisitor", "이단심문관의 단죄", "offhand", "holy", "#ffb347", "might"],
  ["fallen_archangel", "세라핀의 타락한 날개옷", "armor", "holy", "#f0e0ff"],
  ["clock_warden", "감시자의 멈춘 시계", "trinket", "clock"],
  ["machine_colossus", "오르도의 거신 장갑", "offhand", "clock", "#a8b0c0", "guard"],
  ["abyss_maw", "아귀의 굶주린 이빨", "trinket", "void", null, "life"],
  ["abyss_eye", "아자토르의 응시", "helmet", "void"],
  ["chaos_knight", "모르드의 혼돈 파편", "weapon", "chaos"],
  ["dungeon_king", "바엘제논의 던전 왕관", "helmet", "crimson"],
  // ── 제2 던전 (심연의 균열)
  ["rift_harbinger", "베르칸의 균열 전조", "weapon", "rift"],
  ["scarlet_regent", "아르카디아의 진홍 예복", "armor", "crimson"],
  ["null_archivist", "무효의 기록", "offhand", "null"],
  ["paradox_engine", "크로노스의 역행 톱니", "trinket", "clock", "#65d9e5"],
  ["eclipse_warden", "일식 감시자의 흑관", "helmet", "eclipse"],
  ["void_emperor", "에레보스의 별삼킨 망토", "armor", "void"],
  ["abyss_watcher", "심연 감시자의 시선", "weapon", "void", "#70f4e8"],
  // ── 베르단 제1 던전
  ["vb_rust_hunter", "카르그의 녹슨 사냥표식", "offhand", "rust", null, "precise"],
  ["vb_erosion_lord", "바르골의 침식 갑주", "armor", "rust"],
  ["vb_snow_widow", "일리아의 눈꽃 면사포", "helmet", "frost", "#d0e8ff", "arcane"],
  ["vb_oblivion_queen", "스카디르의 망각 서리", "weapon", "frost", null, "precise"],
  ["vb_orrery_keeper", "혼천의 축", "trinket", "star"],
  ["vb_sealed_astrologer", "우라노스의 봉인 성관", "helmet", "star"],
  ["vb_tide_caller", "네레아의 조수 소라", "trinket", "tide"],
  ["vb_drowned_king", "레비아드의 침몰한 왕권", "weapon", "tide", null, "might"],
  ["vb_mirage_twin", "셀레네의 신기루", "offhand", "glass", "#ffd0f0", "swift"],
  ["vb_glass_sovereign", "크리스탈리온의 유리 흉갑", "armor", "glass", null, "guard"],
  ["vb_root_witch", "이그드라의 뿌리 부적", "trinket", "root"],
  ["vb_slumber_titan", "엘드윈의 고목 껍질 갑옷", "armor", "root", null, "guard"],
  ["vb_storm_herald", "볼타르의 낙뢰 전령", "offhand", "storm"],
  ["vb_spire_tyrant", "아스트라페의 첨탑 번개", "weapon", "storm", null, "might"],
  ["vb_clock_mender", "호로의 수선공 고글", "helmet", "clock"],
  ["vb_twisted_chronarch", "크로나스의 뒤틀린 초침", "weapon", "clock", "#c0a0ff", "precise"],
  ["vb_starless_shepherd", "별을 거두는 목자의 등불", "offhand", "night", "#ffe8a0", "arcane"],
  ["vb_night_devourer", "닉스헤임의 밤 장막", "armor", "night"],
  ["vb_heart_warden", "아이온의 파수 투구", "helmet", "heart", null, "guard"],
  ["vb_island_heart", "오리진의 섬 심장", "trinket", "heart"],
  // ── 베르단 제2 던전 (기억왕의 지하왕릉)
  ["tb_sarco_warden", "아멘호르의 석관 봉인", "offhand", "tomb"],
  ["tb_tomb_keeper", "세트하르의 왕릉 수의", "armor", "tomb"],
  ["tb_memory_copier", "메네시아의 기억 사본", "trinket", "memory"],
  ["tb_oblivion_judge", "레테의 망각 판결", "weapon", "memory", null, "precise"],
  ["tb_inverse_captain", "오시르의 역상 투구", "helmet", "mirror"],
  ["tb_memory_king", "므네모스의 기억 왕권", "weapon", "memory", "#e0c070", "might"],
  // ── 성좌의 시련 (13성좌)
  ["ab_aries", "하말의 황금 양뿔관", "helmet", "zodiac", "#ffc840", "might"],
  ["ab_taurus", "알데바란의 황소 갑주", "armor", "zodiac", "#ff7a4a", "guard"],
  ["ab_gemini", "카스토르의 쌍성 목걸이", "trinket", "zodiac", "#a0d0ff", "swift"],
  ["ab_cancer", "아쿠벤스의 게딱지", "offhand", "zodiac", "#ff9a8a", "guard"],
  ["ab_leo", "레굴루스의 사자 갈기관", "helmet", "zodiac", "#ffb030", "might"],
  ["ab_virgo", "스피카의 이삭 별", "trinket", "zodiac", "#c0ffd0", "life"],
  ["ab_libra", "주벤엘게누비의 천칭", "offhand", "zodiac", "#e0e0ff", "arcane"],
  ["ab_scorpio", "안타레스의 붉은 독침", "weapon", "zodiac", "#ff3a3a", "precise"],
  ["ab_sagittarius", "카우스 아우스트랄리스의 별 사냥", "weapon", "zodiac", "#8ab8ff", "swift"],
  ["ab_capricorn", "데네브 알게디의 해류 망토", "armor", "zodiac", "#40c8b0", "life"],
  ["ab_aquarius", "사달멜리크의 생명수 병", "trinket", "zodiac", "#60d0ff", "life"],
  ["ab_pisces", "알리샤의 쌍어", "offhand", "zodiac", "#ff90d0", "swift"],
  ["ab_ophiuchus", "오피우코스의 별삼킨 뱀", "weapon", "zodiac", "#b070ff", "might"],
];

const ART = {
  giant_slime:"slime-heart", skeleton_lord:"wraith-blade", goblin_chief:"war-chief-helm", ogre_king:"hide-cuirass",
  rot_matron:"venom-sac", rot_queen:"rot-blossom", magma_golem:"magma-core", furnace_giant:"forge-pike",
  frost_witch:"frost-tear", frost_lord:"glacier-plate", storm_harpy:"storm-plume", thunder_apostle:"thunder-lance",
  fallen_inquisitor:"judgement-seal", fallen_archangel:"fallen-wings", clock_warden:"hourglass", machine_colossus:"gear-gauntlet",
  abyss_maw:"abyss-fang", abyss_eye:"watching-eye", chaos_knight:"chaos-shard", dungeon_king:"dungeon-crown",
  rift_harbinger:"rift-edge", scarlet_regent:"scarlet-robe", null_archivist:"null-codex", paradox_engine:"paradox-wheel",
  eclipse_warden:"eclipse-crown", void_emperor:"void-mantle", abyss_watcher:"abyss-eye",
  vb_rust_hunter:"rust-sigil", vb_erosion_lord:"erosion-plate", vb_snow_widow:"snow-veil",
  vb_oblivion_queen:"oblivion-frost", vb_orrery_keeper:"orrery-orbit", vb_sealed_astrologer:"sealed-star",
  vb_tide_caller:"tide-conch", vb_drowned_king:"drowned-crown", vb_mirage_twin:"mirage-prism",
  vb_glass_sovereign:"glass-cuirass", vb_root_witch:"root-talisman", vb_slumber_titan:"ancient-bark",
  vb_storm_herald:"storm-sigil", vb_spire_tyrant:"spire-bolt", vb_clock_mender:"clock-goggles",
  vb_twisted_chronarch:"twisted-hand", vb_starless_shepherd:"starless-lantern", vb_night_devourer:"night-veil",
  vb_heart_warden:"heart-helm", vb_island_heart:"island-heart",
  tb_sarco_warden:"sarcophagus-seal", tb_tomb_keeper:"pharaoh-shroud", tb_memory_copier:"memory-folio",
  tb_oblivion_judge:"oblivion-gavel", tb_inverse_captain:"inverse-mask", tb_memory_king:"memory-sword",
  ab_aries:"ram-horn", ab_taurus:"bull-cuirass", ab_gemini:"twin-stars", ab_cancer:"crab-shell",
  ab_leo:"lion-crown", ab_virgo:"wheat-star", ab_libra:"balance-scales", ab_scorpio:"scorpion-sting",
  ab_sagittarius:"hunter-star", ab_capricorn:"sea-goat", ab_aquarius:"life-vial", ab_pisces:"twin-fish",
  ab_ophiuchus:"serpent-star",
};

// 성좌 유니크 13종은 색뿐 아니라 머리 장식·등 장식·오라 실루엣도 서로 다르게 구성한다.
const ZODIAC_VISUALS = {
  ab_aries:      { head: "horns",  back: "cape",  aura: "embers" },
  ab_taurus:     { head: "horns",  back: "gear",  aura: "aura" },
  ab_gemini:     { head: "halo",   back: "wings", aura: "runes" },
  ab_cancer:     { head: "thorns", back: "cape",  aura: "aura" },
  ab_leo:        { head: "crown",  back: "wings", aura: "embers" },
  ab_virgo:      { head: "halo",   back: "cape",  aura: "aura" },
  ab_libra:      { head: "halo",   back: "gear",  aura: "runes" },
  ab_scorpio:    { head: "horns",  back: "wings", aura: "shadow" },
  ab_sagittarius:{ head: "plume",  back: "wings", aura: "wind" },
  ab_capricorn:  { head: "horns",  back: "cape",  aura: "wind" },
  ab_aquarius:   { head: "halo",   back: "cape",  aura: "runes" },
  ab_pisces:     { head: "plume",  back: "wings", aura: "aura" },
  ab_ophiuchus:  { head: "horns",  back: "wings", aura: "runes" },
};

/** 유니크 정의: 보스의 이름·색·상징 문양을 아이콘과 장착 외형이 함께 사용한다. */
export const UNIQUES = Object.fromEntries(LIST.map(([id, name, slot, th, col, flavor]) => {
  const t = TH[th], v = ZODIAC_VISUALS[id] ?? {};
  return [id, { id, name, slot, theme: th, col: col ?? t[0], hi: t[1], dark: t[2], head: v.head ?? t[3], back: v.back ?? t[4], aura: v.aura ?? t[5], flavor: flavor ?? t[6], art: ART[id] ?? (th + "-" + slot) }];
}));

/** 서명 능력치: 깊이에 따라 커진다 */
export function uniqueSignature(def, depth, ilvl) {
  const f = FLAVOR[def?.flavor] ?? FLAVOR.might;
  const out = {};
  for (const [k, v] of Object.entries(f.fn(uniquePower(depth), ilvl))) out[k] = typeof v === "number" && !Number.isInteger(v) ? +v.toFixed(3) : v;
  return out;
}
export const flavorName = (def) => FLAVOR[def?.flavor]?.desc ?? "";

/**
 * 유니크 전용 특수 능력: 보스 성향마다 하나. 같은 계열의 심연 효과보다 강하다.
 * (아이템에 저장하지 않고 보스 정의에서 바로 정해진다 → 이미 얻은 유니크도 그대로 적용)
 */
export const UNIQUE_EFFECTS = {
  u_wrath: { flavor: "might", name: "보스의 분노", desc: "직접 공격 적중 시 15% 확률로 공격력 240% 추가 피해 (재사용 1초)" },
  u_bulwark: { flavor: "guard", name: "불굴의 성채", desc: "받는 피해 -8%. HP 50% 이하로 떨어지면 최대 HP 30% 보호막 (재사용 15초)" },
  u_gale: { flavor: "swift", name: "폭풍 질주", desc: "적 처치 시 5초간 이동 속도 +30%, 공격 속도 +20%, 주는 피해 +10%" },
  u_ruin: { flavor: "precise", name: "파멸의 눈", desc: "치명타 피해 +30%p. 치명타 시 5초간 대상이 받는 피해 증가 표식 (재사용 2초)" },
  u_pulse: { flavor: "life", name: "생명의 맥동", desc: "직접 공격 피해의 10%만큼 HP 회복 (초당 최대 HP 12% 제한), 적 처치 시 HP 6% 회복" },
  u_overflow: { flavor: "arcane", name: "비전 범람", desc: "적 처치 시 HP·MP 12% 회복. 직접 공격 적중 시 MP 1% 회복 (초당 최대 MP 5% 제한)" },
};
const EFFECT_BY_FLAVOR = Object.fromEntries(Object.entries(UNIQUE_EFFECTS).map(([k, v]) => [v.flavor, k]));
/** 이 유니크(보스 id)의 특수 능력 키 */
export const uniqueEffectOf = (id) => EFFECT_BY_FLAVOR[UNIQUES[id]?.flavor] ?? null;

/**
 * 장착한 유니크들이 캐릭터 외형에 주는 것 (2D·3D 공용, 클라이언트에서 사용)
 * ids: 장착한 유니크 보스 id 목록 → { tint?, acc: [[종류, 색]], weapon?: {col, hi, dark}, shield?: {col, hi, dark} }
 */
export function uniqueSkin(ids) {
  const out = { acc: [], gear: [] };
  for (const id of ids ?? []) {
    const d = UNIQUES[id];
    if (!d) continue;
    const piece = {
      id: d.id, name: d.name, slot: d.slot, art: d.art, theme: d.theme,
      col: d.col, hi: d.hi, dark: d.dark, head: d.head, back: d.back, aura: d.aura,
    };
    out.gear.push(piece);
    if (d.slot === "weapon") out.weapon = { id: d.id, art: d.art, theme: d.theme, col: d.col, hi: d.hi, dark: d.dark };
    else if (d.slot === "offhand") {
      out.shield = { id: d.id, art: d.art, theme: d.theme, col: d.col, hi: d.hi, dark: d.dark };
    } else if (d.slot === "armor") {
      out.tint = { m: mix(d.col, "#ffffff", 0.28), s: d.dark };
    }
  }
  return out;
}
function mix(a, b, k) {
  const p = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const x = p(a), y = p(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, "0")).join("");
}
