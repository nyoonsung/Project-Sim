// 직업·몬스터·보스 → 0x72 스프라이트 + 색. 무기는 손에 들고 조준 방향으로 휘두른다.
import { dtReady, has, frame, animName, drawFoot } from "./dt2.js";
import { uniqueSkin } from "/shared/uniques.js";

// 장착한 유니크 조합 → 외형 (조합별로 한 번만 계산)
const skinCache = new Map();
function skinOf(ids) {
  const key = ids.join(",");
  let v = skinCache.get(key);
  if (!v) { v = uniqueSkin(ids); v.key = key; skinCache.set(key, v); }
  return v;
}
/** 장신구 합치기: 같은 종류는 유니크 쪽이 이긴다. 유니크 장신구는 [종류, 색, 1]로 표시 */
function mergeAcc(base, extra) {
  if (!extra?.length) return base;
  const m = new Map((base ?? []).map((a) => [a[0], a]));
  for (const [k, c] of extra) m.set(k, [k, c, 1]);
  return [...m.values()];
}
// 머리 장식(왕관·뿔 등)은 발에서 56px 위를 머리 꼭대기로 보고 그려져 있다(실제 몸은 그보다 낮음)
// → 유니크 머리 장식은 몸마다 실제 머리 꼭대기(그림에서 잰 높이)에 얹는다
const HEAD_ACC = new Set(["crown", "halo", "thorns", "horns", "plume", "eyes", "glint"]);
const headTop = new Map();
function headDy(body, scale) {
  const k = body + "|" + scale;
  if (headTop.has(k)) return headTop.get(k);
  const top = (b) => {
    const c = frame(b + "_idle_anim_f0");
    if (!c) return null;
    try {
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) return (c.height - y) * scale;
    } catch {}
    return null;
  };
  const me = top(body);
  if (me == null) return 0;
  const v = 56 - me - 2;   // 장식 기준선(발 위 56px)을 실제 머리 꼭대기 2px 위로
  headTop.set(k, v);
  return v;
}

const TINT = {
  bone: { m: "#f4ead0" }, fire: { m: "#ffb080", s: "#300800" }, ice: { m: "#b4dcff", s: "#081830" }, storm: { m: "#c4c4ff", s: "#101040" },
  dark: { m: "#8a80aa", s: "#02000a" }, crimson: { m: "#ff9898", s: "#220000" }, steel: { m: "#d0d8e0", sat: 0.15 }, shadow: { m: "#9474c4", s: "#0a0012" },
  void: { m: "#b488ff", s: "#120024" }, royal: { m: "#ffe2a4", s: "#120800" }, chaos: { m: "#ff8484", s: "#140000" }, green: { m: "#b4e494" },
  rot: { m: "#c4dc94", s: "#081000" }, holy: { m: "#fff8e4", s: "#302c20" }, gold: { m: "#ffe8a4", s: "#181000" }, swamp: { m: "#a8d8a0", s: "#001008" },
  blue: { m: "#a8c4ff", s: "#000818" }, night: { m: "#9c8cb4", s: "#00000a" }, cream: { m: "#fff4d8", s: "#202018" }, bronze: { m: "#f4cc94", s: "#100800" },
};

// 직업 → 몸
const HERO = {
  adventurer: { body: "knight_m" }, sword: { body: "knight_m", tint: TINT.blue }, fist: { body: "lizard_m" }, archer: { body: "elf_m" },
  rogue: { body: "elf_f", tint: TINT.night }, mage: { body: "wizzard_m" }, priest: { body: "wizzard_f", tint: TINT.cream }, smith: { body: "knight_f", tint: TINT.bronze },
};
// 2차 전직 외형: 1차 전직 몸(실루엣)은 그대로 두고, 색(전직 고유색)과 장신구·오라로 차별화
//  acc: [종류, 색] — 뒤(망토·날개·톱니·그림자)는 몸 뒤에, 앞(왕관·후광·뿔·구슬·불씨 …)은 몸 앞에 그림
const HERO2 = {
  darkknight: { tint: { m: "#c88aa0", s: "#1a0008" }, acc: [["cape", "#5a0a1a"], ["horns", "#3a0a14"], ["aura", "#c0304a"]] },
  swordmaster: { tint: { m: "#cfe4ff", s: "#06101e" }, acc: [["cape", "#2a4a8a"], ["plume", "#7ab8ff"], ["aura", "#7ab8ff"]] },
  vajra: { tint: { m: "#ffe8a4", s: "#181000" }, acc: [["halo", "#ffd860"], ["beads", "#c89040"], ["aura", "#e8c060"]] },
  striker: { tint: { m: "#ffe8a0", s: "#201400" }, acc: [["scarf", "#ff5a3a"], ["sparks", "#ffe070"]] },
  archmage: { tint: { m: "#b8e8ff", s: "#001428" }, acc: [["orbs", null], ["aura", "#7fd8ff"]] },
  warlock: { tint: { m: "#b488ff", s: "#120024" }, acc: [["horns", "#5a2a8a"], ["shadow", "#a060e0"]] },
  arcanearcher: { tint: { m: "#d0c0ff", s: "#100828" }, acc: [["scarf", "#6a4ac8"], ["runes", "#b090ff"]] },
  windwalker: { tint: { m: "#c8ffd8", s: "#002010" }, acc: [["scarf", "#2aa870"], ["wind", "#c8ffe0"]] },
  sentinel: { tint: { m: "#c8d0c0", s: "#0a0c08" }, acc: [["cape", "#4a5a3a"], ["glint", "#ff4040"]] },
  nightblade: { tint: { m: "#a898d8", s: "#04001a" }, acc: [["scarf", "#3a2a6a"], ["eyes", "#c0a0ff"]] },
  assassin: { tint: { m: "#8a8098", s: "#000000" }, acc: [["cape", "#101018"], ["shadow", "#303040"], ["eyes", "#ff3040"]] },
  trickster: { tint: { m: "#c0f0a0", s: "#081000" }, acc: [["cards", "#f0f0e0"], ["shadow", "#80ff60"]] },
  inquisitor: { tint: { m: "#fff8e4", s: "#302c20" }, acc: [["wings", "#fff4d0"], ["halo", "#ffe8a0"]] },
  heretic: { tint: { m: "#e8a0c8", s: "#200010" }, acc: [["thorns", "#a02060"], ["shadow", "#d060a0"]] },
  volcano: { tint: { m: "#ffb080", s: "#300800" }, acc: [["cape", "#7a1a08"], ["embers", "#ff7030"]] },
  mechanic: { tint: { m: "#d0d8e0", sat: 0.15 }, acc: [["gear", "#9aa8b8"], ["sparks", "#7ae0ff"]] },
  king: { tint: { m: "#ffe2a4", s: "#120800" }, acc: [["cape", "#8a1a24"], ["crown", "#ffd860"], ["aura", "#ffd35a"]] },
};
const BACK_ACC = new Set(["cape", "wings", "gear", "shadow", "aura", "wind"]);

