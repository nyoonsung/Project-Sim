// 3D 위에 얹는 2D 화면 층: 이름표·체력바·데미지 숫자·칭호·말풍선·공격 예고·바닥 장판·아이템.
// 3D 좌표를 화면 좌표로 투영해서 2D로 또렷하게 그린다 (캔버스가 작아도 글자는 선명).
import { G, isAllyFx, isFoeEnt, titleDesign, itemIcon, dtFrame, shakeEnabled, baked_, bakedFrame } from "./app.js";
import { MONSTERS, BOSSES } from "/shared/zones.js";
import { RARITY_COLOR } from "/shared/items.js";

const now = () => performance.now() / 1000;

// 글자 그림 캐시 (같은 글자·색은 한 번만 그림)
const textCache = new Map();
let measure = null;
function labelImg(text, col, font) {
  const key = text + "|" + col + "|" + font;
  let c = textCache.get(key);
  if (c) return c;
  const m = (measure ??= new OffscreenCanvas(1, 1).getContext("2d"));
  m.font = font;
  const w = Math.ceil(m.measureText(text).width) + 4, h = parseInt(font) + 5;
  c = new OffscreenCanvas(w, h);
  const g = c.getContext("2d");
  g.font = font; g.textAlign = "left"; g.textBaseline = "alphabetic";
  g.fillStyle = "#000"; g.fillText(text, 2, h - 3);
  g.fillStyle = col; g.fillText(text, 1, h - 4);
  if (textCache.size > 500) textCache.clear();
  textCache.set(key, c);
  return c;
}
const critCache = new Map();
function critImg(text) {
  let c = critCache.get(text);
  if (c) return c;
  const m = (measure ??= new OffscreenCanvas(1, 1).getContext("2d"));
  m.font = "28px Galmuri14";
  const w = Math.ceil(m.measureText(text).width) + 24, h = 48;
  c = new OffscreenCanvas(w, h);
  const g = c.getContext("2d");
  g.font = "28px Galmuri14"; g.textAlign = "center"; g.textBaseline = "middle";
  g.lineJoin = "round"; g.lineWidth = 6; g.strokeStyle = "#4a1800";
  g.shadowColor = "#ff9a3a"; g.shadowBlur = 8;
  g.strokeText(text, w / 2, h / 2);
  g.shadowBlur = 0;
  const gr = g.createLinearGradient(0, h / 2 - 12, 0, h / 2 + 12);
  gr.addColorStop(0, "#fff8d0"); gr.addColorStop(0.45, "#ffd35a"); gr.addColorStop(1, "#ff7a1a");
  g.fillStyle = gr; g.fillText(text, w / 2, h / 2);
  if (critCache.size > 200) critCache.clear();
  critCache.set(text, c);
  return c;
}

export class Overlay2D {
  constructor(canvas) {
    this.cv = canvas;
    this.ctx = canvas.getContext("2d");
    this.ctx.imageSmoothingEnabled = false;
    this.W = canvas.width; this.H = canvas.height;
    this.project = null;      // (wx, wy, h, out) => 화면 px
    this.pxPerWorld = 1;      // 월드 1px당 화면 px
    this.camYaw = 0;
    this.titleLayer = null;
    this.titleImgs = new Map();
    this.tmp = { x: 0, y: 0, s: 1 };
  }

  setSize(w, h) {
    this.W = this.cv.width = w;
    this.H = this.cv.height = h;
    this.ctx.imageSmoothingEnabled = false;
  }

  /** 지면(world px) → 화면 px 아핀 변환: 카메라 투영에서 x·y 배율을 뽑아 둔다 */
  /**
   * 지면 좌표(월드 px) → 화면 변환을 아핀 행렬로 잡는다.
   * 숄더뷰에서는 지면이 비스듬히 보여 가로·세로 배율이 다르고 기울기도 생긴다.
   * 두 축(+64px x, +64px y)을 실제 투영해 6개 값(회전·기울임 포함)을 모두 구한다 → 2D 연출이 3D 바닥에 정확히 눕는다.
   */
  setGround(cxw, cyw, project) {
    const a = { x: 0, y: 0 }, b = { x: 0, y: 0 }, c = { x: 0, y: 0 };
    project(cxw, cyw, 0, a);
    project(cxw + 64, cyw, 0, b);
    project(cxw, cyw + 64, 0, c);
    const m11 = (b.x - a.x) / 64 || 1, m12 = (b.y - a.y) / 64 || 0;
    const m21 = (c.x - a.x) / 64 || 0, m22 = (c.y - a.y) / 64 || 1;
    this.ground = {
      ox: a.x, oy: a.y, cxw, cyw, m11, m12, m21, m22,
      dx: a.x - cxw * m11 - cyw * m21, dy: a.y - cxw * m12 - cyw * m22,
    };
  }

