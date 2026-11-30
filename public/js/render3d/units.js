// 3D 유닛: 2D 렌더러의 캐릭터 그리기(drawDT)를 그대로 오프스크린 캔버스에 그려 텍스처로 쓴다.
//  → 2D 모드와 생김새·애니메이션·무기 자세가 완전히 같고, 판정·상태 값도 같은 것을 읽는다.
//  → 같은 모습(몸·자세·방향)은 텍스처를 공유하므로 몬스터가 많아도 업로드가 적다.
import {
  Mesh, MeshStandardMaterial, PlaneGeometry, CanvasTexture, SRGBColorSpace, NearestFilter,
  Color, Sprite, SpriteMaterial, AdditiveBlending, Group, DoubleSide, MeshBasicMaterial,
  CapsuleGeometry, SphereGeometry,
} from "/vendor/three/three.module.js";
import { G, dtLookFor, drawDT, dtReady, baked_, bakedFrame, ANIM_TIME } from "./app.js";
import { MONSTERS, BOSSES } from "/shared/zones.js";
import { softShadow, glowSprite } from "./textures.js";

const PX = 32;                 // 1타일 = 32px = 1유닛
const CW = 144, CH = 176;      // 유닛 텍스처 크기(px). 발 위치는 (72, 156)
const FOOT_X = 72, FOOT_Y = 156;
const CACHE_MAX = 220;
// 한 프레임에 새 자세 그림을 굽는 데 쓸 시간(ms). 넘으면 그 유닛은 이번 프레임만 직전 그림을 쓰고 다음 프레임에 굽는다.
// (여럿이 동시에 새 자세가 되는 순간 프레임이 튀지 않게 — 첫 등장 그림은 항상 바로 굽는다)
const BAKE_MS = 3;

/** 텍스처 캐시: 키가 같으면 같은 캔버스/텍스처를 재사용 */
const texCache = new Map();

function texFor(key, draw) {
  let e = texCache.get(key);
  if (e) {
    // 최근에 쓴 것을 뒤로 보낸다 (LRU) → 지금 화면에 있는 그림이 밀려나 다시 굽는 일을 줄인다
    texCache.delete(key); texCache.set(key, e);
    return e;
  }
  const cv = document.createElement("canvas");
  cv.width = CW; cv.height = CH;
  // 굽자마자 픽셀을 읽으므로 CPU 캔버스로 만든다 (GPU 캔버스면 읽을 때마다 GPU와 동기화돼 멈칫한다)
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  draw(g, cv);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = NearestFilter;
  tex.minFilter = NearestFilter;
  tex.generateMipmaps = false;
  // 실제로 그려진 영역만 잘라 쓴다 → 빈 여백 때문에 캐릭터가 작게 보이지 않는다.
  let x0 = 0, y0 = 0, w = CW, h = CH;
  // 그림의 평균색 → 3D 몸통 색으로 쓴다 (뒤·옆에서 봐도 같은 색 덩어리가 보이게)
  let avg = [0.55, 0.55, 0.6];
  try {
    // 한 번만 읽어서 잘라낼 영역과 평균색을 같이 구한다
    const d = g.getImageData(0, 0, CW, CH).data;
    let minX = CW, minY = CH, maxX = -1, maxY = -1;
    let r = 0, gg = 0, b2 = 0, n = 0;
    for (let y = 0; y < CH; y++) {
      const row = y * CW * 4;
      for (let x = 0; x < CW; x++) {
        const i = row + x * 4, a = d[i + 3];
        if (a > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (a >= 120) { r += d[i]; gg += d[i + 1]; b2 += d[i + 2]; n++; }
        }
      }
    }
    if (maxX >= 0 && maxY >= 0) {
      // 아래쪽 여유를 1px 남겨 발밑이 잘리지 않게
      x0 = minX; y0 = minY; w = Math.max(1, maxX - minX + 1); h = Math.max(1, Math.min(CH - minY, maxY - minY + 2));
    }
    if (n) avg = [r / n / 255, gg / n / 255, b2 / n / 255];
  } catch { /* getImageData 불가 시 전체 사용 */ }
  tex.repeat.set(w / CW, h / CH);
  tex.offset.set(x0 / CW, 1 - (y0 + h) / CH);
  tex.needsUpdate = true;
  e = { tex, aspect: w / h, cw: w, ch: h, topPad: y0, avg };
  texCache.set(key, e);
  // 가장 오래 안 쓴 것부터 버린다 (Map은 넣은/다시 넣은 순서를 지킨다)
  while (texCache.size > CACHE_MAX) {
    const old = texCache.keys().next().value;
    texCache.get(old)?.tex.dispose();
    texCache.delete(old);
  }
  return e;
}
export function clearUnitTextures() {
  for (const e of texCache.values()) e.tex.dispose();
  texCache.clear();
}