// 무기 종류 → 스프라이트 (bow는 직접 그림, knuckle은 맨손)
const WEAPON = {
  club: "weapon_baton_with_spikes", sword: "weapon_knight_sword", greatsword: "weapon_anime_sword", dagger: "weapon_knife",
  staff: "weapon_red_magic_staff", mace: "weapon_mace", hammer: "weapon_big_hammer",
};
// 사람형 몬스터
const MON = {
  skeleton: ["skelet"], skel_archer: ["skelet", TINT.bone], goblin: ["goblin"], goblin_spear: ["goblin", TINT.green], goblin_shaman: ["orc_shaman"],
  cultist: ["necromancer", TINT.rot], ember_knight: ["orc_warrior", TINT.fire], forge_brute: ["masked_orc", TINT.fire], frost_knight: ["orc_warrior", TINT.ice],
  ice_archer: ["ice_zombie"], storm_guard: ["masked_orc", TINT.storm], tempest_mage: ["orc_shaman", TINT.storm], fallen_paladin: ["knight_m", TINT.dark],
  zealot: ["wizzard_f", TINT.crimson], fallen_blade: ["chort"], automaton: ["wogol", TINT.steel], shade: ["chort", TINT.shadow], void_caller: ["necromancer", TINT.void],
  royal_guard: ["knight_f", TINT.royal], royal_archer: ["elf_m", TINT.royal], chaos_mage: ["wizzard_m", TINT.chaos],
  imp: ["imp"], chaos_hound: ["chort", TINT.crimson],
  resonance_tracker: ["chort", TINT.void], shard_golem: ["ogre", TINT.steel],
  abyss_sorcerer: ["necromancer", TINT.void], rift_wraith: ["big_zombie", TINT.shadow],
  poison_spore: ["ogre", TINT.swamp],
};
// 보스 (몸, 색, 크기 배율)
const BOSS = {
  skeleton_lord: ["big_zombie", TINT.bone, 2.4], goblin_chief: ["ogre", TINT.green, 2.2], ogre_king: ["ogre", null, 2.5], rot_queen: ["big_zombie", TINT.rot, 2.4],
  magma_golem: ["big_demon", TINT.fire, 2.4], furnace_giant: ["ogre", TINT.fire, 2.7], frost_witch: ["necromancer", TINT.ice, 3.2], frost_lord: ["big_zombie", TINT.ice, 2.6],
  thunder_apostle: ["big_demon", TINT.storm, 2.4], fallen_inquisitor: ["necromancer", TINT.gold, 3.2], fallen_archangel: ["big_demon", TINT.holy, 2.6],
  clock_warden: ["ogre", TINT.steel, 2.4], machine_colossus: ["big_zombie", TINT.steel, 2.8], chaos_knight: ["big_demon", TINT.dark, 2.5], dungeon_king: ["big_demon", TINT.crimson, 2.9],
  rift_harbinger: ["big_demon", TINT.crimson, 2.5], scarlet_regent: ["big_demon", TINT.crimson, 2.7],
  null_archivist: ["necromancer", TINT.blue, 2.5], paradox_engine: ["ogre", TINT.steel, 2.8],
  eclipse_warden: ["big_zombie", TINT.void, 2.5], void_emperor: ["big_demon", TINT.void, 2.9],
  abyss_watcher: ["big_demon", TINT.void, 3.0],
};

export function dtLookFor(e) {
  if (!dtReady()) return null;
  const info = e.info ?? {};
  if (e.k === "p") {
    const h = HERO[info.c] ?? HERO.adventurer, h2 = info.c2 ? HERO2[info.c2] : null;
    const sk = Array.isArray(info.us) && info.us.length ? skinOf(info.us) : null;
    return {
      body: h.body, tint: sk?.tint ?? h2?.tint ?? h.tint ?? null, scale: 2, hero: true, weapon: info.w, off: info.o,
      acc: mergeAcc(h2?.acc ?? null, sk?.acc), wskin: sk?.weapon ?? null, shskin: sk?.shield ?? null, uniqueGear: sk?.gear ?? [], usKey: sk?.key ?? "",
    };
  }
  if (e.k === "m") { const m = MON[info.m]; if (!m || !has(m[0] + "_idle_anim_f0")) return null; return { body: m[0], tint: m[1] ?? null, scale: info.el ? 2.3 : 2 }; }
  if (e.k === "b") { const b = BOSS[info.b]; if (!b) return null; return { body: b[0], tint: b[1] ?? null, scale: b[2] }; }
  return null;
}

const ease = (p) => 1 - (1 - p) * (1 - p);
/** 몸 + 무기 그리기. st = { moving, hurt, flip, aim(라디안), anim: {name, p(0~1)} | null, t, glow } */
export function drawDT(ctx, e, L, x, y, st) {
  const { moving, hurt, flip, aim, anim, t } = st;
  const seed = (e.id ?? 0) * 0.137;
  let base = L.body + (hurt && has(L.body + "_hit_anim_f0") ? "_hit_anim" : moving ? "_run_anim" : "_idle_anim");
  const name = animName(base, t + seed, moving ? 11 : 6);
  // 몬스터 공격: 앞으로 살짝 덤빔
  let lx = 0, ly = 0;
  if (!L.hero && anim) { const k = Math.sin(Math.min(1, anim.p) * Math.PI) * 7 * (L.scale / 2); lx = Math.cos(aim) * k; ly = Math.sin(aim) * k * 0.6; }
  // 무기 계산
  let w = null;
  if (L.hero) w = weaponPose(L, x, y, st);
  const behind = w && Math.sin(w.rot - Math.PI / 2) < -0.35 && !w.front;
  const gear = L.uniqueGear ?? [];
  const uniqueArmor = gear.find((v) => v.slot === "armor");
  const uniqueHelmet = gear.find((v) => v.slot === "helmet");
  const uniqueTrinket = gear.find((v) => v.slot === "trinket");
  const uniqueOffhand = gear.find((v) => v.slot === "offhand");
  if (w && behind) drawWeapon(ctx, w, st);
  if (L.acc) for (const [k, c] of L.acc) if (BACK_ACC.has(k)) drawAcc(ctx, k, c, x, y, flip, t, seed);
  if (uniqueArmor) drawUniqueArmorBack(ctx, uniqueArmor, x, y, flip, t, seed);
  const auraGear = uniqueTrinket ?? uniqueArmor ?? uniqueHelmet ?? uniqueOffhand ?? gear[0];
  if (auraGear) drawUniqueAura(ctx, auraGear, x, y, t, seed);
  if (L.hero && L.off === "shield") drawShield(ctx, x, y, flip, L.shskin, t); // 보스 고유 문양까지 방패 표면에 표시
  drawFoot(ctx, name, Math.round(x + lx), Math.round(y + ly), { tint: L.tint, white: hurt, scale: L.scale, flip });
  if (st.glow) { ctx.globalAlpha = st.glow; drawFoot(ctx, name, Math.round(x + lx), Math.round(y + ly), { white: true, scale: L.scale, flip }); ctx.globalAlpha = 1; }
  if (uniqueArmor) drawUniqueArmorFront(ctx, uniqueArmor, x, y, flip, t, seed);
  if (uniqueHelmet) drawUniqueHelmet(ctx, uniqueHelmet, x, y, flip, t, seed);
  if (uniqueOffhand && L.off !== "shield") drawUniqueOffhand(ctx, uniqueOffhand, x, y, flip, t, seed);
  if (uniqueTrinket) drawUniqueTrinket(ctx, uniqueTrinket, x, y, flip, t, seed);
  if (L.acc) for (const [k, c, u] of L.acc) if (!BACK_ACC.has(k)) drawAcc(ctx, k, c, x, y + (moving ? Math.round(Math.sin(t * 22)) : 0) + (u && HEAD_ACC.has(k) ? headDy(L.body, L.scale) : 0), flip, t, seed);
  if (w && !behind) drawWeapon(ctx, w, st);
}