  /** 지면 좌표계로 캔버스를 맞춘다 (2D 이펙트 코드를 그대로 재사용하기 위함) */
  applyGround(ctx) {
    const g = this.ground;
    if (!g) return false;
    ctx.setTransform(g.m11, g.m12, g.m21, g.m22, g.dx, g.dy);
    return true;
  }

  /** 지면 좌표를 다시 화면 좌표로 (아핀 행렬의 역변환 근사: 위 변환에 그대로 통과) */
  groundToScreen(wx, wy) {
    const g = this.ground;
    if (!g) return { x: wx, y: wy };
    return { x: g.m11 * wx + g.m21 * wy + g.dx, y: g.m12 * wx + g.m22 * wy + g.dy };
  }

  clear() { this.ctx.clearRect(0, 0, this.W, this.H); }

  // ── 좌표 투영 (렌더러가 매 프레임 넣어 줌)
  p(wx, wy, h = 0) {
    const o = this.tmp;
    this.project(wx, wy, h, o);
    return o;
  }

  /** 바닥 예고·장판·아이템: 3D 지면 위에 눕혀 그리되 글자 없이 도형만 (가독성 우선) */
  drawGround(t) {
    const ctx = this.ctx;
    // 구역 장판
    for (const z of G.zones.values()) {
      let x = z.x, y = z.y;
      if (z.fol) { const f = G.ents.get(z.fol); if (f) { x = f.rx; y = f.ry; } }
      const pt = this.p(x, y, 0), r = z.r * this.pxPerWorld;
      if (pt.x < -r * 2 || pt.x > this.W + r * 2 || pt.y < -r * 2 || pt.y > this.H + r * 2) continue;
      const ally = isAllyFx(z);
      ctx.fillStyle = ally ? "rgba(120,220,255,0.10)" : "rgba(160,40,200,0.16)";
      ctx.strokeStyle = ally ? "rgba(120,220,255,0.6)" : "rgba(180,60,255,0.7)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 12;
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r, r * 0.62, 0, 0, 7); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);
    }
    // 공격 예고
    for (const s of G.tels.values()) {
      const k = Math.min(1, (t - s.t0) / Math.max(0.05, s.d));
      const ally = isAllyFx(s);
      const edge = ally ? "rgba(120,220,255,0.9)" : s.gh === 1 ? "rgba(210,130,255,0.95)" : s.gh === 2 ? "rgba(255,175,60,0.95)" : "rgba(255,70,60,0.95)";
      const fill = ally ? "rgba(120,220,255,0.12)" : s.gh === 1 ? "rgba(160,80,255,0.22)" : s.gh === 2 ? "rgba(255,150,40,0.22)" : "rgba(255,40,40,0.26)";
      const prog = ally ? "rgba(120,220,255,0.22)" : s.gh === 1 ? "rgba(180,100,255,0.45)" : s.gh === 2 ? "rgba(255,160,50,0.45)" : "rgba(255,80,45,0.5)";
      const pt = this.p(s.x, s.y, 0), R = this.pxPerWorld;
      ctx.lineWidth = 1.5; ctx.strokeStyle = edge;
      if (s.sh === "c") {
        const r = s.r * R;
        ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r, r * 0.62, 0, 0, 7); ctx.fill(); ctx.stroke();
        ctx.fillStyle = prog; ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r * k, r * 0.62 * k, 0, 0, 7); ctx.fill();
      } else if (s.sh === "ring") {
        const r1 = s.r * R, r2 = s.r2 * R;
        ctx.fillStyle = fill;
        ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r2, r2 * 0.62, 0, 0, 7); ctx.ellipse(pt.x, pt.y, r1, r1 * 0.62, 0, 0, 7, true); ctx.fill("evenodd"); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(pt.x, pt.y, r1, r1 * 0.62, 0, 0, 7); ctx.stroke();
        const rr = r1 + (r2 - r1) * k;
        ctx.fillStyle = prog;
        ctx.beginPath(); ctx.ellipse(pt.x, pt.y, rr, rr * 0.62, 0, 0, 7); ctx.ellipse(pt.x, pt.y, r1, r1 * 0.62, 0, 0, 7, true); ctx.fill("evenodd");
      } else if (s.sh === "cone") {
        const half = (s.arc * Math.PI) / 360, r = s.r * R;
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.scale(1, 0.62);
        ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r, s.a - half, s.a + half); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = prog; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, r * k, s.a - half, s.a + half); ctx.closePath(); ctx.fill();
        ctx.restore();
      } else if (s.sh === "r") {
        const l = s.l * R, w = s.w * R;
        ctx.save(); ctx.translate(pt.x, pt.y); ctx.rotate(s.a); ctx.scale(1, 0.62);
        ctx.fillStyle = fill; ctx.fillRect(0, -w / 2, l, w); ctx.strokeRect(0, -w / 2, l, w);
        ctx.fillStyle = prog; ctx.fillRect(0, -w / 2, l * k, w);
        ctx.restore();
      } else if (s.sh === "flood") {
        for (const [px, py, pr] of s.pts ?? []) {
          const q = this.p(px, py, 0), rr = pr * R;
          ctx.strokeStyle = "rgba(160,255,220,0.95)"; ctx.setLineDash([5, 3]);
          ctx.beginPath(); ctx.ellipse(q.x, q.y, rr, rr * 0.62, 0, 0, 7); ctx.stroke();
          ctx.setLineDash([]);
        }
      }
      if (s.g) this.glyph(pt.x, pt.y, s.g, t, s.r * R);
    }
  }

  glyph(x, y, g, t, r = 40) {
    const ctx = this.ctx, s = Math.max(8, Math.min(30, r * 0.34));
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.62);
    if (g === 1) {
      ctx.strokeStyle = `rgba(255,220,90,${0.75 + Math.sin(t * 6) * 0.2})`; ctx.lineWidth = 2;
      ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * s, Math.sin(a) * s); } ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, s * 1.25, 0, 7); ctx.stroke();
    } else {
      ctx.strokeStyle = "rgba(255,70,70,0.85)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-s, -s * 0.2); ctx.lineTo(-s * 0.2, s * 0.3); ctx.lineTo(s * 0.3, -s * 0.4); ctx.lineTo(s, s * 0.2); ctx.stroke();
    }
    ctx.restore();
  }

  /** 스킬 연출(2D 코드 그대로) + 투사체를 3D 지면 위에 얹는다 */
  drawSkillLayer(t, drawSkillFx) {
    const ctx = this.ctx;
    if (!G.map) return;
    ctx.save();
    if (!this.applyGround(ctx)) { ctx.restore(); return; }
    const cx = this.ground.cxw, cy = this.ground.cyw;
    // 2D 스킬 이펙트는 월드 좌표 기준이므로 카메라 기준점을 그대로 넘긴다
    drawSkillFx(ctx, cx, cy);
    // 투사체: 굽은 프레임을 지면 위에 그린다
    for (const [, p] of G.projectiles) {
      const age = t - p.t0;
      const dist = age * p.v;
      if (dist > p.r + 20) continue;
      const x = p.x + Math.cos(p.a) * dist, y = p.y + Math.sin(p.a) * dist;
      const b = p.fx ? baked_(p.fx, p.pal ?? null) : null;
      const f = b ? bakedFrame(b, age) : null;
      if (f) {
        const s = p.s ?? (b.w > 140 ? 0.6 : 0.8);
        ctx.save();
        ctx.translate(Math.round(x), Math.round(y));
        const flip = Math.cos(p.a) < 0;
        const angle = flip ? p.a - Math.PI : p.a;
        ctx.rotate(angle); if (flip) ctx.scale(-1, 1);
        ctx.drawImage(f, Math.round(-b.ox * s), Math.round(-b.oy * s), Math.round(b.w * s), Math.round(b.h * s));
        ctx.restore();
      } else {
        ctx.fillStyle = isAllyFx(p) ? "#9ef" : "#f84";
        ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 4, 4);
      }
    }
    ctx.restore();
  }

  /** 아이템·투사체(작은 도형)·빛줄기 */
  drawWorldBits(t) {    const ctx = this.ctx, R = this.pxPerWorld;
    // 바닥 아이템
    const RANK = { 일반: 0, 희귀: 1, 영웅: 2, 전설: 3, 신화: 4 };
    for (const l of G.loot.values()) {
      const pt = this.p(l.x, l.y, 0);
      if (pt.x < -50 || pt.x > this.W + 50 || pt.y < -60 || pt.y > this.H + 60) continue;
      const col = l.s === "cons" ? "#ff6a7a" : RARITY_COLOR[l.r] ?? "#ccc";
      const rk = RANK[l.r] ?? 0;
      const bob = Math.round(Math.sin(t * 3 + l.id) * 1.5);
      if (l.s !== "cons" && rk >= 1) {
        const hgt = (18 + rk * 12) * R * 1.2;
        ctx.globalAlpha = 0.4;
        ctx.fillStyle = col; ctx.fillRect(pt.x - 2, pt.y - hgt, 4, hgt);
        ctx.globalAlpha = 1;
      }
      const icon = l.s === "cons" ? dtFrame("flask_red") : itemIcon({ slot: l.s, type: l.ty, variant: l.v, rarity: l.r, ilvl: l.il ?? 1, relic: l.rl, relicColor: l.rc });
      const w = 16 * R * 1.1;
      if (icon) {
        ctx.fillStyle = col; ctx.globalAlpha = 0.6;
        ctx.fillRect(pt.x - w / 2 - 1, pt.y - w - 2 + bob, w + 2, w + 2);
        ctx.globalAlpha = 1; ctx.fillStyle = "#0c0a12"; ctx.fillRect(pt.x - w / 2, pt.y - w - 2 + bob, w, w);
        ctx.drawImage(icon, pt.x - w / 2, pt.y - w - 2 + bob, w, w);
      }
    }
    // 보스 패턴 이름
    const bc = G.bossCall;
    if (bc && t - bc.t0 < (bc.hold ?? 1.6)) {
      const info = BOSS_CALL[bc.p];
      if (info) {
        const x = this.W / 2, y = 62 + Math.max(0, 8 - (t - bc.t0) * 40);
        ctx.globalAlpha = Math.min(1, ((bc.hold ?? 1.6) - (t - bc.t0)) * 3);
        ctx.font = "12px Galmuri11"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        const txt = bc.hold ? `! ${info[0]} ${Math.ceil(bc.hold - (t - bc.t0))}초 뒤 — ${info[1]}` : `! ${info[0]} — ${info[1]}`;
        const w = ctx.measureText(txt).width + 14;
        ctx.fillStyle = "rgba(20,10,20,0.85)"; ctx.fillRect(Math.round(x - w / 2), y - 9, Math.round(w), 18);
        ctx.strokeStyle = "#ffd35a"; ctx.lineWidth = 1; ctx.strokeRect(Math.round(x - w / 2) + 0.5, y - 8.5, Math.round(w) - 1, 17);
        ctx.fillStyle = "#ffe08a"; ctx.fillText(txt, Math.round(x), y + 1);
        ctx.globalAlpha = 1;
      }
    }
  }

  /** 머리 위: 이름표·체력바·칭호·시전 바·속성 몬스터 이름 */
  drawOverhead(t) {
    const ctx = this.ctx;
    const me = G.ents.get(G.you), thin = (G.crowdN ?? 0) > 20 && me;
    const partyNames = thin && G.party?.length ? new Set(G.party.map((m) => m.name)) : null;
    G.titleMarks ??= [];
    for (const e of G.ents.values()) {
      if (e.k === "d" || (e.dead && e.k !== "p")) continue;
      const info = e.info ?? {};
      if (info.m === "dummy") continue;
      const foot = this.p(e.rx, e.ry, 0);
      if (foot.x < -70 || foot.x > this.W + 70 || foot.y < -50 || foot.y > this.H + 90) continue;
      const R = this.pxPerWorld;
      const heightPx = (e.k === "b" ? 92 : e.k === "p" ? 56 : info.el ? 74 : 58) * Math.min(1.4, R);
      const top = foot.y - heightPx;
      if (e.k === "p") {
        const foeP = isFoeEnt(e);
        if (thin && e.id !== G.you && !foeP && !partyNames?.has(info.n) && Math.abs(e.rx - me.rx) + Math.abs(e.ry - me.ry) > 150) continue;
        this.text(info.n, foot.x, top - 4, e.id === G.you ? "#ffffff" : foeP ? "#ff7a7a" : "#8fd0ff");
        if (info.tt && titleDesign(info.tt)) G.titleMarks.push({ id: e.id, tt: info.tt, x: foot.x, y: top - 14, scale: 1 });
        else if (info.tt) this.text(`「${info.tt}」`, foot.x, top - 15, info.tc ?? "#ffd35a");
        if (e.id !== G.you && foeP) { ctx.fillStyle = "#000"; ctx.fillRect(foot.x - 17, top, 34, 5); ctx.fillStyle = "#ff3a4a"; ctx.fillRect(foot.x - 16, top + 1, Math.round(32 * e.hp), 3); }
        else if (e.id !== G.you) { ctx.fillStyle = "#000"; ctx.fillRect(foot.x - 13, top, 26, 3); ctx.fillStyle = "#e0424e"; ctx.fillRect(foot.x - 12, top + 1, Math.round(24 * e.hp), 1); }
        if (e.casting) {
          const k = Math.min(1, (t - e.casting.t0) / e.casting.d);
          if (k < 1) { ctx.fillStyle = "#000"; ctx.fillRect(foot.x - 15, foot.y + 4, 30, 4); ctx.fillStyle = "#ffd35a"; ctx.fillRect(foot.x - 14, foot.y + 5, Math.round(28 * k), 2); }
          else e.casting = null;
        }
      } else if (e.k === "m") {
        const def = MONSTERS[info.m];
        const h = def?.look.critter ? 34 * (def.look.scale ?? 1) : 44;
        const topM = foot.y - (h * Math.min(1.35, R)) - (def?.fly ? 10 : 0);
        if (e.hp < 1 || info.el) {
          ctx.fillStyle = "#000"; ctx.fillRect(foot.x - 13, topM, 26, 4);
          ctx.fillStyle = info.el ? "#ff9a30" : "#d03040"; ctx.fillRect(foot.x - 12, topM + 1, Math.max(1, Math.round(24 * e.hp)), 2);
        }
        if (info.el) this.text(info.n, foot.x, topM - 3, "#ffb050");
      } else if (e.k === "b") {
        if (e.hp < 1) { ctx.fillStyle = "#000"; ctx.fillRect(foot.x - 26, top, 52, 4); ctx.fillStyle = "#ff4a4a"; ctx.fillRect(foot.x - 25, top + 1, Math.max(1, Math.round(50 * e.hp)), 2); }
      }
    }
    // 터치 조준선
    if (G.aimLine) {
      const m = G.ents.get(G.you);
      if (m) {
        const a = this.p(m.rx, m.ry - 16, 0), b = this.p(G.aimLine.x, G.aimLine.y, 0);
        ctx.save();
        ctx.strokeStyle = "rgba(255,230,140,0.85)"; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.setLineDash([]); ctx.beginPath(); ctx.arc(b.x, b.y, 6, 0, 7); ctx.stroke();
        ctx.restore();
      }
    }
    // 데미지 숫자
    const floaters = G.floaters;
    let write = 0;
    for (let i = 0; i < floaters.length; i++) {
      const f = floaters[i], age = t - f.t0;
      if (age > 1.1) continue;
      floaters[write++] = f;
      const pt = this.p(f.x, f.y, 0);
      const y = pt.y - age * 26 * Math.min(1.3, this.pxPerWorld);
      ctx.globalAlpha = Math.min(1, (1.1 - age) * 3);
      const style = {
        dmg: ["#ffffff", "14px Galmuri14"], crit: ["#ffcf3a", "bold 16px Galmuri11"], hurt: ["#ff5a5a", "14px Galmuri14"], heal: ["#6aff8a", "14px Galmuri14"],
        dot: ["#c8a0ff", "10px Galmuri9"], absorb: ["#c8e0ff", "10px Galmuri9"], miss: ["#aaaaaa", "10px Galmuri9"], gold: ["#ffd35a", "10px Galmuri9"], status: ["#ffb0ff", "12px Galmuri11"],
      }[f.kind] ?? ["#fff", "12px Galmuri11"];
      const crit = f.kind === "crit";
      const pop = age < 0.12 ? 1 + (1 - age / 0.12) * (crit ? 0.9 : 0.5) : 1;
      ctx.save(); ctx.translate(pt.x + (f.vx ?? 0) * age, y); ctx.scale(pop, pop);
      const img = f.img ??= crit ? critImg(f.text + "!") : labelImg(f.text, style[0], style[1]);
      const scale = crit ? 0.75 : 1;
      ctx.drawImage(img, (-img.width * scale) / 2, (-img.height * scale) / 2, img.width * scale, img.height * scale);
      ctx.restore(); ctx.globalAlpha = 1;
    }
    floaters.length = write;
  }

  /** 화면 테두리 효과: 피격 붉은 테두리·저체력 경고·어둠 */
  drawScreenFx(t) {
    const ctx = this.ctx;
    if (G.hurtFlash > 0) {
      if (!this.vig || this.vig.width !== this.W || this.vig.height !== this.H) {
        this.vig = new OffscreenCanvas(this.W, this.H);
        const vg = this.vig.getContext("2d");
        const gr = vg.createRadialGradient(this.W / 2, this.H / 2, this.W * 0.18, this.W / 2, this.H / 2, this.W * 0.62);
        gr.addColorStop(0, "rgba(200,0,20,0)"); gr.addColorStop(1, "rgba(200,0,20,1)");
        vg.fillStyle = gr; vg.fillRect(0, 0, this.W, this.H);
      }
      ctx.globalAlpha = Math.min(1, G.hurtFlash); ctx.drawImage(this.vig, 0, 0); ctx.globalAlpha = 1;
    }
    const me = G.ents.get(G.you);
    if (me && me.hp < 0.3 && !me.dead) {
      ctx.fillStyle = `rgba(160,0,20,${0.12 + Math.sin(t * 5) * 0.06})`;
      ctx.fillRect(0, 0, this.W, 6); ctx.fillRect(0, this.H - 6, this.W, 6); ctx.fillRect(0, 0, 6, this.H); ctx.fillRect(this.W - 6, 0, 6, this.H);
    }
  }

  /** 조준점·가장자리 방향 화살표·결투 상대 표시 — 시야 보완 */
  /** 모바일 직접 조준: 손가락 위치에 표시 (숄더뷰에선 화면 중앙 조준점을 대신 가리킨다) */
  drawTouchAim(p, t) {
    if (!p) return;
    const ctx = this.ctx;
    const k = Math.max(0, Math.min(1, (t - (p.at ?? t)) === 0 ? 1 : 1));
    ctx.save();
    ctx.globalAlpha = 0.85 * k;
    ctx.strokeStyle = "rgba(255,225,150,0.95)";
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, 9, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(p.x - 14, p.y); ctx.lineTo(p.x - 4, p.y);
    ctx.moveTo(p.x + 4, p.y); ctx.lineTo(p.x + 14, p.y);
    ctx.moveTo(p.x, p.y - 14); ctx.lineTo(p.x, p.y - 4);
    ctx.moveTo(p.x, p.y + 4); ctx.lineTo(p.x, p.y + 14);
    ctx.stroke();
    ctx.restore();
  }

  drawReticle(t) {
    const ctx = this.ctx;
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2;
    const me = G.ents.get(G.you);
    // 조준점: 3D 숄더뷰에서 항상 화면 중앙. 적을 조준 중이면 붉게 커진다
    const onFoe = G.aimHit != null && G.ents.get(G.aimHit) && isFoeEnt(G.ents.get(G.aimHit));
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = onFoe ? "rgba(255,110,90,0.95)" : "rgba(235,245,255,0.75)";
    const r = onFoe ? 8 : 6;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - r - 4, cy); ctx.lineTo(cx - r + 1, cy);
    ctx.moveTo(cx + r - 1, cy); ctx.lineTo(cx + r + 4, cy);
    ctx.moveTo(cx, cy - r - 4); ctx.lineTo(cx, cy - r + 1);
    ctx.moveTo(cx, cy + r - 1); ctx.lineTo(cx, cy + r + 4);
    ctx.stroke();
    if (onFoe) { ctx.fillStyle = "rgba(255,90,80,0.9)"; ctx.beginPath(); ctx.arc(cx, cy, 1.8, 0, 7); ctx.fill(); }
    ctx.restore();

    if (!me) return;
    const edge = 26;
    const warn = (sx, sy, col, label, pulse = 1) => {
      // 화면 밖 → 가장자리로 밀어 넣고 진행 방향 화살표를 그린다
      const dx = sx - cx, dy = sy - cy;
      const kx = (W / 2 - edge) / Math.max(1, Math.abs(dx)), ky = (H / 2 - edge) / Math.max(1, Math.abs(dy));
      const k = Math.min(kx, ky);
      const ex = cx + dx * k, ey = cy + dy * k;
      const a = Math.atan2(dy, dx);
      ctx.save();
      ctx.translate(ex, ey); ctx.rotate(a);
      ctx.globalAlpha = 0.55 + pulse * 0.35;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-6, -7.5); ctx.lineTo(-2.5, 0); ctx.lineTo(-6, 7.5); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (label) {
        ctx.save();
        ctx.globalAlpha = 0.85; ctx.font = "9px Galmuri9"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "#000"; ctx.fillText(label, ex - Math.cos(a) * 20 + 0.5, ey - Math.sin(a) * 20 + 0.5);
        ctx.fillStyle = col; ctx.fillText(label, ex - Math.cos(a) * 20, ey - Math.sin(a) * 20);
        ctx.restore();
      }
    };
    const onScreen = (p) => p.s > 0 && p.x > edge && p.x < W - edge && p.y > edge && p.y < H - edge;
    // 적(몬스터·보스·적 플레이어): 화면 밖이거나 등 뒤면 방향 화살표
    for (const e of G.ents.values()) {
      if (!isFoeEnt(e) || (e.dead && e.k !== "p")) continue;
      if (e.k === "m" && e.info?.m === "dummy") continue;
      const p = this.p(e.rx, e.ry, e.k === "b" ? 1.0 : 0.4);
      if (onScreen(p)) continue;
      const dist = Math.hypot(e.rx - me.rx, e.ry - me.ry);
      if (dist > 900) continue;
      const boss = e.k === "b";
      warn(p.x, p.y, boss ? "rgba(255,60,90,0.95)" : "rgba(255,110,90,0.85)", boss ? "보스" : "", boss ? 1 : 0.5);
    }
    // 보스 공격 예고: 화면 밖 예고도 방향으로 알린다
    for (const s of G.tels.values()) {
      if (isAllyFx(s)) continue;
      const p = this.p(s.x, s.y, 0);
      if (onScreen(p)) continue;
      warn(p.x, p.y, s.gh === 2 ? "rgba(255,180,60,0.95)" : "rgba(255,70,60,0.95)", "!", 1);
    }
    // 결투장: 상대 위치를 항상 표시 (가려져도 방향을 알 수 있게)
    if (G.pvpMatch || G.arena) {
      for (const e of G.ents.values()) {
        if (e.k !== "p" || e.id === G.you || e.dead) continue;
        if (!isFoeEnt(e)) continue;
        const p = this.p(e.rx, e.ry, 0.4);
        if (onScreen(p)) {
          ctx.save();
          ctx.strokeStyle = "rgba(255,90,110,0.9)"; ctx.lineWidth = 1.5;
          const s = 13;
          ctx.beginPath();
          ctx.moveTo(p.x - s, p.y - s - 22); ctx.lineTo(p.x - s + 5, p.y - s - 22); ctx.lineTo(p.x - s, p.y - s - 22 + 5);
          ctx.moveTo(p.x + s, p.y - s - 22); ctx.lineTo(p.x + s - 5, p.y - s - 22); ctx.lineTo(p.x + s, p.y - s - 22 + 5);
          ctx.stroke();
          ctx.restore();
        } else warn(p.x, p.y, "rgba(255,90,110,0.95)", e.info?.n ?? "상대", 1);
      }
    }
  }

  /** 바닥 스킬 미리보기: 현재 조준 지점에 스킬 사거리·반경을 옅게 보여 준다 */
  drawAimPreview(t, skill) {
    const me = G.ents.get(G.you);
    if (!me || !skill || G.me?.dead) return;
    const ctx = this.ctx;
    const R = this.pxPerWorld;
    const pt = this.p(G.mouse.wx, G.mouse.wy, 0);
    const reach = skill.range ? skill.range : null;
    ctx.save();
    // 사거리 원 (얇게)
    if (reach) {
      const c = this.p(me.rx, me.ry, 0);
      ctx.strokeStyle = "rgba(150,220,255,0.22)"; ctx.lineWidth = 1;
      ctx.setLineDash([3, 5]); ctx.lineDashOffset = -t * 14;
      ctx.beginPath(); ctx.ellipse(c.x, c.y, reach * R, reach * R * 0.62, 0, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
    }
    // 조준 지점 표시
    const ally = skill.aim === "ally";
    ctx.strokeStyle = ally ? "rgba(140,255,170,0.95)" : "rgba(255,225,130,0.95)";
    ctx.fillStyle = ally ? "rgba(140,255,170,0.16)" : "rgba(255,225,130,0.14)";
    ctx.lineWidth = 1.6;
    const rad = Math.max(6, R * 0.5);
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, rad, rad * 0.62, 0, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, rad, rad * 0.62, 0, 0, 7); ctx.stroke();
    ctx.restore();
  }


  text(text, x, y, col = "#fff", font = "10px Galmuri9") {
    const c = labelImg(text, col, font);
    this.ctx.drawImage(c, Math.round(x - (c.width - 3) / 2 - 1), Math.round(y - c.height + 4));
  }

  /** 디자인 칭호: 캔버스는 뭉개지므로 DOM 이미지 층에 원본 해상도로 (2D와 같은 방식) */
  syncTitles(t) {
    const marks = G.titleMarks ?? [];
    if (!marks.length && !this.titleImgs.size) return;
    const cv = this.cv;
    if (!this.titleLayer) {
      this.titleLayer = document.createElement("div");
      this.titleLayer.id = "title-layer";
      cv.parentNode.insertBefore(this.titleLayer, cv.nextSibling);
    }
    if (!this.titleRect || t - this.titleRectAt > 0.12) {
      const r = cv.getBoundingClientRect(), pr = cv.parentNode.getBoundingClientRect();
      this.titleRect = { left: r.left - pr.left, top: r.top - pr.top, scale: r.width / this.W };
      this.titleRectAt = t;
    }
    const { left, top, scale: k } = this.titleRect, seen = new Set();
    for (const m of marks) {
      const d = titleDesign(m.tt);
      let img = this.titleImgs.get(m.id);
      if (!img || img.dataset.tt !== m.tt) {
        img?.remove(); img = document.createElement("img"); img.src = d.src; img.dataset.tt = m.tt; img.className = "title-img";
        this.titleLayer.appendChild(img); this.titleImgs.set(m.id, img); img._w = -1; img._p = "";
      }
      const width = d.w * k;
      if (Math.abs((img._w ?? -1) - width) > 0.25) { img._w = width; img.style.width = width + "px"; }
      const pos = `translate3d(${Math.round(left + m.x * k - width / 2)}px, ${Math.round(top + m.y * k - width / d.ratio)}px, 0)`;
      if (img._p !== pos) { img._p = pos; img.style.transform = pos; }
      seen.add(m.id);
    }
    for (const [id, img] of this.titleImgs) if (!seen.has(id)) { img.remove(); this.titleImgs.delete(id); }
  }

  hideTitles() {
    for (const [id, img] of this.titleImgs) { img.remove(); this.titleImgs.delete(id); }
  }
}

