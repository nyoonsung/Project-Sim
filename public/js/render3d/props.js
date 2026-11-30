// 소품을 3D 바닥 위에 세운다.
//  → 2D 렌더러가 쓰는 것과 '같은 스프라이트'(dt2 프레임)를 그대로 텍스처로 써서 모양이 2D와 정확히 같다.
//  → 상자·해골·플라스크·보상 상자·가시 함정·마을 소품(나무·노점·배 등)처럼 3D 도형으로 만들기 애매한 것을 담당.
//  → 바닥 장식(뼈·이끼·균열·용암…)은 눕혀서 데칼로 깐다.
import {
  Mesh, MeshStandardMaterial, PlaneGeometry, CanvasTexture, SRGBColorSpace, NearestFilter,
  MeshBasicMaterial, Group, DoubleSide, Sprite, SpriteMaterial, AdditiveBlending,
  InstancedMesh, Object3D,
} from "/vendor/three/three.module.js";
import { DECAL_Y, SHADOW_Y } from "./layers.js";
import { G, dtFrame } from "./app.js";
import { glowSprite, softShadow } from "./textures.js";

const CW = 96, CH = 128;      // 소품 텍스처 크기(px). 발 위치 (48, 116)
const FOOT_X = 48, FOOT_Y = 116;
const CACHE_MAX = 140;

const texCache = new Map(), order = [];