function weaponPose(L, x, y, st) {
  const { flip, aim, anim, t } = st;
  const type = L.weapon;
  const dir = flip ? -1 : 1;
  const k = L.scale / 2;
  const hx = x + dir * 7 * k, hy = y - 22 * k + (st.moving ? Math.round(Math.sin(t * 22) * 1) : 0);
  const pose = { type, hx, hy, rot: aim + Math.PI / 2, ox: 0, oy: 0, trail: null, glow: 0, front: false, k, skin: L.wskin ?? null, t };
  if (type === "bow") { pose.rot = aim; pose.hx = x + Math.cos(aim) * 10; pose.hy = y - 22 + Math.sin(aim) * 6; pose.pull = anim?.name === "shoot" ? Math.sin(Math.min(1, anim.p) * Math.PI) : 0; return pose; }
  if (!anim) {
    // 평소: 조준 방향으로 비스듬히 듦
    const idle = aim * 0.35 + (flip ? Math.PI : 0) * 0.65 + (flip ? 0.6 : -0.6);
    pose.rot = (flip ? -0.55 : 0.55) + Math.sin(t * 2) * 0.04;
    if (type === "staff" || type === "mace") pose.rot = flip ? -0.25 : 0.25;
    void idle;
    return pose;
  }
  const p = Math.min(1, anim.p);
  switch (anim.name) {
    case "slash": case "smash": case "spin": case "cleave": {
      // 위에서 아래로 크게 휘두름 + 궤적
      const from = -1.9, to = 1.4, cur = from + (to - from) * ease(p);
      pose.rot = aim + Math.PI / 2 + cur * dir;
      pose.trail = { a0: aim + from * dir, a1: aim + cur * dir, ccw: dir < 0 };
      pose.front = true;
      if (anim.name === "spin") { pose.rot = aim + Math.PI / 2 + p * Math.PI * 2 * dir; pose.trail = { a0: aim, a1: aim + p * Math.PI * 2 * dir, ccw: dir < 0 }; }
      break;
    }
    case "thrust": case "stab": case "punch": {
      const k = Math.sin(p * Math.PI);
      pose.rot = aim + Math.PI / 2;
      pose.ox = Math.cos(aim) * 14 * k; pose.oy = Math.sin(aim) * 14 * k;
      pose.front = true;
      break;
    }
    case "cast": case "channel": {
      pose.rot = (flip ? -0.15 : 0.15) - 0.1 * Math.sin(p * Math.PI);
      pose.hy -= 6 * Math.sin(p * Math.PI);
      pose.glow = Math.sin(p * Math.PI);
      break;
    }
    case "guard": pose.rot = flip ? 0.9 : -0.9; pose.front = true; break;
    case "dash": pose.rot = aim + Math.PI / 2 + 0.9 * dir; break;
    default: pose.rot = aim + Math.PI / 2;
  }
  return pose;
}