const BOSS_CALL = {
  cleave: ["휩쓸기", "뒤로 돌아가요"], slam: ["내려찍기", "멀리 떨어져요"], ring: ["고리 폭발", "보스에게 바짝 붙어요"],
  rain: ["낙하 공격", "빨간 원 밖으로"], barrage: ["마력탄 난사", "멀리 떨어져서 선 사이 틈으로"], beam: ["회전 광선", "분홍 부채꼴 밖으로"],
  charge: ["돌진", "빨간 줄 옆으로"], aimed: ["조준 사격", "옆으로 움직여요"], pools: ["독 장판", "장판 밟지 마요"],
  pull: ["끌어당기기", "반대로 버텨요"], summon: ["소환", "졸개부터 처리"],
  chase: ["추적 폭격", "멈추지 말고 계속 움직여요"], cross: ["십자 베기", "선 사이 대각선으로, 곧 X자"], donut: ["안팎 폭발", "밖으로 피했다가 다시 안으로"],
  spiral: ["나선 탄막", "탄 사이 틈을 따라 돌아요"], lanes: ["줄 공격", "비어 있는 줄로"],
  safespot: ["심연 붕괴", "빛나는 원 안으로 뛰어요!"], grid: ["격자 낙뢰", "빈 칸으로 — 곧 반대 줄, 그다음 세로줄"],
  multicharge: ["연속 돌진", "매번 다시 조준해요, 옆으로 계속"], walk: ["행진 폭발", "줄 옆으로 비켜요 (두 번 와요)"],
  nova: ["파도 고리", "첫 고리가 터지면 안쪽으로 파고들어요"],
};
