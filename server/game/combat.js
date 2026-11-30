// 피해·치유·상태이상·위협 계산 (치명타 규칙은 기획서 4장 표 그대로)
import { CRIT, BOSS_HIT_CAP } from "../../shared/constants.js";
import { defReduction } from "../../shared/stats.js";
import { PATH_DMG } from "../../shared/classes2.js";
import { wearOnHit } from "./wear.js";
import { PVP } from "../../shared/pvp.js";
import { SKILLS } from "../../shared/skills.js";
/** 투사체·원거리 판정 스킬 (궁수자리 규칙) */
const SKILL_RANGED = new Set(Object.values(SKILLS).filter((s) => (s.steps ?? []).some((st) => ["proj", "line"].includes(st.do))).map((s) => s.id));

/** PvP 결투장: 서로 다른 편(pvp 1·2)이면 적 */
export const foe = (a, b) => a.team !== b.team || (a.pvp != null && b.pvp != null && a.pvp !== b.pvp);
/** 플레이어 편 공격의 주인 (장치·소환수 → 주인) */
const ownerOf = (room, src) => (src?.type === "d" ? room.units.get(src.owner) ?? src : src);

const DOT_TYPES = new Set(["burn", "poison", "bleed"]);
const HARD_CC = new Set(["stun", "down", "freeze"]);
export const isHardCC = (u) => [...HARD_CC].some((t) => u.status.has(t)) || u.status.has("groggy");
export const hasCC = (u) => isHardCC(u) || u.status.has("root") || u.status.has("slow");

/** 버프 합산 값 */
export function buffSum(u, key) {
  let s = 0;
  for (const b of u.buffs.values()) if (b.mods?.[key]) s += b.mods[key];
  return s;
}

/** 상태이상 부여. 보스: 강제 제어 면역, 그로기 게이지만. 일반 적: 제어 후 짧은 면역(대상별 재사용 제한) */
export function applyStatus(room, src, t, st, now) {
  if (!t || t.dead) return false;
  const type = st.type;
  if (t.team === "p" && t.res && HARD_CC.has(type) && Math.random() < (room.kind === "pvp" ? Math.min(PVP.resCap, t.res) : t.res)) return false;
  // PvP: 제어 지속시간 단축·연속 제어 점감(15초 안 2번째 55%, 3번째 30%, 4번째 면역)·감속 상한
  if (room.kind === "pvp" && t.type === "p") {
    if (HARD_CC.has(type) || type === "root") {
      if (now < (t.ccImmuneUntil ?? 0)) return false;
      const dr = t.ccDr && now - t.ccDr.at < PVP.ccDrWindow ? t.ccDr : { n: 0, at: now };
      if (dr.n >= PVP.ccDr.length) { room.ev({ e: "msg", text: `${t.name}: 제어 면역`, kind: "info" }); return false; }
      const dur = Math.min(st.dur * PVP.ccDur, PVP.ccMax) * PVP.ccDr[dr.n];
      t.ccDr = { n: dr.n + 1, at: now };
      t.ccImmuneUntil = now + dur + PVP.ccImmune;
      t.casting = null; t.channel = null;
      const until = now + dur;
      const cur = t.status.get(type);
      if (cur && cur.until > until) return false;
      t.status.set(type, { until, v: st.v ?? 0, pow: 0, src: src?.id ?? 0, srcAtk: 0, next: now + 1 });
      room.ev({ e: "st", id: t.id, s: type, d: Math.round(dur * 100) / 100 });
      return true;
    }
    if (type === "slow") st = { ...st, v: Math.min(st.v ?? 0.3, PVP.slowMax), dur: Math.min(st.dur, PVP.slowDurMax) };
  }
  if (t.boss && (HARD_CC.has(type) || type === "root" || type === "pull")) {
    addGroggy(room, t, st.groggy ?? 10, now);
    return false;
  }
  if (HARD_CC.has(type) || type === "root") {
    const imm = t.ccImmuneUntil ?? 0;
    if (now < imm) return false;
    if (t.elite && type !== "root") st = { ...st, dur: st.dur * 0.5 };
    t.ccImmuneUntil = now + st.dur + 3.5;
    // 제어되면 준비 중인 공격 취소
    if (t.windup && type !== "root") t.windup = null;
  }
  if (type === "slow" && t.boss) st = { ...st, dur: Math.min(st.dur, 1), v: Math.min(st.v ?? 0.3, 0.2) };
  if (type === "blind" && t.boss) return false;
  const cur = t.status.get(type);
  const until = now + st.dur;
  // 지속 피해는 중첩 불가(갱신만), 다른 상태도 더 긴 쪽 유지
  if (cur && cur.until > until && !DOT_TYPES.has(type)) return false;
  const sourceAtk = src?.stats?.atk ?? src?.atk ?? 0;
  const sourceClassDamage = src?.team === "p" ? (src.stats?.classDmg ?? 1) : 1;
  t.status.set(type, { until, v: st.v ?? 0, pow: st.pow ?? 0, src: src?.id ?? 0, srcAtk: sourceAtk * sourceClassDamage * (st.pm ?? 1), next: now + 1 });
  room.ev({ e: "st", id: t.id, s: type, d: st.dur });
  return true;
}