function drawWeapon(ctx, w, st) {
  if (w.type === "knuckle" || !w.type) {
    // 맨손: 주먹 하나 (유니크 무기면 보스 색 건틀릿 + 빛)
    if (w.skin) {
      const fx = Math.round(w.hx + w.ox), fy = Math.round(w.hy + w.oy);
      ctx.save(); ctx.globalAlpha = 0.35 + Math.sin((w.t ?? 0) * 5) * 0.12; ctx.fillStyle = w.skin.col; ctx.fillRect(fx - 6, fy - 6, 12, 12); ctx.restore();
      ctx.fillStyle = w.skin.dark; ctx.fillRect(fx - 4, fy - 4, 8, 8);
      ctx.fillStyle = w.skin.col; ctx.fillRect(fx - 3, fy - 3, 6, 6);
      ctx.fillStyle = w.skin.hi; ctx.fillRect(fx - 2, fy - 3, 2, 2);
      drawBossEmblem(ctx, fx, fy, w.skin, 0.5, w.t ?? 0);
      return;
    }
    ctx.fillStyle = "#e8c8a0"; ctx.fillRect(Math.round(w.hx + w.ox - 3), Math.round(w.hy + w.oy - 3), 6, 6);
    ctx.fillStyle = "#000"; ctx.globalAlpha = 0.5; ctx.fillRect(Math.round(w.hx + w.ox - 3), Math.round(w.hy + w.oy + 2), 6, 1); ctx.globalAlpha = 1;
    return;
  }
  if (w.type === "bow") return drawBow(ctx, w);
  const sp = WEAPON[w.type] ?? WEAPON.sword;
  const sk = w.skin;
  const c = frame(sp, sk ? { m: sk.col, s: sk.dark } : null, false);
  if (!c) return;
  const S = 1.6 * (w.k ?? 1), ww = c.width * S, hh = c.height * S;
  // 휘두름 궤적 (유니크 무기는 보스 색)
  if (w.trail) {
    const r = hh * 0.75;
    ctx.save();
    ctx.strokeStyle = sk ? sk.col : "rgba(255,255,255,0.55)"; ctx.lineWidth = 5; ctx.lineCap = "round";
    if (sk) ctx.globalAlpha = 0.6;
    ctx.beginPath(); ctx.arc(w.hx, w.hy, r, w.trail.a0, w.trail.a1, w.trail.ccw); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = sk ? sk.hi : "rgba(255,240,200,0.9)"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(w.hx, w.hy, r, w.trail.a1 - (w.trail.ccw ? -0.5 : 0.5), w.trail.a1, w.trail.ccw); ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.translate(Math.round(w.hx + w.ox), Math.round(w.hy + w.oy));
  ctx.rotate(w.rot);
  if (sk) {
    // 유니크 무기: 칼날을 따라 맥동하는 보스 색 테두리 빛
    const gl = glowOf(c, sk.col);
    ctx.globalAlpha = 0.55 + Math.sin((w.t ?? 0) * 4) * 0.2;
    ctx.drawImage(gl, Math.round(-ww / 2 - 2 * S), Math.round(-hh * 0.82 - 2 * S), ww + 4 * S, hh + 4 * S);
    ctx.globalAlpha = 1;
  }
  ctx.drawImage(c, Math.round(-ww / 2), Math.round(-hh * 0.82), ww, hh);
  if (sk) {
    drawBossEmblem(ctx, 0, Math.round(-hh * 0.44), sk, 0.34, w.t ?? 0);
    ctx.globalAlpha = 0.75;
    ctx.fillStyle = sk.hi; ctx.fillRect(-1, Math.round(-hh * 0.66), 2, 3);
    ctx.globalAlpha = 1;
    // 칼끝 반짝임
    const k = ((w.t ?? 0) * 0.8) % 1;
    ctx.globalAlpha = Math.sin(k * Math.PI);
    ctx.fillStyle = sk.hi; ctx.fillRect(-1, Math.round(-hh * 0.82 + hh * (0.15 + k * 0.6)), 2, 2);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (w.glow > 0.05) {
    const tx = w.hx + Math.sin(w.rot) * hh * 0.8, ty = w.hy - Math.cos(w.rot) * hh * 0.8;
    const g = ctx.createRadialGradient(tx, ty, 0, tx, ty, 14);
    g.addColorStop(0, `rgba(255,240,200,${0.9 * w.glow})`); g.addColorStop(1, "rgba(255,200,120,0)");
    ctx.fillStyle = g; ctx.fillRect(tx - 14, ty - 14, 28, 28);
  }
}

/** 스프라이트 둘레로 2px 번지는 색 빛 (유니크 무기용, 색·그림별로 한 번만 만든다) */
const glowCache = new Map();
function glowOf(src, col) {
  const key = col + "|" + src.width + "x" + src.height + "|" + (src._gid ??= Math.random());
  let g = glowCache.get(key);
  if (g) return g;
  const w = src.width + 4, h = src.height + 4;
  g = document.createElement("canvas"); g.width = w; g.height = h;
  const c = g.getContext("2d");
  // 실루엣을 사방으로 1~2px 밀어 찍은 뒤 색을 입힌다
  for (const [dx, dy, a] of [[-2, 0, 0.5], [2, 0, 0.5], [0, -2, 0.5], [0, 2, 0.5], [-1, -1, 1], [1, -1, 1], [-1, 1, 1], [1, 1, 1], [-1, 0, 1], [1, 0, 1], [0, -1, 1], [0, 1, 1]]) { c.globalAlpha = a; c.drawImage(src, 2 + dx, 2 + dy); }
  c.globalAlpha = 1; c.globalCompositeOperation = "source-in"; c.fillStyle = col; c.fillRect(0, 0, w, h);
  if (glowCache.size > 64) glowCache.delete(glowCache.keys().next().value);
  glowCache.set(key, g);
  return g;
}

function drawBow(ctx, w) {
  ctx.save();
  ctx.translate(Math.round(w.hx), Math.round(w.hy));
  ctx.rotate(w.rot);
  const pull = (w.pull ?? 0) * 6;
  const sk = w.skin;
  if (sk) { ctx.globalAlpha = 0.4 + Math.sin((w.t ?? 0) * 4) * 0.15; ctx.strokeStyle = sk.col; ctx.lineWidth = 7; ctx.beginPath(); ctx.arc(-4, 0, 13, -1.25, 1.25); ctx.stroke(); ctx.globalAlpha = 1; }
  ctx.strokeStyle = sk ? sk.dark : "#2a1608"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(-4, 0, 13, -1.25, 1.25); ctx.stroke();
  ctx.strokeStyle = sk ? sk.col : "#a8743a"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(-4, 0, 13, -1.25, 1.25); ctx.stroke();
  if (sk) { ctx.fillStyle = sk.hi; ctx.fillRect(-4 + Math.round(Math.cos(1.25) * 13) - 1, -Math.round(Math.sin(1.25) * 13) - 1, 2, 2); ctx.fillRect(-4 + Math.round(Math.cos(1.25) * 13) - 1, Math.round(Math.sin(1.25) * 13) - 1, 2, 2); }
  ctx.strokeStyle = "#f0f0f0"; ctx.lineWidth = 1;
  const ex = -4 + Math.cos(1.25) * 13, ey = Math.sin(1.25) * 13;
  ctx.beginPath(); ctx.moveTo(ex, -ey); ctx.lineTo(-pull, 0); ctx.lineTo(ex, ey); ctx.stroke();
  if (pull > 0.5) { ctx.fillStyle = "#e8e8e8"; ctx.fillRect(-pull, -1, 18, 2); ctx.fillStyle = "#c0c8d0"; ctx.fillRect(18 - pull, -2, 3, 4); }
  if (sk) { drawBossEmblem(ctx, -4, 0, sk, 0.26, w.t ?? 0); ctx.fillStyle = sk.hi; ctx.fillRect(-5, -2, 2, 2); }
  ctx.restore();
}

function drawShield(ctx, x, y, flip, sk = null, t = 0) {
  const sx = Math.round(x + (flip ? 3 : -13)), sy = Math.round(y - 30);
  if (sk) {
    // 유니크 방패: 보스 색 방패 + 가운데 문장 + 은은한 빛
    ctx.save(); ctx.globalAlpha = 0.3 + Math.sin(t * 3) * 0.1; ctx.fillStyle = sk.col; ctx.fillRect(sx - 3, sy - 3, 16, 20); ctx.restore();
    ctx.fillStyle = sk.dark; ctx.fillRect(sx - 1, sy - 1, 12, 16);
    ctx.fillStyle = sk.col; ctx.fillRect(sx, sy, 10, 13); ctx.fillRect(sx + 1, sy + 13, 8, 1); ctx.fillRect(sx + 3, sy + 14, 4, 1);
    ctx.fillStyle = sk.hi; ctx.fillRect(sx + 1, sy + 1, 2, 10);
    ctx.fillStyle = sk.dark; ctx.fillRect(sx + 4, sy + 3, 2, 7); ctx.fillRect(sx + 2, sy + 5, 6, 2);
    ctx.fillStyle = sk.hi; ctx.fillRect(sx + 4, sy + 5, 2, 2);
    drawBossEmblem(ctx, sx + 5, sy + 6, sk, 0.48, t);
    return;
  }
  ctx.fillStyle = "#1a0e06"; ctx.fillRect(sx - 1, sy - 1, 12, 16);
  ctx.fillStyle = "#8a5a32"; ctx.fillRect(sx, sy, 10, 14);
  ctx.fillStyle = "#a8743e"; ctx.fillRect(sx + 1, sy + 1, 3, 12);
  ctx.fillStyle = "#6a6e7c"; ctx.fillRect(sx + 4, sy, 2, 14);
  ctx.fillStyle = "#c8ccd8"; ctx.fillRect(sx + 4, sy + 5, 2, 3);
}

/** 2차 전직 장신구 (발 위치 x,y 기준 · 몸 크기 약 32×56) */
function bossFamily(art) {
  const a=String(art??"").toLowerCase();
  const zodiac = {
    "ram-horn":"z-aries", "bull-cuirass":"z-taurus", "twin-stars":"z-gemini",
    "crab-shell":"z-cancer", "lion-crown":"z-leo", "wheat-star":"z-virgo",
    "balance-scales":"z-libra", "scorpion-sting":"z-scorpio", "hunter-star":"z-sagittarius",
    "sea-goat":"z-capricorn", "life-vial":"z-aquarius", "twin-fish":"z-pisces",
    "serpent-star":"z-ophiuchus"
  };
  if(zodiac[a]) return zodiac[a];
  if(/heart|core|eye|orb|tear|vial|life/.test(a)) return "core";
  if(/blade|sword|spear|fang|sting|gavel|bolt|hand|edge|frost/.test(a)) return "blade";
  if(/wheel|gear|orrery|clock|scales|balance|hourglass/.test(a)) return "wheel";
  if(/wing|plume|veil|mantle|night/.test(a)) return "wing";
  if(/horn|crown|helm|mask|goggle|king|ram|lion/.test(a)) return "crown";
  if(/shell|plate|armor|cuirass|sarcophagus|bark|shroud/.test(a)) return "plate";
  if(/scroll|codex|folio|memory|seal|book|judgement|sigil/.test(a)) return "rune";
  if(/conch|lantern|tide|fish|twin/.test(a)) return "twin";
  if(/flower|blossom|root|vine|wheat/.test(a)) return "bloom";
  if(/star|constell|zodiac|orbit|hunter/.test(a)) return "star";
  if(/venom|poison|rust|erosion|chaos/.test(a)) return "toxin";
  return "crest";
}

/** 작은 픽셀 문양을 장착 장비 표면과 장신구 효과에 공용으로 그린다. */
function drawBossEmblem(ctx, x, y, item, scale=1, t=0) {
  const fam=bossFamily(item.art), c=item.col, hi=item.hi, dk=item.dark;
  const px=(X,Y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(Math.round(X),Math.round(Y),Math.max(1,w),Math.max(1,h));};
  const poly=(pts,color)=>{ctx.fillStyle=color;ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fill();};
  const ln=(pts,color,w=1)=>{ctx.strokeStyle=color;ctx.lineWidth=w;ctx.lineCap="square";ctx.lineJoin="miter";ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke();};
  ctx.save();ctx.translate(x,y);ctx.scale(scale,scale);
  if(fam==="z-aries"){
    ctx.strokeStyle=dk;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-2,1);ctx.bezierCurveTo(-13,-12,-13,7,-4,5);ctx.stroke();
    ctx.beginPath();ctx.moveTo(2,1);ctx.bezierCurveTo(13,-12,13,7,4,5);ctx.stroke();
    ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-2,0);ctx.bezierCurveTo(-9,-8,-9,3,-4,3);ctx.stroke();
    ctx.beginPath();ctx.moveTo(2,0);ctx.bezierCurveTo(9,-8,9,3,4,3);ctx.stroke();poly([[0,0],[3,5],[0,9],[-3,5]],hi);
  } else if(fam==="z-taurus"){
    poly([[-7,-2],[-13,-9],[-12,-13],[-7,-10],[-4,-4],[4,-4],[7,-10],[12,-13],[13,-9],[7,-2],[6,7],[0,11],[-6,7]],dk);
    poly([[-5,-2],[-10,-8],[-8,-9],[-4,-3],[4,-3],[8,-9],[10,-8],[5,-2],[4,6],[0,8],[-4,6]],c);
    px(-4,1,2,2,hi);px(3,1,2,2,hi);ln([[-3,7],[0,9],[3,7]],hi,1);
  } else if(fam==="z-gemini"){
    for(const xx of [-6,6]){px(xx-2,-8,4,16,dk);px(xx-1,-7,2,13,c);poly([[xx,-12],[xx+3,-8],[xx,-4],[xx-3,-8]],hi);}
    ln([[-3,-2],[3,-2]],hi,2);ln([[-3,5],[3,5]],hi,2);
  } else if(fam==="z-cancer"){
    ctx.fillStyle=dk;ctx.beginPath();ctx.ellipse(0,1,7,8,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle=c;ctx.beginPath();ctx.ellipse(0,1,5,6,0,0,Math.PI*2);ctx.fill();
    for(const side of [-1,1]){ln([[side*5,-4],[side*11,-10],[side*13,-7]],dk,3);ln([[side*5,4],[side*11,9],[side*13,6]],c,2);ln([[side*7,0],[side*12,0]],hi,2);}
    poly([[0,-4],[4,1],[0,6],[-4,1]],hi);
  } else if(fam==="z-leo"){
    for(let i=0;i<12;i++){const a=i*Math.PI/6;ln([[Math.cos(a)*6,Math.sin(a)*6],[Math.cos(a)*12,Math.sin(a)*12]],i%2?c:dk,3);}
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.fill();
    px(-4,-2,2,2,hi);px(3,-2,2,2,hi);ln([[-3,3],[0,5],[3,3]],dk,1);
  } else if(fam==="z-virgo"){
    ln([[0,11],[0,-8]],dk,3);ln([[0,10],[0,-7]],hi,1.5);
    for(let i=0;i<5;i++){const yy=5-i*3;ln([[0,yy],[-6,yy-4]],c,2);ln([[0,yy-1],[6,yy-5]],hi,2);}
    for(let i=0;i<3;i++)poly([[0,-12+i*2],[2,-10+i*2],[0,-8+i*2],[-2,-10+i*2]],hi);
  } else if(fam==="z-libra"){
    ln([[0,-9],[0,9]],dk,3);ln([[-10,-5],[10,-5]],hi,2);poly([[0,-13],[3,-9],[0,-5],[-3,-9]],c);
    for(const xx of [-8,8]){ln([[xx,-5],[xx-3,3],[xx+3,3],[xx,-5]],c,1.5);ln([[xx-4,4],[xx+4,4]],hi,2);}
    px(-2,8,4,2,dk);px(-5,10,10,2,hi);
  } else if(fam==="z-scorpio"){
    ln([[-8,5],[-5,-2],[0,1],[5,-3],[6,-9],[11,-11]],dk,4);ln([[-8,5],[-5,-2],[0,1],[5,-3],[6,-9],[11,-11]],c,2);
    poly([[9,-13],[14,-12],[12,-7]],hi);for(const xx of [-8,8]){ln([[xx,5],[xx*1.25,9]],dk,2);px(xx-2,3,4,2,c);}
    poly([[-8,2],[-5,5],[-8,8],[-11,5]],hi);
  } else if(fam==="z-sagittarius"){
    ctx.strokeStyle=dk;ctx.lineWidth=3;ctx.beginPath();ctx.arc(-3,0,11,-1.25,1.25);ctx.stroke();
    ctx.strokeStyle=c;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(-3,0,10,-1.2,1.2);ctx.stroke();
    ln([[-2,-10],[11,10]],hi,2);poly([[11,10],[5,7],[9,4]],"#ffffff");ln([[-6,-6],[-2,-10]],dk,2);ln([[-6,6],[-2,10]],dk,2);
  } else if(fam==="z-capricorn"){
    poly([[-9,7],[-11,0],[-6,-4],[0,-2],[3,-8],[8,-11],[11,-8],[6,-4],[4,4],[10,8],[5,12],[0,8],[-4,10]],dk);
    poly([[-7,6],[-8,1],[-4,-2],[1,0],[4,-6],[8,-8],[7,-5],[2,2],[3,5],[7,8],[4,9],[0,6],[-3,8]],c);
    ln([[4,-6],[11,-13]],hi,2);
  } else if(fam==="z-aquarius"){
    poly([[-7,-9],[7,-9],[5,3],[0,8],[-5,3]],dk);poly([[-5,-7],[5,-7],[4,2],[0,6],[-4,2]],c);
    ln([[-4,-4],[4,-4]],hi,1);ln([[-7,8],[-3,11],[1,8],[5,11],[9,8]],hi,2);ln([[-8,12],[-4,14],[0,12],[4,14],[8,12]],c,1.5);
  } else if(fam==="z-pisces"){
    for(const side of [-1,1]){ctx.strokeStyle=dk;ctx.lineWidth=4;ctx.beginPath();ctx.arc(side*4,0,6,side===-1?-.9:Math.PI-.9,side===-1?Math.PI+.9:Math.PI*2+.9);ctx.stroke();
      ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(side*4,0,5,side===-1?-.9:Math.PI-.9,side===-1?Math.PI+.9:Math.PI*2+.9);ctx.stroke();}
    ln([[-1,-1],[1,1]],hi,2);px(-8,-1,3,3,hi);px(6,-1,3,3,hi);
  } else if(fam==="z-ophiuchus"){
    ctx.strokeStyle=dk;ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(-7,9);ctx.bezierCurveTo(-13,1,8,4,3,-5);ctx.bezierCurveTo(0,-11,9,-12,11,-7);ctx.stroke();
    ctx.strokeStyle=c;ctx.lineWidth=2.5;ctx.beginPath();ctx.moveTo(-7,9);ctx.bezierCurveTo(-13,1,8,4,3,-5);ctx.bezierCurveTo(0,-11,9,-12,11,-7);ctx.stroke();
    ln([[0,10],[0,-12]],hi,2);poly([[8,-11],[14,-13],[12,-7]],hi);
  } else if(fam==="core"){ctx.strokeStyle=dk;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.stroke();poly([[0,-9],[6,-3],[5,5],[0,9],[-5,5],[-6,-3]],c);poly([[0,-6],[3,0],[0,6],[-3,0]],hi);px(-1,-4,2,4,"#ffffff");}
  else if(fam==="blade"){poly([[-7,7],[-2,1],[5,-9],[9,-11],[7,-5],[0,5],[-4,9]],dk);poly([[-5,6],[-1,1],[5,-8],[7,-9],[5,-4],[0,5]],c);ln([[-1,2],[6,-8]],hi,1.5);ln([[-8,5],[-2,11],[2,7]],hi,2);}
  else if(fam==="wheel"){ctx.strokeStyle=dk;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;ln([[Math.cos(a)*8,Math.sin(a)*8],[Math.cos(a)*12,Math.sin(a)*12]],hi,2);}px(-2,-2,4,4,dk);px(-1,-3,2,6,hi);}
  else if(fam==="wing"){poly([[-1,1],[-12,-9],[-12,-3],[-7,4],[-11,8],[-2,7],[1,3]],dk);poly([[1,1],[12,-9],[12,-3],[7,4],[11,8],[2,7],[-1,3]],dk);for(let i=0;i<4;i++){ln([[-2,-i],[-9,-7+i]],i%2?c:hi,2);ln([[2,-i],[9,-7+i]],i%2?c:hi,2);}}
  else if(fam==="crown"){poly([[-12,-4],[-8,4],[8,4],[12,-4],[5,-1],[0,-10],[-5,-1]],dk);poly([[-9,-2],[-7,2],[7,2],[9,-2],[4,0],[0,-7],[-4,0]],c);px(-8,4,16,2,hi);px(-1,-2,2,3,"#ffffff");}
  else if(fam==="plate"){poly([[-10,-8],[-4,-11],[0,-7],[4,-11],[10,-8],[8,3],[0,10],[-8,3]],dk);poly([[-7,-6],[-3,-8],[0,-4],[3,-8],[7,-6],[5,2],[0,7],[-5,2]],c);ln([[-6,-3],[0,0],[6,-3]],hi,2);ln([[0,-4],[0,6]],dk,1);}
  else if(fam==="rune"){ctx.strokeStyle=dk;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=c;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(0,0,8,0,Math.PI*2);ctx.stroke();ln([[-6,5],[0,-7],[6,5]],hi,2);ln([[-4,0],[4,0]],hi,1);px(-1,-2,2,4,"#ffffff");}
  else if(fam==="twin"){ctx.strokeStyle=dk;ctx.lineWidth=4;ctx.beginPath();ctx.arc(-5,0,6,-2.2,2.2);ctx.stroke();ctx.beginPath();ctx.arc(5,0,6,.9,5.4);ctx.stroke();ctx.strokeStyle=c;ctx.lineWidth=2;ctx.beginPath();ctx.arc(-5,0,5,-2.2,2.2);ctx.stroke();ctx.beginPath();ctx.arc(5,0,5,.9,5.4);ctx.stroke();px(-6,-1,3,3,hi);px(3,-1,3,3,hi);}
  else if(fam==="bloom"){for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillStyle=i%2?c:hi;ctx.beginPath();ctx.ellipse(Math.cos(a)*5,Math.sin(a)*5,2,4,a,0,Math.PI*2);ctx.fill();}ctx.fillStyle=dk;ctx.beginPath();ctx.arc(0,0,3,0,Math.PI*2);ctx.fill();px(-1,-2,2,4,hi);}
  else if(fam==="star"){const pts=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?4:10;pts.push([Math.cos(a)*r,Math.sin(a)*r]);}poly(pts,dk);const inn=[];for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,r=i%2?2:7;inn.push([Math.cos(a)*r,Math.sin(a)*r]);}poly(inn,c);px(-1,-4,2,8,hi);px(-4,-1,8,2,hi);}
  else if(fam==="toxin"){poly([[-8,-8],[-2,-10],[2,-6],[8,-8],[10,0],[4,8],[0,10],[-6,6],[-10,0]],dk);poly([[-6,-6],[-2,-7],[2,-3],[6,-5],[7,0],[3,6],[0,8],[-4,4],[-7,0]],c);px(-2,-4,4,7,hi);px(-1,-3,2,4,"#ffffff");}
  else {poly([[-8,-7],[0,-11],[8,-7],[10,2],[0,10],[-10,2]],dk);poly([[-6,-5],[0,-8],[6,-5],[8,2],[0,7],[-8,2]],c);ln([[-5,2],[0,-5],[5,2]],hi,2);px(-1,-2,2,4,"#ffffff");}
  if(t){ctx.globalAlpha=.55+.25*Math.sin(t*3);px(8,-9,2,2,hi);}
  ctx.restore();
}