const GEO = new PlaneGeometry(1, 1);
// 아래쪽 변이 원점에 오도록 이동 → 지면에 세우기 쉽게
GEO.translate(0, 0.5, 0);
const SHADOW_GEO = new PlaneGeometry(1, 1);
// 높이 1, 지름 1인 캡슐 (아래 변이 원점) — 유닛 몸통
const CAP_GEO = new CapsuleGeometry(0.5, 1, 3, 10);
CAP_GEO.translate(0, 0.5, 0);
// 머리: 몸통 위에 얹는 공 (뒤에서 볼 때 실루엣이 사람/짐승처럼 보이게)
const HEAD_GEO = new SphereGeometry(0.5, 10, 8);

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
      this.root.remove(u.group);
      this.root.remove(u.shadow);
      this.root.remove(u.glow);
      u.mesh.material.dispose();
      u.bmat.dispose();
      u.shadow.material.dispose();
      u.glow.material.dispose();
    }
    this.map.clear();
    this.onScreen.length = 0;
  }

  entry(id) {
    let u = this.map.get(id);
    if (u) return u;
    // 몬스터·캐릭터를 '종이 한 장'이 아니라 여러 겹으로 세운다.
    //  → 정면은 또렷하게, 옆·뒤에서는 다른 겹이 보여 두께가 생긴다(뒤에서 봐도 납작하지 않음).
    const mat = new MeshStandardMaterial({
      transparent: true, alphaTest: 0.28, side: DoubleSide, roughness: 0.95, metalness: 0,
      depthWrite: true, color: new Color(0xffffff),
    });
    const group = new Group();
    group.frustumCulled = true;
    const mesh = new Mesh(GEO, mat);
    mesh.renderOrder = 3;
    group.add(mesh);
    // 스프라이트 뒤에 실제 3D 몸통(캡슐)을 세운다 → 뒤·옆에서 봐도 납작하지 않고 볼륨이 보인다.
    const bmat = new MeshStandardMaterial({ color: new Color(0.6, 0.6, 0.65), roughness: 0.9, metalness: 0, flatShading: true });
    const body = new Mesh(CAP_GEO, bmat);
    body.renderOrder = 2;
    group.add(body);
    const head = new Mesh(HEAD_GEO, bmat);
    head.renderOrder = 2;
    group.add(head);
    this.root.add(group);

    const sm = new Mesh(SHADOW_GEO, new MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false, opacity: 0.8 }));
    sm.rotation.x = -Math.PI / 2;
    sm.renderOrder = 2;
    this.root.add(sm);

    const gl = new Sprite(new SpriteMaterial({ map: glowSprite("#ff9a30"), transparent: true, blending: AdditiveBlending, depthWrite: false, opacity: 0 }));
    gl.renderOrder = 4;
    this.root.add(gl);

    u = { mesh, group, mat, body, head, bmat, shadow: sm, glow: gl, key: "", lift: 0, w: 1, h: 1, back: 0 };
    this.map.set(id, u);
    return u;
  }

  hide(id) {
    const u = this.map.get(id);
    if (!u) return;
    u.mesh.visible = false;
    u.body.visible = false;
    u.head.visible = false;
    u.shadow.visible = false;
    u.glow.visible = false;
  }

  update(t, dt, camYaw, camera = null) {
    this.onScreen.length = 0;
    const camPos = camera?.position ?? { x: 0, y: 0, z: 0 };
    const dbg = (this.dbg = { total: 0, dev: 0, gone: 0, noBake: 0, noLook: 0, noTex: 0, drawn: 0, mon: 0 });
    if (!dtReady()) {
      for (const id of this.map.keys()) this.hide(id);
      return;
    }
    const alive = new Set();
    const bakeT0 = performance.now();
    let bakes = 0;
    /** 굽기 예산 안이면 구워서, 넘었으면 직전 그림을 돌려준다 */
    const bake = (key, draw, prev) => {
      if (!texCache.has(key)) {
        if (prev && bakes > 0 && performance.now() - bakeT0 > BAKE_MS) return prev;
        bakes++;
      }
      return texFor(key, draw);
    };
    for (const e of G.ents.values()) {
      dbg.total++;
      if (e.k === "m" || e.k === "b") dbg.mon++;
      const info = e.info ?? {};
      if (e.k === "d") { dbg.dev++; continue; }                       // 장치류는 3D 소품으로 그린다
      if (e.dead && e.k !== "p" && t - (e.diedAt ?? 0) > 0.5) { dbg.gone++; this.hide(e.id); continue; }

      const p = poseOf(e, t);
      let texEntry = null, lift = 0;
      const prevTex = this.map.get(e.id)?.lastTex ?? null;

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
          texEntry = bake("c:" + def.look.critter + "|" + (pal?.join(",") ?? "") + "|" + fi + "|" + p.hurt, (g) => {
            g.clearRect(0, 0, CW, CH);
            g.imageSmoothingEnabled = false;
            g.drawImage(b.frames[fi], FOOT_X - b.ox * scale, FOOT_Y - b.oy * scale, b.w * scale, b.h * scale);
            if (p.hurt) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(255,255,255,0.75)"; g.fillRect(0, 0, CW, CH); g.globalCompositeOperation = "source-over"; }
          }, prevTex);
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
        const key = [L.body, L.tint ?? "", L.scale, L.hero ? (info.w ?? "") + "|" + (info.o ?? "") + "|" + (info.c ?? "") + "|" + (info.c2 ?? "") + "|" + (L.usKey ?? "") : "",
          p.animName, p.hurt ? 1 : 0, p.flip ? 1 : 0, p.yaw, Math.round(animP * 8), p.moving ? 1 : 0, aimQ].join(",");
        texEntry = bake(key, (g) => {
          g.clearRect(0, 0, CW, CH);
          const st = {
            moving: p.moving, hurt: p.hurt, flip: p.flip, aim: aimQ, t,
            anim: e.anim && animP > 0 ? { name: p.animName, p: animP } : null,
            glow: info.el ? 0.14 : 0,
          };
          drawDT(g, e, L, FOOT_X, FOOT_Y, st);
        }, prevTex);
      }
      if (!texEntry) { dbg.noTex++; this.hide(e.id); continue; }

      alive.add(e.id);
      dbg.drawn++;
      const u = this.entry(e.id);
      u.lastTex = texEntry;
      u.mesh.visible = true;
      u.shadow.visible = true;
      // 잘라낸 그림 영역 기준으로 크기를 잡는다 (캐릭터가 화면에서 충분히 크게)
      // 크리처는 구울 때 def.look.scale을 이미 적용했으므로 배율을 중복 적용하지 않는다
      const sc = (e.k === "b" ? 1.25 : 1.15) / PX;
      const w = texEntry.cw * sc, h = texEntry.ch * sc;
      u.mesh.scale.set(w, h, 1);
      u.shadow.scale.set(Math.max(0.6, (e.k === "b" ? 2.4 : 1.05)), Math.max(0.4, (e.k === "b" ? 1.5 : 0.62)), 1);
      if (u.mat.map !== texEntry.tex) {
        // 그림만 바꿀 때는 셰이더가 같으므로 재질을 다시 컴파일할 필요가 없다 (없던 그림이 생길 때만)
        if (!u.mat.map) u.mat.needsUpdate = true;
        u.mat.map = texEntry.tex;
        // 몸통 색도 그림 평균색으로
        const a = texEntry.avg ?? [0.6, 0.6, 0.65];
        u.bmat.color.setRGB(a[0], a[1], a[2]);
      }

      const x = (e.rx ?? 0) / PX, z = (e.ry ?? 0) / PX;
      const dead = e.dead && e.k === "p";
      // 지오메트리 아래변이 원점이므로 발 위치는 곧 y=0 (+ 공중 높이)
      u.mesh.position.set(x, lift, z);
      u.mesh.rotation.y = camYaw;
      // ── 뒤에서 볼 때: 2D 그림은 앞모습뿐이라 뒤통수를 보여 줄 수 없다.
      //   그래서 '보는 방향'과 '캐릭터가 보는 방향'이 반대일수록 그림을 흐리고 3D 몸통을 앞세운다.
      //   (앞에서 보면 지금까지처럼 그림 그대로, 뒤로 돌면 입체 몸통이 보인다)
      const fwd = p.aim;                                   // 캐릭터가 보는 방향(월드)
      const toCamX = (camPos.x - x), toCamZ = (camPos.z - z);
      const len = Math.hypot(toCamX, toCamZ) || 1;
      const dot = (Math.cos(fwd) * toCamX + Math.sin(fwd) * toCamZ) / len;
      const targetBack = Math.max(0, Math.min(1, (-dot - 0.15) / 0.55));
      u.back += (targetBack - u.back) * Math.min(1, dt * 8);   // 부드럽게
      const back = u.back;
      u.body.visible = u.mesh.visible;
      u.body.position.set(x + Math.sin(camYaw) * 0.1, lift, z + Math.cos(camYaw) * 0.1);
      u.body.rotation.y = camYaw;
      // 뒤에서 볼수록 몸통을 키워 그림 대신 실루엣을 맡긴다
      const bw = w * (0.46 + back * 0.3), bh = h * (0.5 + back * 0.24);
      u.body.scale.set(bw, bh, bw * 0.72);
      u.head.visible = u.mesh.visible;
      u.head.position.set(x + Math.sin(camYaw) * 0.06, lift + h * 0.68, z + Math.cos(camYaw) * 0.06);
      u.head.scale.setScalar(Math.max(0.14, w * (0.42 + back * 0.22)));
      if (dead) { u.mesh.rotation.z = -Math.PI / 2; u.mesh.position.y += 0.35; } else u.mesh.rotation.z = 0;
      // 뒤에서 볼수록 그림은 어둡게(그늘진 등)·살짝 비치게, 몸통은 또렷하게
      u.mat.opacity = (dead ? 0.55 : 1) * (1 - back * 0.7);
      u.mat.color.setScalar(1 - back * 0.45);
      u.bmat.opacity = dead ? 0.55 : Math.min(1, 0.6 + back * 0.4);
      u.bmat.transparent = u.bmat.opacity < 0.995;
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