export function addGroggy(room, t, amount, now) {
  if (!t.boss || t.status.has("groggy") || now < (t.groggyImmune ?? 0)) return;
  t.groggyGauge = Math.min(100, (t.groggyGauge ?? 0) + amount);
  if (t.groggyGauge >= 100) {
    t.groggyGauge = 0;
    t.status.set("groggy", { until: now + 3, v: 0 });
    t.groggyImmune = now + 11;
    t.windup = null;
    room.ev({ e: "st", id: t.id, s: "groggy", d: 3 });
    room.ev({ e: "msg", text: `${t.name} 그로기!`, kind: "boss" });
  }
}

/**
 * 피해 처리. o: { pow, crit: 'roll'|'force'|'none', critBonus, pen, dot, skill, flank, bonus(배율 가산), fixed(고정 피해) }
 * 반환: { dmg, crit, blocked }
 */
export function dealDamage(room, src, t, o, now) {
  if (!t || t.dead || t.invuln || t.ghost) return { dmg: 0 };
  // 막기/반격 (플레이어가 정면 공격을 받을 때)
  if (t.team === "p" && t.parry && now <= t.parry.until && !o.dot && src && !o.unblockable) {
    const ang = Math.atan2(src.y - t.y, src.x - t.x);
    let d = Math.abs(((ang - t.parry.dir + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    if (d <= (t.parry.arc * Math.PI) / 360) {
      room.onParry(t, src, now);
      return { dmg: 0, blocked: true };
    }
  }
  // 정면 방어(리벳 방패): 정면 피해 감소
  let frontDr = 0;
  if (t.team === "p" && t.frontGuard && now <= t.frontGuard.until && !o.dot && src) {
    const ang = Math.atan2(src.y - t.y, src.x - t.x);
    if (angDiff(ang, t.frontGuard.dir) <= (t.frontGuard.arc * Math.PI) / 360) { frontDr = t.frontGuard.dr; room.onFrontGuard?.(t, now); }
  }
  // 회피 (무적 시간 포함)
  if (!o.dot && t.team === "p") {
    if ((t.iframeUntil ?? 0) > now && !o.echo) { room.ev({ e: "miss", id: t.id }); return { dmg: 0, miss: true }; }
    const ev = (t.stats?.evade ?? 0) + buffSum(t, "evade");
    if (ev > 0 && Math.random() < Math.min(room.kind === "pvp" ? PVP.evadeCap : 0.6, ev)) {
      room.ev({ e: "miss", id: t.id });
      room.onPlayerEvade?.(t, src, now);
      return { dmg: 0, miss: true };
    }
  }
  // 몬스터 실명(연막): 공격 빗나감
  if (!o.dot && src?.team === "m" && src.status.has("blind") && Math.random() < src.status.get("blind").v) {
    room.ev({ e: "miss", id: t.id });
    return { dmg: 0, miss: true };
  }
  let dmg;
  let crit = false;
  if (o.fixed != null) dmg = o.fixed;
  else {
    const atk = src.team === "p" ? src.stats.atk : src.atk;
    const typeMul = src.team === "p" ? (src.stats.dmgType === "mag" ? src.stats.mag : src.stats.phys) : 1;
    let mul = 1 + (o.bonus ?? 0);
    if (src.team === "p") {
      mul += (src.stats.dmg ?? 0) + buffSum(src, "dmg");
      if (src.mythicBerserk && src.hp / src.maxHp <= 0.5) mul += 0.24;
      if (o.flank) mul += src.stats.vital ?? 0;
      if (t.status.has("vitalmark") || t.status.has("huntmark")) mul += (src.stats.vital ?? 0) * 0.5 + (src.stats.weak ?? 0);
      if (t.status.has("huntmark") && t.status.get("huntmark").src === src.id) mul += 0.15;
    }
    if (t.status.has("shock")) mul += 0.08;
    if (t.status.has("groggy")) mul += 0.25;
    dmg = atk * (o.pow ?? 1) * typeMul * mul * (src.team === "p" ? (src.stats.classDmg ?? 1) * (src.stats.cls2 && (o.path || o.p2) ? PATH_DMG[src.stats.cls2] ?? 1 : 1) : 1);
    // 치명타: 직접 공격만 (지속 피해·독·화상 제외)
    if (!o.dot && src.team === "p" && o.crit !== "none") {
      if (o.crit === "force") { crit = true; dmg *= CRIT.BASE_DAMAGE + (o.critDmg ?? 0); }
      else {
        const chance = Math.min(room.kind === "pvp" ? PVP.critCap : CRIT.CHANCE_CAP, src.stats.crit + buffSum(src, "crit") + (o.critBonus ?? 0) + (room.rule?.crit ?? 0));
        if (Math.random() < chance) {
          crit = true;
          dmg *= Math.min(room.kind === "pvp" ? PVP.critDmgCap : CRIT.DAMAGE_CAP + 0.5, Math.min(CRIT.DAMAGE_CAP, src.stats.critDmg + buffSum(src, "critDmg") + (src.abyss?.has("eclipse_focus") ? 0.20 : 0) + (src.uniq?.has("u_ruin") ? 0.30 : 0)) + (o.critDmg ?? 0));
        }
      }
    }
    // 방어 (관통)
    const weaken = t.status.get("weaken")?.v ?? 0;
    const pen = Math.min(0.8, (o.pen ?? 0) + (src.team === "p" ? buffSum(src, "pen") : 0));
    const def = Math.max(0, (t.def ?? 0) * (1 - weaken) * (1 - pen));
    const lvl = src.team === "p" ? src.level : src.level ?? 1;
    dmg *= 1 - defReduction(def, lvl);
    dmg *= 0.9 + Math.random() * 0.2;
  }
  // 받는 피해 감소
  if (t.team === "p") {
    let dr = (t.stats?.dr ?? 0) + buffSum(t, "dr");
    if (t.mythicIron && t.hp / t.maxHp <= 0.4) dr += 0.3;
    if (t.uniq?.has("u_bulwark")) dr += 0.08;
    if (t.abyss?.has("chrono_guard") && now >= (t.icd.get("a_chrono_guard") ?? 0)) {
      dr += 0.18;
      t.icd.set("a_chrono_guard", now + 12);
    }
    dmg *= 1 - Math.min(0.6, dr);
    dmg *= 1 - frontDr;
  }
  // 2차 전직 방어 효과 (장막·호흡·받아치기·유예·피해 분담)
  if (t.team === "p" && room.onPlayerHurt) dmg = room.onPlayerHurt(t, src, dmg, o, now);
  if (o.capPct && t.boss) dmg = Math.min(dmg, t.maxHp * o.capPct * 0.1);
  if (o.capPct && !t.boss) dmg = Math.min(dmg, t.maxHp * o.capPct + 1);
  // 보스 한 대의 피해 상한: 최대 체력의 30% → 가득 찬 체력이면 보스 공격 3대는 반드시 버틴다
  if (t.team === "p" && src?.boss && !o.dot) dmg = Math.min(dmg, t.maxHp * BOSS_HIT_CAP);
  // 3차 성좌의 시련 규칙: 천칭(체력 비례)·게(껍질)·궁수(원거리)
  const R = room.rule;
  if (R) {
    const pSrc = src && src.team === "p" ? ownerOf(room, src) : null;
    if (R.libra && pSrc?.maxHp && t.team === "m") dmg *= 0.75 + 0.5 * Math.max(0, pSrc.hp / pSrc.maxHp);
    if (R.libra && t.type === "p") dmg *= 1 - 0.3 * (1 - Math.max(0, t.hp / t.maxHp));
    if (R.shell && t.team === "m" && t.hp > t.maxHp * 0.5) dmg *= 1 - R.shell;
    if (R.ranged && pSrc && (o.ranged || (o.skill && SKILL_RANGED.has(o.skill)))) dmg *= 1 + R.ranged;
  }
  // PvP 전용 배율: 전체 피해·직업 보정·거점 점유 보너스, 한 대 상한 (PvE 계수와 분리)
  if (room.kind === "pvp" && t.type === "p" && src && src.team === "p") {
    const o2 = ownerOf(room, src);
    dmg *= PVP.dmg * (PVP.classDmg[o2?.cls] ?? 1) * (1 + (o2?.pvpZone ?? 0));
    if (!o.dot) dmg = Math.min(dmg, t.maxHp * PVP.hitCap);
  }
  dmg = Math.max(1, Math.round(dmg));
  // 보호막
  let absorbed = 0;
  if (t.shield && t.shield.amt > 0 && now <= t.shield.until) {
    absorbed = Math.min(t.shield.amt, dmg);
    t.shield.amt -= absorbed;
    if (t.shield.amt <= 0) t.shield = null;
  }
  const real = dmg - absorbed;
  t.hp = Math.max(0, t.hp - real);
  // 전갈자리·뱀주인자리: 몬스터에게 맞으면 독
  if (room.rule?.poison && t.type === "p" && src?.team === "m" && !o.dot && real > 0 && !t.status.has("poison")) applyStatus(room, src, t, { type: "poison", dur: 4, pow: 0.05 }, now);
  t.lastHurt = now;
  if (t.team === "p" && real > 0) {
    if (t.uniq?.has("u_bulwark") && t.hp > 0 && t.hp / t.maxHp <= 0.5 && now >= (t.icd.get("u_bulwark") ?? 0)) {
      t.icd.set("u_bulwark", now + 15);
      giveShield(room, t, t.maxHp * 0.30, 5, now);
    }
    if (t.abyss?.has("null_guard") && t.hp > 0 && t.hp / t.maxHp <= 0.4 && now >= (t.icd.get("a_null_guard") ?? 0)) {
      t.icd.set("a_null_guard", now + 18);
      giveShield(room, t, t.maxHp * 0.20, 5, now);
    }
    if (!o.dot && t.abyss?.has("chrono_step") && now >= (t.icd.get("a_chrono_step") ?? 0)) {
      t.icd.set("a_chrono_step", now + 8);
      t.buffs.set("a_chrono_step", { until: now + 2.5, mods: { move: 0.25 } });
    }
    if (!o.dot && src?.team === "m" && t.abyss?.has("null_rebound") && now >= (t.icd.get("a_null_rebound") ?? 0)) {
      t.icd.set("a_null_rebound", now + 3);
      room.schedule(0.03, (t2) => dealDamage(room, t, src, { pow: 0.5, crit: "none", noProcs: true }, t2));
    }
  }
  if (t.type === "p" && real > 0 && !o.dot) wearOnHit(room, t);
  const ev = { e: "dmg", id: t.id, v: dmg, c: crit ? 1 : 0, a: absorbed > 0 ? 1 : 0, d: o.dot ? 1 : 0, p: t.team === "p" ? 1 : 0 };
  if (o.skill && !o.dot && src?.type === "p") ev.sk = o.skill; // 스킬별 적중 연출용
  if (src?.type === "p") ev.b = src.id; // 누가 때렸는지 (사람이 많을 때 내 피해 숫자는 꼭 보내려고)
  room.ev(ev);
  // 위협 (몬스터가 맞을 때)
  if (t.team === "m" && src?.team === "p") {
    const th = dmg * (o.threat ?? 1) * (src.stats.threat ?? 1);
    t.threat.set(src.id, (t.threat.get(src.id) ?? 0) + th);
    if (!t.aggro) t.aggro = true;
  }
  // 시전 중 피격 → 취소 (시전 안정 스탯으로 버팀)
  // PvP: 맞을 때마다 시전이 끊기면 시전형 직업이 아무것도 못 하므로 30% 확률로만 끊김 (제어기는 항상 끊음)
  if (t.team === "p" && t.casting && t.casting.fragile && !o.dot && (room.kind === "pvp" ? Math.random() < 0.3 * (1 - (t.stats.steady ?? 0)) : Math.random() > (t.stats.steady ?? 0))) room.cancelCast(t, "피격으로 시전이 취소됐어요.");
  if (t.team === "p" && t.channel && !o.dot) t.channel.interrupted = true;
  if (src?.team === "p" && !o.dot && !o.noProcs) room.onPlayerHit(src, t, dmg, crit, now, o);
  if (t.hp <= 0) room.kill(t, src, now);
  return { dmg, crit };
}

/** 치유 (치유 치명타 없음) */
export function heal(room, src, t, amount, now, { noEvent = false } = {}) {
  if (!t || t.dead) return 0;
  if (room.kind === "pvp") amount *= PVP.heal * (PVP.classHeal[(src?.type === "d" ? room.units.get(src.owner) : src)?.cls ?? t.cls] ?? 1);
  if (room.rule?.heal && t.type === "p") amount *= room.rule.heal;
  const before = t.hp;
  t.hp = Math.min(t.maxHp, t.hp + Math.round(amount));
  const v = t.hp - before;
  if (v > 0 && !noEvent) room.ev({ e: "heal", id: t.id, v });
  return v;
}

/** 보호막: 중첩 불가, 더 큰 쪽 유지 */
export function giveShield(room, t, amount, dur, now) {
  if (!t || t.dead) return;
  amount = Math.round(amount * (room.kind === "pvp" ? PVP.shield : 1));
  if (t.shield && now <= t.shield.until && t.shield.amt >= amount) return;
  t.shield = { amt: amount, max: amount, until: now + dur };
  room.ev({ e: "shield", id: t.id, v: amount, d: dur });
}

/** 지속 피해·상태 만료 처리 (매 틱) */
export function tickStatuses(room, u, now) {
  for (const [type, s] of u.status) {
    if (now >= s.until) {
      u.status.delete(type);
      if (type === "groggy" || type === "stun" || type === "down" || type === "freeze") room.ev({ e: "stx", id: u.id, s: type });
      continue;
    }
    if (DOT_TYPES.has(type) && now >= s.next) {
      s.next += 1;
      const src = room.units.get(s.src);
      const amount = Math.max(1, s.srcAtk * s.pow * (u.team === "m" ? 1 - defReduction(u.def * 0.5, u.level ?? 1) : 1));
      dealDamage(room, src && !src.dead ? src : { team: src?.team ?? "m", id: 0, status: new Map(), buffs: new Map(), stats: {}, atk: 0 }, u, { fixed: amount, dot: true, crit: "none" }, now);
    }
  }
  for (const [id, b] of u.buffs) if (now >= b.until) u.buffs.delete(id);
  if (u.shield && now > u.shield.until) u.shield = null;
}

/** 이동 속도 배율 (감속·버프) */
export function moveMul(u) {
  let m = 1;
  if (u.status.has("slow")) m *= 1 - (u.status.get("slow").v || 0.3);
  if (u.status.has("root") || isHardCC(u)) return 0;
  m *= 1 + buffSum(u, "move") + (u.type === "p" ? u.room?.rule?.move ?? 0 : 0);
  return Math.max(0.1, m);
}

/** 각도 차이(라디안, 0~π) */
export function angDiff(a, b) {
  return Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
}