/** 유니크 테마 오라: 4~5개의 작은 픽셀 입자만 사용해 프레임 부담을 낮춘다. */
function drawUniqueAura(ctx, item, x, y, t, seed) {
  const kind = item.aura ?? "aura", col = item.col, hi = item.hi;
  const px = (X, Y, w, h, c, alpha = 1) => {
    ctx.globalAlpha = alpha; ctx.fillStyle = c;
    ctx.fillRect(Math.round(X), Math.round(Y), w, h);
  };
  ctx.save();
  if (kind === "embers") {
    ctx.globalAlpha = 0.22; ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y - 2, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.75 + i / 5 + seed) % 1;
      px(x + Math.sin(i * 2.3 + t * 2) * 10, y - 5 - k * 30, 2, 2, i % 2 ? hi : col, 1 - k);
    }
  } else if (kind === "wind") {
    ctx.strokeStyle = col; ctx.lineWidth = 1.3; ctx.globalAlpha = 0.45;
    for (let i = 0; i < 3; i++) {
      const a = t * 1.4 + i * 2.1 + seed;
      ctx.beginPath(); ctx.ellipse(x, y - 20, 13 + i * 2, 5 + i, a * 0.2, a, a + Math.PI * 1.15); ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const a = t * 1.8 + i * Math.PI / 2 + seed;
      px(x + Math.cos(a) * 15, y - 23 + Math.sin(a) * 8, 2, 2, hi, 0.8);
    }
  } else if (kind === "runes") {
    for (let i = 0; i < 4; i++) {
      const a = t * 0.9 + i * Math.PI / 2 + seed, ox = Math.cos(a) * 15, oy = -25 + Math.sin(a) * 8;
      ctx.globalAlpha = 0.58; ctx.strokeStyle = col; ctx.lineWidth = 1;
      ctx.strokeRect(Math.round(x + ox - 2) + 0.5, Math.round(y + oy - 2) + 0.5, 4, 4);
      px(x + ox - 1, y + oy - 1, 2, 2, hi, 0.9);
    }
  } else if (kind === "shadow") {
    ctx.globalAlpha = 0.34; ctx.fillStyle = item.dark;
    ctx.beginPath(); ctx.ellipse(x, y - 1, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = t * 0.7 + i * Math.PI / 2 + seed;
      px(x + Math.cos(a) * 12, y - 7 - (i % 2) * 8, 3, 3, col, 0.55);
    }
  } else {
    ctx.globalAlpha = 0.2 + Math.sin(t * 2 + seed) * 0.04; ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(x, y - 2, 15 + Math.sin(t * 2) * 1.5, 4, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = t * 0.8 + i * Math.PI / 2 + seed;
      px(x + Math.cos(a) * 12, y - 13 + Math.sin(a) * 7, 2, 2, hi, 0.7);
    }
  }
  ctx.restore();
}

