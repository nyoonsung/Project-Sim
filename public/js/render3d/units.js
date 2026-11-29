// 3D 유닛: 2D 렌더러의 캐릭터 그리기(drawDT)를 그대로 오프스크린 캔버스에 그려 텍스처로 쓴다.
//  → 2D 모드와 생김새·애니메이션·무기 자세가 완전히 같고, 판정·상태 값도 같은 것을 읽는다.
//  → 같은 모습(몸·자세·방향)은 텍스처를 공유하므로 몬스터가 많아도 업로드가 적다.
import {
  Mesh, MeshStandardMaterial, PlaneGeometry, CanvasTexture, SRGBColorSpace, NearestFilter,
  Color, Sprite, SpriteMaterial, AdditiveBlending, Group, DoubleSide, MeshBasicMaterial,
} from "/vendor/three/three.module.js";
import { G, dtLookFor, drawDT, dtReady, baked_, bakedFrame, ANIM_TIME } from "./app.js";
import { MONSTERS, BOSSES } from "/shared/zones.js";
import { softShadow, glowSprite } from "./textures.js";

const PX = 32;                 // 1타일 = 32px = 1유닛
const CW = 144, CH = 176;      // 유닛 텍스처 크기(px). 발 위치는 (72, 156)
const FOOT_X = 72, FOOT_Y = 156;
const CACHE_MAX = 220;

/** 텍스처 캐시: 키가 같으면 같은 캔버스/텍스처를 재사용 */
const texCache = new Map();
const order = [];