/** 캔버스에 그린 그림을 텍스처로 (투명 여백은 잘라 씀) */
function texFor(key, paint) {
  let e = texCache.get(key);
  if (e) return e;
  const cv = document.createElement("canvas");
  cv.width = CW; cv.height = CH;
  // 굽자마자 픽셀을 읽으므로 CPU 캔버스로 (GPU 캔버스면 읽을 때 GPU와 동기화돼 멈칫한다)
  const g = cv.getContext("2d", { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  paint(g);
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.magFilter = NearestFilter;
  tex.minFilter = NearestFilter;
  tex.generateMipmaps = false;
  let x0 = 0, y0 = 0, w = CW, h = CH;
  try {
    const d = g.getImageData(0, 0, CW, CH).data;
    let minX = CW, minY = CH, maxX = -1, maxY = -1;
    for (let y = 0; y < CH; y++) {
      for (let x = 0; x < CW; x++) {
        if (d[(y * CW + x) * 4 + 3] > 8) {
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX >= 0) {
      x0 = minX; y0 = minY;
      w = Math.max(1, maxX - minX + 1);
      h = Math.max(1, Math.min(CH - minY, maxY - minY + 2));
    }
  } catch { /* getImageData 불가 시 전체 사용 */ }
  tex.repeat.set(w / CW, h / CH);
  tex.offset.set(x0 / CW, 1 - (y0 + h) / CH);
  tex.needsUpdate = true;
  e = { tex, cw: w, ch: h };
  texCache.set(key, e);
  order.push(key);
  while (order.length > CACHE_MAX) {
    const k = order.shift();
    const o = texCache.get(k);
    if (o) { o.tex.dispose(); texCache.delete(k); }
  }
  return e;
}

export function clearPropTextures() {
  for (const e of texCache.values()) e.tex.dispose();
  texCache.clear(); order.length = 0;
}

const GEO = new PlaneGeometry(1, 1);
GEO.translate(0, 0.5, 0);          // 아래 변이 원점 → 지면에 세우기 쉽게
const FLAT_GEO = new PlaneGeometry(1, 1); // 데칼용(가운데 원점)

/** 3D가 직접 그리는 소품 (오버레이에서 건너뛸 목록) */
const BILLBOARD_KINDS = new Set([
  "dprop", "chest", "spikes",        // 던전
  "prop", "bench", "planter", "stall", "boat", "pier", "watermill", "ripple", // 마을
]);
export const drawnBy3D = (o) => BILLBOARD_KINDS.has(o.kind) || o.kind === "deco";

const SHADOW = { chest: [1.6, 0.6], spikes: [1.2, 0.5] };

export class Props3D {
  constructor(scene) {
    this.root = new Group();
    scene.add(this.root);
    this.batches = [];        // 인스턴스 묶음
    this.shadowMeshes = [];
    this.glows = [];
    this.decals = [];
    this.items = [];          // 호환용(개수 확인)
    this.mapKey = "";
    this._m = new Object3D();
  }

  /** 지도가 바뀌면 기존 소품을 모두 지우고 새로 만든다 */
  build(G) {
    const key = [
      G.kind, G.zone?.name ?? "", G.dungeon ?? 0,
      G.map?.w ?? 0, G.map?.h ?? 0, (G.objects ?? []).length,
    ].join("|");
    if (key === this.mapKey) return;
    this.mapKey = key;
    this.clear();
    const accent = G.zone?.accent ?? "#8a6aff";

    // 같은 그림·같은 크기의 소품은 InstancedMesh 하나로 묶는다 (마을 소품 150개 → draw call 몇 개)
    const batches = new Map();
    const glows = [];
    for (const o of G.objects ?? []) {
      const x = o.x / 32, z = o.y / 32;
      if (o.kind === "deco") { this.addDecal(o, x, z); continue; }
      if (!BILLBOARD_KINDS.has(o.kind)) continue;
      const def = propSprite(o, G);
      if (!def) continue;
      const entry = texFor(def.key + "|" + (def.scale ?? 1), (g) => drawSprite(g, def));
      const sc = (def.scale ?? 1) / 32;
      // 가시 함정처럼 매 프레임 그림이 바뀌는 것은 개별 메쉬로
      const dynamic = def.key.startsWith("sp:") || def.key.startsWith("ch:");
      const bk = dynamic ? "dyn:" + def.key + ":" + batches.size : "b:" + def.key + "|" + entry.cw + "x" + entry.ch + "|" + (def.flat ? 1 : 0);
      let b = batches.get(bk);
      if (!b) {
        const mat = new MeshStandardMaterial({ map: entry.tex, transparent: true, alphaTest: 0.25, side: DoubleSide, roughness: 0.95, metalness: 0, depthWrite: !def.flat });
        b = { mat, entry, key: def.key, sc, flat: !!def.flat, list: [], dynamic };
        batches.set(bk, b);
      }
      b.list.push({ o, x, z, def });
      if (o.kind === "chest" || String(o.s ?? "").startsWith("flask")) glows.push({ o, x, z });
    }

    const dummy = new Object3D();
    for (const [, b] of batches) {
      const n = b.list.length;
      const mesh = new InstancedMesh(GEO, b.mat, n);
      mesh.frustumCulled = false;
      mesh.renderOrder = 3;
      b.list.forEach((e, i) => {
        const sw = b.entry.cw * b.sc, sh = b.entry.ch * b.sc;
        dummy.position.set(e.x, b.flat ? DECAL_Y : 0, e.z);
        dummy.rotation.set(b.flat ? -Math.PI / 2 : 0, 0, 0);
        dummy.scale.set(sw, sh, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      this.root.add(mesh);
      this.batches.push({ mesh, mat: b.mat, list: b.list, flat: b.flat, sc: b.sc, entry: b.entry, key: b.key, dynamic: b.dynamic });
    }

    // 그림자: 크기별로 묶어 한 번에
    const shadows = new Map();
    for (const b of batches.values()) for (const e of b.list) {
      const [sw, sd] = SHADOW[e.o.kind === "dprop" ? e.o.s : e.o.kind] ?? [0.9, 0.42];
      const k = sw + "x" + sd;
      if (!shadows.has(k)) shadows.set(k, []);
      shadows.get(k).push(e);
    }
    for (const [k, list] of shadows) {
      const [sw, sd] = k.split("x").map(Number);
      const mat = new MeshBasicMaterial({ map: softShadow(), transparent: true, depthWrite: false, opacity: 0.5 });
      const im = new InstancedMesh(FLAT_GEO, mat, list.length);
      im.frustumCulled = false;
      im.renderOrder = 2;
      list.forEach((e, i) => {
        dummy.position.set(e.x, SHADOW_Y, e.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.scale.set(sw, sd, 1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      });
      im.instanceMatrix.needsUpdate = true;
      this.root.add(im);
      this.shadowMeshes.push(im);
    }
    this.items = [...batches.values()].flatMap((b) => b.list);
    for (const g of glows) {
      const col = g.o.kind === "chest" ? "#ffd35a" : accent;
      const sp = new Sprite(new SpriteMaterial({ map: glowSprite(col), transparent: true, opacity: 0.35, blending: AdditiveBlending, depthWrite: false }));
      sp.position.set(g.x, g.o.kind === "chest" ? 0.55 : 0.4, g.z);
      sp.scale.set(g.o.kind === "chest" ? 2.0 : 1.2, g.o.kind === "chest" ? 1.8 : 1.1, 1);
      this.root.add(sp);
      this.glows.push(sp);
    }
  }

  addDecal(o, x, z) {
    const key = "deco:" + o.deco + ":" + (o.v ?? 0);
    const { tex, cw, ch } = texFor(key, (g) => drawDeco(g, o, FOOT_X, FOOT_Y));
    const mesh = new Mesh(FLAT_GEO, new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.9, side: DoubleSide }));
    mesh.rotation.x = -Math.PI / 2;
    const k = 2 / 32;                         // 16px 그림 → 2배(32px) → 월드 단위
    mesh.scale.set(cw * k, ch * k, 1);
    mesh.position.set(x, DECAL_Y, z);
    mesh.renderOrder = 1;
    this.root.add(mesh);
    this.decals.push(mesh);
  }

  clear() {
    for (const b of this.batches) { this.root.remove(b.mesh); b.mesh.dispose(); b.mat.dispose(); }
    for (const s of this.shadowMeshes) { this.root.remove(s); s.dispose(); s.material.dispose(); }
    for (const g of this.glows) { this.root.remove(g); g.material.dispose(); }
    for (const d of this.decals) { this.root.remove(d); d.material.dispose(); }
    this.batches.length = 0;
    this.shadowMeshes.length = 0;
    this.glows.length = 0;
    this.decals.length = 0;
    this.items.length = 0;
  }

  /**
   * 예고 가림 판정용: 소품이 화면에서 차지하는 사각형과 카메라 거리를 모은다.
   *  소품은 항상 카메라를 보는 빌보드(평면)이므로, 발 위치와 윗변을 투영하면 화면 사각형이 나온다.
   *  호출은 렌더러가 프레임마다 한 번 (예고가 있을 때만).
   */
  screenBoxes(project, camPos) {
    const out = this._boxes ??= [];
    out.length = 0;
    const cx = camPos.x * 32, cz = camPos.z * 32;
    for (const b of this.batches) {
      if (!b.entry || b.flat) continue;              // 눕힌 데칼·가시 함정은 가리지 않는다
      const sw = b.entry.cw * b.sc, sh = b.entry.ch * b.sc;
      for (const e of b.list) {
        // 카메라에서 멀리 있는 소품은 예고를 가릴 일이 없다 (마을 소품 150개 대비)
        if (Math.hypot(e.x * 32 - cx, e.z * 32 - cz) > 1400) continue;
        const foot = project(e.x * 32, e.z * 32, 0, { x: 0, y: 0, s: 1 });
        const top = project(e.x * 32, e.z * 32, sh, { x: 0, y: 0, s: 1 });
        if (!foot.s || !top.s) continue;
        // 화면 세로 길이 / 월드 세로 길이 = 이 깊이의 화면 배율 → 가로도 같은 배율로 늘어난다
        const scale = Math.abs(foot.y - top.y) / Math.max(0.001, sh);
        const w = Math.max(4, (sw * scale) / 2);
        out.push({
          x0: foot.x - w, x1: foot.x + w,
          y0: Math.min(top.y, foot.y), y1: Math.max(top.y, foot.y),
          dist: Math.hypot(e.x * 32 - cx, e.z * 32 - cz),
        });
      }
    }
    return out;
  }

  update(t, camYaw) {
    const m = this._m;
    for (const b of this.batches) {
      if (!b.entry) continue;                        // 텍스처가 없으면 그리지 않는다
      // 가시 함정처럼 그림이 매 순간 바뀌는 묶음은 텍스처를 다시 굽는다
      if (b.dynamic) {
        const def = propSprite(b.list[0].o, G, t);
        if (!def) { b.mesh.visible = false; continue; }
        b.mesh.visible = true;
        if (def.key !== b.key) {
          b.entry = texFor(def.key + "|" + (def.scale ?? 1), (g) => drawSprite(g, def));
          b.key = def.key;
          b.sc = (def.scale ?? 1) / 32;
          if (!b.mat.map) b.mat.needsUpdate = true;
          b.mat.map = b.entry.tex;
        }
      }
      const sw = b.entry.cw * b.sc, sh = b.entry.ch * b.sc;
      b.list.forEach((e, i) => {
        m.position.set(e.x, b.flat ? DECAL_Y : 0, e.z);
        m.rotation.set(b.flat ? -Math.PI / 2 : 0, b.flat ? 0 : camYaw, 0);
        m.scale.set(sw, sh, 1);
        m.updateMatrix();
        b.mesh.setMatrixAt(i, m.matrix);
      });
      b.mesh.instanceMatrix.needsUpdate = true;
    }
    for (const g of this.glows) g.material.opacity = 0.28 + Math.sin(t * 3 + g.position.x * 32) * 0.1;
  }

  dispose() { this.clear(); }
}

/** 2D와 같은 스프라이트 이름을 고른다 (그림이 없으면 null) */
function propSprite(o, G, t = 0) {
  const f = (name) => (dtFrame(name) ? name : null);
  switch (o.kind) {
    case "spikes": {
      const st = G.spikes?.[o.phase] ?? 0;
      let n = 0;
      if (st === 1) n = Math.sin(t * 30) > 0 ? 1 : 0;   // 경고: 깜빡임
      else if (st === 2) n = 3;                          // 발동
      return { name: `floor_spikes_anim_f${n}`, key: "sp:" + n + ":" + st, scale: 2, flat: true, glow: false };
    }
    case "chest": {
      const open = G.chestOpened?.has(o.id);
      return { name: open ? "chest_full_open_anim_f2" : "chest_full_open_anim_f0", key: "ch:" + (open ? 1 : 0), scale: 1, glow: !open };
    }
    case "dprop": {
      const name = o.s === "chest" ? "chest_empty_open_anim_f0" : o.s;
      const got = f(name);
      if (!got) return null;
      return { name: got, key: "dp:" + name, scale: 1, glow: false };
    }
    case "sign": return { name: f("t:signboard"), key: "sg", scale: 2, glow: false };
    // ── 마을 소품: town 아틀라스("t:" 접두어), 2D와 같은 2배
    default: {
      if (o.kind !== "prop") return null;
      const name = f("t:" + o.s);
      if (!name) return null;
      return { name, key: "t:" + o.s + (o.tint ?? ""), scale: 2, glow: false };
    }
  }
}

/** 가시 함정의 현재 단계 (서버 값 그대로: 0 대기, 1 경고, 2 발동) */
function spikePhase() { return 0; }

/** 고른 프레임을 발밑 기준으로 그린다 (2D drawFoot와 같은 규칙: 16px → scale배) */
function drawSprite(g, def) {
  g.clearRect(0, 0, CW, CH);
  g.imageSmoothingEnabled = false;
  const ch = dtFrame(def.name);
  if (!ch) return;
  const s = def.scale ?? 2;
  const w = ch.width * s, h = ch.height * s;
  g.drawImage(ch, Math.round(FOOT_X - w / 2), Math.round(FOOT_Y - h), w, h);
  if (def.key.startsWith("sp:") && def.key.includes(":1")) {
    g.strokeStyle = "rgba(255,70,50,0.8)";
    g.lineWidth = 1;
    g.strokeRect(FOOT_X - 16, FOOT_Y - 32, 32, 32);
  }
}

/** 바닥 장식: 2D tiles.js의 drawDeco와 같은 모양 (16px 기준 → 2배) */
function drawDeco(g, o, x, y) {
  g.clearRect(0, 0, CW, CH);
  const v = o.v ?? 0;
  const accent = G.zone?.accent ?? "#8a6aff";
  const shade = (c, k) => {
    const n = parseInt(c.slice(1), 16);
    const r = Math.round(((n >> 16) & 255) * k), gg = Math.round(((n >> 8) & 255) * k), b = Math.round((n & 255) * k);
    return `rgb(${r},${gg},${b})`;
  };
  const px = (dx, dy, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x + dx), Math.round(y + dy), w, h); };
  // 지면 위 장식이므로 발 위치보다 살짝 위에서 그림
  const yy = y - 2;
  switch (o.deco) {
    case "bones": px(-5, yy, "#e8e0c8", 10, 2); px(-6, yy - 1, "#e8e0c8", 2, 4); px(4, yy - 1, "#e8e0c8", 2, 4); if (v % 2) { px(2, yy - 5, "#e8e0c8", 5, 4); px(3, yy - 4, "#222", 1, 1); px(5, yy - 4, "#222", 1, 1); } break;
    case "moss": for (let k = 0; k < 9; k++) px(Math.cos(k) * 6, yy + Math.sin(k * 1.7) * 3, k % 2 ? "#5a8a3a" : "#3e6a2a", 2, 1); break;
    case "crack": for (let k = 0; k < 10; k++) px(k - 5, yy + Math.round(Math.sin(k * 0.9 + v) * 2), "rgba(0,0,0,0.45)"); break;
    case "crate": px(-7, yy - 12, "#3a2410", 14, 13); px(-6, yy - 11, "#8a5a2a", 12, 11); px(-6, yy - 6, "#5a3a1a", 12, 1); px(-1, yy - 11, "#5a3a1a", 1, 11); break;
    case "mushroom": px(-1, yy - 3, "#e8dcc8", 2, 4); px(-4, yy - 6, "#c03040", 8, 3); px(-3, yy - 7, "#d84050", 6, 1); px(-2, yy - 6, "#fff", 1, 1); break;
    case "puddle": px(-7, yy - 1, "#2a4a3a", 14, 3); px(-5, yy - 2, "#3a6a50", 10, 1); break;
    case "lava": px(-8, yy - 2, "#5a1408", 16, 5); px(-6, yy - 1, "#e04010", 12, 3); px(-3, yy, "#ffd060", 5, 1); break;
    case "anvil": px(-7, yy - 8, "#2a2a30", 14, 3); px(-3, yy - 5, "#3a3a44", 6, 4); px(-6, yy - 1, "#2a2a30", 12, 2); break;
    case "ice": px(-4, yy - 6, "#a8e0ff", 3, 7); px(0, yy - 9, "#d8f4ff", 3, 10); px(3, yy - 4, "#80c0e8", 2, 5); break;
    case "banner": px(-1, yy - 24, "#3a2a1a", 2, 24); px(1, yy - 23, accent, 8, 12); break;
    case "rune": g.strokeStyle = shade(accent, 0.8); g.globalAlpha = 0.5; g.beginPath(); g.arc(x, yy, 9, 0, Math.PI * 2); g.stroke(); px(-4, yy - 1, accent, 8, 1); px(-1, yy - 4, accent, 1, 8); g.globalAlpha = 1; break;
    case "gear": g.fillStyle = "#6a5a40"; g.beginPath(); g.arc(x, yy, 7, 0, Math.PI * 2); g.fill(); for (let k = 0; k < 8; k++) px(Math.cos(k * 0.785) * 8 - 1, yy + Math.sin(k * 0.785) * 8 - 1, "#6a5a40", 3, 3); break;
    case "pipe": px(-12, yy - 4, "#5a5a62", 24, 6); px(-12, yy - 4, "#8a8a92", 24, 1); break;
    case "candle": px(-1, yy - 6, "#f0e8d0", 3, 6); px(0, yy - 8, "#ffd060", 1, 2); break;
    case "flower": { const c = ["#ff6a8a", "#ffd84a", "#a080ff", "#ffffff"][v % 4]; px(0, yy, "#3a6a2a", 1, 3); px(-1, yy - 1, c, 3, 1); px(0, yy - 2, c, 1, 3); break; }
    case "rock": px(-4, yy - 3, "#7a7068", 8, 4); px(-3, yy - 4, "#9a908a", 5, 1); break;
    default: break;
  }
}