function drawUniqueArmorBack(ctx, item, x, y, flip, t, seed) {
  const fam=bossFamily(item.art), d=flip?-1:1, wave=Math.sin(t*3+seed)*1.5;
  ctx.save();
  if(fam==="wing"||item.back==="wings"){
    for(const side of [-1,1]){
      ctx.fillStyle=item.dark;ctx.beginPath();ctx.moveTo(x+side*4,y-35);ctx.lineTo(x+side*25,y-48-wave);ctx.lineTo(x+side*28,y-29-wave);ctx.lineTo(x+side*12,y-22);ctx.closePath();ctx.fill();
      ctx.fillStyle=item.col;ctx.beginPath();ctx.moveTo(x+side*5,y-34);ctx.lineTo(x+side*21,y-43-wave);ctx.lineTo(x+side*23,y-31-wave);ctx.lineTo(x+side*10,y-25);ctx.closePath();ctx.fill();
      for(let i=0;i<3;i++){ctx.fillStyle=item.hi;ctx.fillRect(Math.round(x+side*(9+i*4)),Math.round(y-34-i*2-wave),2,4);}
    }
  } else if(fam==="wheel"||item.back==="gear"){
    ctx.save();ctx.translate(x-d*10,y-31);ctx.rotate(t*.8+seed);ctx.strokeStyle=item.dark;ctx.lineWidth=4;ctx.beginPath();ctx.arc(0,0,10,0,Math.PI*2);ctx.stroke();ctx.strokeStyle=item.col;ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,9,0,Math.PI*2);ctx.stroke();for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.fillStyle=item.hi;ctx.fillRect(Math.cos(a)*10-1,Math.sin(a)*10-2,3,4);}ctx.restore();
  } else {
    const c=Math.sin(t*4+seed)*2;
    ctx.fillStyle=item.dark;ctx.beginPath();ctx.moveTo(x-10,y-36);ctx.lineTo(x+10,y-36);ctx.lineTo(x+14-d*2+c,y-5);ctx.lineTo(x-14-d*2+c,y-5);ctx.closePath();ctx.fill();
    ctx.fillStyle=item.col;ctx.beginPath();ctx.moveTo(x-7,y-34);ctx.lineTo(x+7,y-34);ctx.lineTo(x+10-d*2+c,y-8);ctx.lineTo(x-d*2+c,y-3);ctx.lineTo(x-10-d*2+c,y-8);ctx.closePath();ctx.fill();
    ctx.strokeStyle=item.hi;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y-32);ctx.lineTo(x-d*2+c,y-8);ctx.stroke();
  }
  ctx.restore();
}