function texFor(key, draw) {
  let e = texCache.get(key);
  if (e) return e;
  const cv = document.createElement("canvas");
  cv.width = CW; cv.height = CH;
  const g = cv.getContext("2d");
  g.imageSmoothingEnabled = false;
  draw(g, cv);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = NearestFilter;
  tex.minFilter = NearestFilter;
  tex.generateMipmaps = false;
  // 실제로 그려진 영역만 잘라 쓴다 → 빈 여백 때문에 캐릭터가 작게 보이지 않는다.
  let x0 = 0, y0 = 0, w = CW, h = CH;
  try {
    const d = g.getImageData(0, 0, CW, CH).data;
    let minX = CW, minY = CH, maxX = -1, maxY = -1;
    for (let y = 0; y < CH; y++) {
      const row = y * CW * 4;
      for (let x = 0; x < CW; x++) {
        if (d[row + x * 4 + 3] > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX >= 0 && maxY >= 0) {
      // 아래쪽 여유를 1px 남겨 발밑이 잘리지 않게
      x0 = minX; y0 = minY; w = Math.max(1, maxX - minX + 1); h = Math.max(1, Math.min(CH - minY, maxY - minY + 2));
    }
  } catch { /* getImageData 불가 시 전체 사용 */ }
  tex.repeat.set(w / CW, h / CH);
  tex.offset.set(x0 / CW, 1 - (y0 + h) / CH);
  tex.needsUpdate = true;
  e = { tex, aspect: w / h, cw: w, ch: h, topPad: y0 };
  texCache.set(key, e);
  order.push(key);
  while (order.length > CACHE_MAX) {
    const old = order.shift();
    const o = texCache.get(old);
    if (o) { o.tex.dispose(); texCache.delete(old); }
  }
  return e;
}
export function clearUnitTextures() {
  for (const e of texCache.values()) e.tex.dispose();
  texCache.clear(); order.length = 0;
}

const GEO = new PlaneGeometry(1, 1);
// 아래쪽 변이 원점에 오도록 이동 → 지면에 세우기 쉽게
GEO.translate(0, 0.5, 0);
const SHADOW_GEO = new PlaneGeometry(1, 1);

/** 2D와 같은 규칙으로 이번 프레임의 자세 계산 */
function poseOf(e, t) {
  const info = e.info ?? {};
  const mine = e.id === G.you && !e.dead;
  const moving = mine ? !!e.moving : !!(e.movedAt && t - e.movedAt < 0.15);
  let animName = "idle", frame = 0;
  if (e.anim && t - e.anim.t0 < (ANIM_TIME[e.anim.name] ?? 0.3) * Math.max(1, e.anim.n > 2 ? e.anim.n / 2 : 1)) {
    const d = Math.max(1e-3, (ANIM_TIME[e.anim.name] ?? 0.3) * Math.max(1, e.anim.n > 2 ? e.anim.n / 2 : 1));
    const p = (t - e.anim.t0) / d;
    if (p >= 0 && p < 1) animName = e.anim.name;
  } else if (e.fl & 2) animName = "channel";
  else if (e.fl & 64 || (e.parryUntil && t < e.parryUntil)) animName = "guard";
  else if (moving) animName = "walk";
  const hurt = (e.hurtAt && t - e.hurtAt < 0.09) || (e.dieFlash && t - e.dieFlash < 0.12);
  if (hurt && animName === "idle") animName = "hurt";
  // 방향: 나는 마우스를 봄, 남은 facing
  const a = mine && !e.anim?.lock ? Math.atan2(G.mouse.wy - (e.ry - 16), G.mouse.wx - e.rx) : e.facing ?? 0;
  // 2D와 같은 세로 각도(뒷모습/앞모습) — 3D에서도 그대로 쓴다
  const sn = Math.sin(a);
  const yaw = sn > 0.6 ? 0.6 : sn < -0.6 ? -0.6 : 0;
  return { animName, hurt, aim: a, flip: Math.cos(a) < 0, yaw, moving, frame };
}

export class Units3D {
  constructor(scene) {
    this.scene = scene;
    this.root = new Group();
    scene.add(this.root);
    this.map = new Map();
    this.onScreen = [];
  }

  clear() {
    for (const u of this.map.values()) {
      u.mesh.visible = false;
      this.root.remove(u.mesh);
      this.root.remove(u.shadow);
      this.root.remove(u.glow);
      u.mesh.material.dispose();
      u.shadow.material.dispose();
      u.glow.material.dispose();
    }
    this.map.clear();
    this.onScreen.length = 0;
  }

  entry(id) {
    let u = this.map.get(id);
    if (u) return u;
    const mat = new MeshStandardMaterial({
      transparent: true, alphaTest: 0.28, side: DoubleSide, roughness: 0.95, metalness: 0,
      depthWrite: true, color: new Color(0xffffff),
    });
    const mesh = new Mesh(GEO, mat);
    mesh.frustumCulled = true;
    mesh.renderOrder = 3;
    this.root.add(mesh);

    const sm = new Mesh(SHADOW_GEO, new MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false, opacity: 0.8 }));
    sm.rotation.x = -Math.PI / 2;
    sm.renderOrder = 2;
    this.root.add(sm);

    const gl = new Sprite(new SpriteMaterial({ map: glowSprite("#ff9a30"), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 }));
    gl.renderOrder = 4;
    this.root.add(gl);

    u = { mesh, mat, shadow: sm, glow: gl, key: "", lift: 0, w: 1, h: 1 };
    this.map.set(id, u);
    return u;
  }

  hide(id) {
    const u = this.map.get(id);
    if (!u) return;
    u.mesh.visible = false;
    u.shadow.visible = false;
    u.glow.visible = false;
  }

  update(t, dt, camYaw) {
    this.onScreen.length = 0;
    const dbg = (this.dbg = { total: 0, dev: 0, gone: 0, noBake: 0, noLook: 0, noTex: 0, drawn: 0, mon: 0 });
    if (!dtReady()) {
      for (const id of this.map.keys()) this.hide(id);
      return;
    }
    const alive = new Set();
    for (const e of G.ents.values()) {
      dbg.total++;
      if (e.k === "m" || e.k === "b") dbg.mon++;
      const info = e.info ?? {};
      if (e.k === "d") { dbg.dev++; continue; }                       // 장치류는 3D 소품으로 그린다
      if (e.dead && e.k !== "p" && t - (e.diedAt ?? 0) > 0.5) { dbg.gone++; this.hide(e.id); continue; }

      const p = poseOf(e, t);
      let texEntry = null, lift = 0;

      // ── 크리처(슬라임·박쥐 등): pixelfx 구운 프레임을 그대로 쓴다 (2D와 같은 그림)
      const def = e.k === "m" ? MONSTERS[info.m] : e.k === "b" ? BOSSES[info.b] : null;
      if (def?.look?.critter) {
        const pal = def.look.palette ?? null;
        const b = baked_(def.look.critter, pal);
        const f = b && bakedFrame(b, t + e.id * 0.37);
        if (f) {
          const scale = def.look.scale ?? 1;
          const idx = Math.min(b.frames.length - 1, Math.floor((t + e.id * 0.37) * b.fps));
          const fi = b.loop ? ((idx % b.frames.length) + b.frames.length) % b.frames.length : idx;
          texEntry = texFor("c:" + def.look.critter + "|" + (pal?.join(",") ?? "") + "|" + fi + "|" + p.hurt, (g) => {
            g.clearRect(0, 0, CW, CH);
            g.imageSmoothingEnabled = false;
            g.drawImage(b.frames[fi], FOOT_X - b.ox * scale, FOOT_Y - b.oy * scale, b.w * scale, b.h * scale);
            if (p.hurt) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(255,255,255,0.75)"; g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = "source-over"; }
          });
          lift = def.fly ? 0.18 + Math.sin(t * 3 + e.id) * 0.06 : 0;
        } else {
          // 아직 굽는 중(처음 몇 초): 2D처럼 그림 없이 사라지지 않게 임시 실루엣을 세운다
          dbg.noBake++;
          texEntry = texFor("p:" + def.look.critter, (g) => {
            g.clearRect(0, 0, CW, CH);
            const pl = def.look.palette ?? [];
            g.globalAlpha = 0.7;
            g.fillStyle = pl[Math.min(pl.length - 1, 3)] ?? "#7a7a8a";
            g.beginPath(); g.ellipse(FOOT_X, FOOT_Y - 20, 15, def.fly ? 16 : 21, 0, 0, Math.PI * 2); g.fill();
            g.globalAlpha = 1;
          });
          lift = def.fly ? 0.5 : 0;
        }
      } else {
        const L = dtLookFor(e);
        if (!L) { dbg.noLook++; this.hide(e.id); continue; }
        const animP = e.anim && p.animName !== "idle" ? Math.min(0.99, Math.max(0, (t - e.anim.t0) / Math.max(1e-3, (ANIM_TIME[e.animName] ?? 0.3) * Math.max(1, e.anim.n > 2 ? e.anim.n / 2 : 1)))) : 0;
        const aimQ = Math.round(p.aim / 0.15) * 0.15;
        const key = [L.body, L.tint ?? "", L.scale, L.hero ? (info.w ?? "") + "|" + (info.o ?? "") + "|" + (info.c ?? "") + "|" + (info.c2 ?? "") : "",
          p.animName, p.hurt ? 1 : 0, p.flip ? 1 : 0, p.yaw, Math.round(animP * 8), p.moving ? 1 : 0, aimQ].join(",");
        texEntry = texFor(key, (g) => {
          g.clearRect(0, 0, CW, CH);
          const st = {
            moving: p.moving, hurt: p.hurt, flip: p.flip, aim: aimQ, t,
            anim: e.anim && animP > 0 ? { name: p.animName, p: animP } : null,
            glow: info.el ? 0.14 : 0,
          };
          drawDT(g, e, L, FOOT_X, FOOT_Y, st);
        });
      }
      if (!texEntry) { dbg.noTex++; this.hide(e.id); continue; }

      alive.add(e.id);
      dbg.drawn++;
      const u = this.entry(e.id);
      u.mesh.visible = true;
      u.shadow.visible = true;
      // 잘라낸 그림 영역 기준으로 크기를 잡는다 (캐릭터가 화면에서 충분히 크게)
      // 크리처는 구울 때 def.look.scale을 이미 적용했으므로 배율을 중복 적용하지 않는다
      const sc = (e.k === "b" ? 1.25 : 1.15) / PX;
      const w = texEntry.cw * sc, h = texEntry.ch * sc;
      u.mesh.scale.set(w, h, 1);
      u.shadow.scale.set(Math.max(0.6, (e.k === "b" ? 2.4 : 1.05)), Math.max(0.4, (e.k === "b" ? 1.5 : 0.62)), 1);
      if (u.mat.map !== texEntry.tex) { u.mat.map = texEntry.tex; u.mat.needsUpdate = true; }

      const x = (e.rx ?? 0) / PX, z = (e.ry ?? 0) / PX;
      const dead = e.dead && e.k === "p";
      // 지오메트리 아래변이 원점이므로 발 위치는 곧 y=0 (+ 공중 높이)
      u.mesh.position.set(x, lift, z);
      u.mesh.rotation.y = camYaw;
      if (dead) { u.mesh.rotation.z = -Math.PI / 2; u.mesh.position.y += 0.35; } else u.mesh.rotation.z = 0;
      u.mat.opacity = dead ? 0.55 : 1;
      u.mat.emissive.setHex(p.hurt ? 0x662020 : 0x000000);
      u.mat.emissiveIntensity = p.hurt ? 1 : 0;
      u.shadow.position.set(x, 0.035, z);
      u.shadow.material.opacity = e.dead && e.k !== "p" ? Math.max(0, 0.75 * (1 - (t - (e.diedAt ?? 0)) / 0.5)) : 0.7;
      if (info.el) {
        u.glow.visible = true;
        u.glow.position.set(x, 0.9, z);
        u.glow.scale.set(2.4, 2.2, 1);
        u.glow.material.opacity = 0.3 + Math.sin(t * 6) * 0.12;
      } else u.glow.visible = false;

      this.onScreen.push({ id: e.id, x, z, e });
    }
    for (const [id, u] of this.map) if (!alive.has(id) && u.mesh.visible) this.hide(id);
  }
}