function drawUniqueArmorFront(ctx, item, x, y, flip, t, seed) {
  const fam=bossFamily(item.art);
  const px=(X,Y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(X),Math.round(Y),w,h);};
  const pts=(p,c)=>{ctx.fillStyle=c;ctx.beginPath();p.forEach((v,i)=>i?ctx.lineTo(v[0],v[1]):ctx.moveTo(v[0],v[1]));ctx.closePath();ctx.fill();};
  ctx.save();
  // 어깨까지 덮는 보스 문장 판금: 작은 스프라이트에서도 외형 변화가 보이도록 확대.
  pts([[x-14,y-42],[x-7,y-44],[x,y-41],[x+7,y-44],[x+14,y-42],[x+16,y-34],[x+11,y-29],[x+9,y-14],[x-9,y-14],[x-11,y-29],[x-16,y-34]],item.dark);
  pts([[x-12,y-40],[x-7,y-41],[x,y-38],[x+7,y-41],[x+12,y-40],[x+13,y-34],[x+9,y-30],[x+7,y-17],[x-7,y-17],[x-9,y-30],[x-13,y-34]],item.col);
  pts([[x-13,y-39],[x-7,y-42],[x-5,y-35],[x-10,y-31],[x-15,y-34]],item.hi);
  pts([[x+13,y-39],[x+7,y-42],[x+5,y-35],[x+10,y-31],[x+15,y-34]],item.hi);
  px(x-6,y-30,12,2,item.dark);px(x-2,y-38,4,13,item.hi);
  if(fam==="wing"||fam==="star"||fam==="core"||fam==="crystal"||fam==="serpent") drawBossEmblem(ctx,x,y-30,item,.52,t);
  else drawBossEmblem(ctx,x,y-29,item,.46,t);
  px(x-10,y-20,5,2,item.dark);px(x+5,y-20,5,2,item.dark);
  ctx.strokeStyle=item.hi;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x-8,y-16);ctx.lineTo(x,y-13);ctx.lineTo(x+8,y-16);ctx.stroke();
  ctx.globalAlpha=.55+.2*Math.sin(t*3+seed);px(x-1,y-14,2,2,"#ffffff");
  ctx.restore();
}

function drawUniqueHelmet(ctx, item, x, y, flip, t, seed) {
  const fam=bossFamily(item.art), d=flip?-1:1;
  const px=(X,Y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(X),Math.round(Y),w,h);};
  ctx.save();
  px(x-10,y-54,20,5,item.dark);px(x-9,y-53,18,3,item.col);px(x-8,y-54,6,1,item.hi);
  if(item.head==="halo"){
    ctx.strokeStyle=item.dark;ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(x,y-64,11,3,0,0,Math.PI*2);ctx.stroke();
    ctx.strokeStyle=item.hi;ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y-64,9,2,0,0,Math.PI*2);ctx.stroke();
    px(x-1,y-68,2,3,"#ffffff");px(x+8,y-65,2,2,item.col);
  } else if(item.head==="horns"){
    for(const side of [-1,1]){ctx.strokeStyle=item.dark;ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x+side*5,y-53);ctx.quadraticCurveTo(x+side*13,y-58,x+side*10,y-66);ctx.stroke();
      ctx.strokeStyle=item.col;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+side*5,y-53);ctx.quadraticCurveTo(x+side*11,y-57,x+side*9,y-63);ctx.stroke();}
    px(x-7,y-54,14,3,item.hi);
  } else if(item.head==="thorns"){
    px(x-10,y-55,20,3,item.dark);px(x-9,y-55,18,2,item.col);
    for(let i=-3;i<=3;i++){ctx.fillStyle=item.hi;ctx.beginPath();ctx.moveTo(x+i*3,y-54);ctx.lineTo(x+i*3-1,y-61-(Math.abs(i)%2)*2);ctx.lineTo(x+i*3+2,y-54);ctx.closePath();ctx.fill();}
  } else if(item.head==="plume"){
    ctx.fillStyle=item.dark;ctx.beginPath();ctx.moveTo(x,y-53);ctx.quadraticCurveTo(x-6,y-68,x-13,y-64);ctx.quadraticCurveTo(x-10,y-54,x,y-53);ctx.fill();
    ctx.fillStyle=item.col;ctx.beginPath();ctx.moveTo(x-1,y-54);ctx.quadraticCurveTo(x-6,y-64,x-10,y-62);ctx.lineTo(x-2,y-53);ctx.fill();
    ctx.strokeStyle=item.hi;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,y-53);ctx.lineTo(x-10,y-62);ctx.stroke();
  } else if(fam==="crown"||fam==="star"||item.head==="crown"){
    ctx.fillStyle=item.col;ctx.beginPath();ctx.moveTo(x-8,y-51);ctx.lineTo(x-10,y-62);ctx.lineTo(x-3,y-56);ctx.lineTo(x,y-64);ctx.lineTo(x+3,y-56);ctx.lineTo(x+10,y-62);ctx.lineTo(x+8,y-51);ctx.closePath();ctx.fill();
    px(x-8,y-52,16,2,item.hi);px(x-1,y-58,2,4,"#ffffff");
    drawBossEmblem(ctx,x,y-57,item,.24,t);
  } else if(fam==="wing"){
    for(const side of [-1,1]){ctx.fillStyle=item.dark;ctx.beginPath();ctx.moveTo(x+side*4,y-51);ctx.lineTo(x+side*12,y-64);ctx.lineTo(x+side*9,y-54);ctx.closePath();ctx.fill();ctx.fillStyle=item.hi;ctx.fillRect(Math.round(x+side*8),Math.round(y-61),2,6);}
    px(x-4,y-54,8,2,item.col);
  } else if(fam==="blade"||fam==="toxin"){
    ctx.fillStyle=item.col;ctx.beginPath();ctx.moveTo(x-7,y-51);ctx.lineTo(x-11,y-61);ctx.lineTo(x-2,y-56);ctx.lineTo(x+2,y-64);ctx.lineTo(x+5,y-55);ctx.lineTo(x+10,y-60);ctx.lineTo(x+7,y-51);ctx.closePath();ctx.fill();
    px(x-1,y-60,2,5,item.hi);px(x-7,y-52,14,2,item.hi);
  } else {
    px(x-9,y-55,4,5,item.col);px(x+5,y-55,4,5,item.col);px(x-6,y-58,12,3,item.dark);
    px(x-5,y-54,10,2,item.hi);px(x-3,y-51,6,2,item.dark);drawBossEmblem(ctx,x,y-55,item,.25,t);
  }
  if(Math.sin(t*4+seed)>.72){ctx.globalAlpha=.8;px(x+d*10,y-60,2,2,"#ffffff");}
  ctx.restore();
}

function drawUniqueTrinket(ctx, item, x, y, flip, t, seed) {
  const a=t*1.35+seed, ox=Math.cos(a)*19, oy=Math.sin(a*.8)*7;
  ctx.save();ctx.globalAlpha=.28;ctx.fillStyle=item.col;ctx.beginPath();ctx.arc(x+ox,y-35+oy,11,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  ctx.strokeStyle=item.dark;ctx.lineWidth=3;ctx.beginPath();ctx.arc(x,y-35,20,a,a+Math.PI*1.5);ctx.stroke();
  ctx.strokeStyle=item.hi;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y-35,19,a,a+Math.PI*1.5);ctx.stroke();
  drawBossEmblem(ctx,x+ox,y-35+oy,item,.4,t);
  ctx.fillStyle=item.hi;ctx.fillRect(Math.round(x-ox*.45),Math.round(y-34-oy*.5),2,2);ctx.restore();
}

function drawUniqueOffhand(ctx, item, x, y, flip, t, seed) {
  const d=flip?-1:1, a=t*1.7+seed, ox=d*18+Math.cos(a)*3, oy=-29+Math.sin(a)*5;
  ctx.save();ctx.globalAlpha=.3;ctx.fillStyle=item.col;ctx.beginPath();ctx.arc(x+ox,y+oy,12,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  ctx.strokeStyle=item.dark;ctx.lineWidth=3;ctx.strokeRect(Math.round(x+ox-8),Math.round(y+oy-10),16,20);
  ctx.fillStyle=item.col;ctx.fillRect(Math.round(x+ox-6),Math.round(y+oy-8),12,16);
  ctx.strokeStyle=item.hi;ctx.lineWidth=1.5;ctx.strokeRect(Math.round(x+ox-6),Math.round(y+oy-8),12,16);
  drawBossEmblem(ctx,x+ox,y+oy,item,.36,t);ctx.restore();
}

function drawAcc(ctx, kind, col, x, y, flip, t, seed) {
  const d = flip ? -1 : 1;
  const px = (X, Y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(X), Math.round(Y), w, h); };
  ctx.save();
  switch (kind) {
    case "cape": { // 등 뒤로 늘어진 망토 (펄럭임)
      const wv = Math.sin(t * 4 + seed) * 2;
      ctx.fillStyle = col; ctx.beginPath();
      ctx.moveTo(x - 9, y - 36); ctx.lineTo(x + 9, y - 36);
      ctx.lineTo(x + 12 - d * 3 + wv, y - 6); ctx.lineTo(x - 12 - d * 3 + wv, y - 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(0,0,0,0.25)"; ctx.fillRect(Math.round(x - 12 - d * 3 + wv), y - 9, 24, 3);
      break;
    }
    case "wings": { // 빛나는 날개 한 쌍
      const f = Math.sin(t * 3 + seed) * 3;
      ctx.globalAlpha = 0.85; ctx.fillStyle = col;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 4, y - 34); ctx.quadraticCurveTo(x + s * 26, y - 52 - f, x + s * 30, y - 30 - f); ctx.quadraticCurveTo(x + s * 18, y - 26, x + s * 4, y - 24); ctx.fill(); }
      ctx.globalAlpha = 0.35; ctx.fillStyle = "#ffffff"; for (const s of [-1, 1]) ctx.fillRect(Math.round(x + s * 14 - 1), Math.round(y - 40 - f / 2), 3, 8);
      break;
    }
    case "gear": { // 등 뒤에서 도는 톱니바퀴
      const r = 11, a0 = t * 1.5;
      ctx.translate(x - d * 8, y - 32); ctx.rotate(a0); ctx.fillStyle = col;
      for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(-2, -r - 3, 4, 5); }
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = "#3a4048"; ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case "shadow": case "aura": case "wind": { // 발밑 오라 + 피어오르는 입자
      ctx.globalAlpha = kind === "shadow" ? 0.35 : 0.28; ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(x, y - 1, 15 + Math.sin(t * 3 + seed) * 2, 5, 0, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 4; i++) {
        const k = (t * (kind === "wind" ? 1.4 : 0.7) + i / 4 + seed) % 1;
        const ax = x + Math.sin(i * 2.1 + t * (kind === "wind" ? 4 : 1.5)) * (kind === "wind" ? 16 : 11);
        ctx.globalAlpha = (1 - k) * (kind === "shadow" ? 0.6 : 0.7);
        px(ax, y - 4 - k * 40, kind === "wind" ? 3 : 2, kind === "wind" ? 1 : 2, col);
      }
      break;
    }
    case "halo": // 머리 위 후광
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.globalAlpha = 0.85 + Math.sin(t * 3) * 0.1;
      ctx.beginPath(); ctx.ellipse(x, y - 58 + Math.sin(t * 2 + seed), 8, 3, 0, 0, Math.PI * 2); ctx.stroke();
      break;
    case "crown": // 왕관
      px(x - 7, y - 56, 14, 3, col);
      for (const k of [-6, -1, 4]) px(x + k, y - 60, 2, 4, col);
      px(x - 1, y - 55, 2, 1, "#ff4060");
      break;
    case "thorns": // 가시 관
      ctx.fillStyle = col;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x + i * 3.5 - 1.5, y - 54); ctx.lineTo(x + i * 3.5, y - 60 - (i % 2 ? 0 : 2)); ctx.lineTo(x + i * 3.5 + 1.5, y - 54); ctx.fill(); }
      break;
    case "horns": // 뿔 한 쌍
      ctx.fillStyle = col;
      for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + s * 4, y - 52); ctx.quadraticCurveTo(x + s * 11, y - 56, x + s * 9, y - 62); ctx.lineTo(x + s * 7, y - 54); ctx.fill(); }
      break;
    case "plume": // 투구 깃털
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - d * 2, y - 54); ctx.quadraticCurveTo(x - d * 10, y - 62 + Math.sin(t * 5) * 1.5, x - d * 14, y - 52); ctx.lineTo(x - d * 2, y - 52); ctx.fill();
      break;
    case "scarf": { // 목도리 꼬리
      const wv = Math.sin(t * 7 + seed) * 2;
      px(x - 7, y - 40, 14, 3, col);
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x - d * 5, y - 39); ctx.lineTo(x - d * 16, y - 36 + wv); ctx.lineTo(x - d * 15, y - 32 + wv); ctx.lineTo(x - d * 4, y - 36); ctx.fill();
      break;
    }
    case "beads": // 염주
      for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + (i / 6) * 0.7); px(x + Math.cos(a) * 8 - 1, y - 40 + Math.sin(a) * 4, 2, 2, col); }
      break;
    case "eyes": // 빛나는 눈
      ctx.globalAlpha = 0.7 + Math.sin(t * 4 + seed) * 0.3;
      px(x + d * 2, y - 46, 2, 1, col); px(x + d * 6, y - 46, 2, 1, col);
      break;
    case "glint": // 저격 조준경 반짝임
      ctx.globalAlpha = Math.max(0, Math.sin(t * 2.5 + seed)); px(x + d * 6, y - 46, 2, 2, col);
      break;
    case "orbs": { // 원소 구슬 셋 (화염·빙결·번개)
      const cs = ["#ff7a3a", "#7ad8ff", "#ffe060"];
      for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.094 + seed; const ox = Math.cos(a) * 16, oy = Math.sin(a) * 6; px(x + ox - 2, y - 30 + oy - 2, 4, 4, cs[i]); ctx.globalAlpha = 0.3; px(x + ox - 3, y - 30 + oy - 3, 6, 6, cs[i]); ctx.globalAlpha = 1; }
      break;
    }
    case "runes": { // 떠다니는 룬 문자
      const a = t * 1.6 + seed, ox = Math.cos(a) * 15, oy = Math.sin(a * 0.7) * 4;
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.globalAlpha = 0.9;
      ctx.strokeRect(Math.round(x + ox - 3) + 0.5, Math.round(y - 38 + oy - 3) + 0.5, 6, 6);
      px(x + ox - 1, y - 38 + oy - 1, 2, 2, col);
      break;
    }
    case "cards": // 주위를 도는 카드 두 장
      for (let i = 0; i < 2; i++) { const a = t * 2.4 + i * Math.PI + seed; const ox = Math.cos(a) * 15, oy = Math.sin(a) * 5; px(x + ox - 2, y - 28 + oy - 3, 4, 6, col); px(x + ox - 1, y - 28 + oy - 1, 2, 2, i ? "#e03040" : "#202020"); }
      break;
    case "sparks": // 손 주변 전기 불꽃
      for (let i = 0; i < 3; i++) { if (Math.sin(t * 13 + i * 2 + seed) < 0.3) continue; px(x + d * 8 + Math.sin(t * 31 + i) * 6, y - 24 + Math.cos(t * 27 + i) * 5, 2, 2, col); }
      break;
    case "embers": // 몸에서 피어오르는 불씨
      for (let i = 0; i < 5; i++) { const k = (t * 0.9 + i / 5 + seed) % 1; ctx.globalAlpha = 1 - k; px(x + Math.sin(i * 1.7 + t * 2) * 10, y - 10 - k * 46, 2, 2, i % 2 ? col : "#ffd35a"); }
      break;
  }
  ctx.restore();
}
