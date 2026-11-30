// 지면 연출(장판·공격 예고·스킬 바닥 이펙트·투사체·조준 미리보기)을 3D 바닥에 정확히 깔아 주는 모듈.
//
//  2D 시절에는 화면 좌표에 아핀 변환을 걸어 '대충' 눕혔다. 숄더뷰에서는 지면이 비스듬히 보여
//  화면 어디서든 같은 배율이 나오지 않는다 → 예고 범위가 실제 판정과 어긋났다.
//  여기서는 월드 좌표(1px = 월드 1px)로 그린 그림을 카메라 앞 지면 조각에 텍스처로 입힌다.
//  원근은 GPU가 계산하므로 어느 위치에서든 판정과 1:1로 맞는다.
//
//  두 겹으로 나눈다.
//   · base : 장판·공격 예고·조준 미리보기·룬 (일반 알파 합성)
//   · glow : 스킬 이펙트·투사체 (가산 합성 → 2D의 'lighter'와 같은 빛 느낌)
import { Mesh, MeshBasicMaterial, PlaneGeometry, CanvasTexture, SRGBColorSpace, LinearFilter, Group } from "/vendor/three/three.module.js";

const TILE = 32;
// 카메라 주변만 그린다. 월드 1px = 텍셀 1개라 그림이 2D와 같은 해상도로 유지된다.
// 숄더뷰는 앞쪽이 20타일 넘게 보이므로 정사각형 창을 시선 방향으로 밀어 앞쪽 예고가 잘리지 않게 한다.
const WIN_W = 1024, WIN_H = 1024; // 월드 px (32 × 32 타일)
const AHEAD = 352;                // 숄더뷰에서 창 중심을 시선 방향으로 미는 거리(월드 px)
const BASE_Y = 0.06, GLOW_Y = 0.064;

export class GroundLayer {
  constructor(scene) {
    this.root = new Group();
    scene.add(this.root);

    this.base = makeCanvas();
    this.glow = makeCanvas();
    this.baseTex = makeTexture(this.base.cv);
    this.glowTex = makeTexture(this.glow.cv);

    this.geo = new PlaneGeometry(1, 1);
    // 텍스처를 flipY 없이 올리므로(부분 업로드를 위해) 세로 uv를 뒤집어 같은 방향으로 보이게 한다
    { const uv = this.geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); }
    this.baseMesh = new Mesh(this.geo, new MeshBasicMaterial({
      map: this.baseTex, transparent: true, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    this.glowMesh = new Mesh(this.geo, new MeshBasicMaterial({
      map: this.glowTex, transparent: true, depthWrite: false, toneMapped: false,
      blending: 2 /* AdditiveBlending */,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    }));
    for (const m of [this.baseMesh, this.glowMesh]) {
      m.rotation.x = -Math.PI / 2;
      m.scale.set(WIN_W / TILE, WIN_H / TILE, 1);
    }
    // 마을 잔디·길 덧칠 면(높이 0.012~0.04, polygonOffset)보다 위에 둬야 묻히지 않는다
    this.baseMesh.position.y = BASE_Y;
    this.glowMesh.position.y = GLOW_Y;
    this.baseMesh.renderOrder = 1;
    this.glowMesh.renderOrder = 2;
    this.root.add(this.baseMesh, this.glowMesh);

    this.ox = 0; this.oy = 0;         // 이번 프레임 창의 좌상단(월드 px)
    this.mapKey = "";
    this.baseDirty = false;
    this.glowDirty = false;
    // 바뀐 영역만 GPU로 올리기 위한 상자(캔버스 px). box: 이번 프레임에 그린 곳, prevBox: 지난 프레임에 그린 곳
    this.box = { base: newBox(), glow: newBox() };
    this.prevBox = { base: newBox(), glow: newBox() };
  }

  /** 지도가 바뀌면 창을 새로 잡는다 (그림은 매 프레임 새로 그리므로 별도 생성물은 없다) */
  build(G) {
    const key = `${G.kind}|${G.zone?.name ?? ""}|${G.map?.w ?? 0}x${G.map?.h ?? 0}`;
    if (key === this.mapKey) return;
    this.mapKey = key;
    this.clear();
  }

  /**
   * 이번 프레임에 그릴 창을 카메라 기준점(cxw, cyw: 월드 px)에 맞춰 옮긴다.
   * 타일 단위(32px)로 딱 맞춰 텍스처가 흔들리지 않게 한다.
   * (fx, fy): 숄더뷰 시선 방향 단위 벡터. 탑다운이면 0.
   */
  begin(cxw, cyw, fx = 0, fy = 0) {
    cxw += fx * AHEAD; cyw += fy * AHEAD;
    this.ox = Math.round((cxw - WIN_W / 2) / TILE) * TILE;
    this.oy = Math.round((cyw - WIN_H / 2) / TILE) * TILE;
    this.baseMesh.position.set((this.ox + WIN_W / 2) / TILE, BASE_Y, (this.oy + WIN_H / 2) / TILE);
    this.glowMesh.position.set((this.ox + WIN_W / 2) / TILE, GLOW_Y, (this.oy + WIN_H / 2) / TILE);
    // 지난 프레임에 그린 곳만 지운다 (캔버스 나머지는 이미 비어 있다)
    for (const k of ["base", "glow"]) {
      const c = this[k].ctx, b = this.prevBox[k];
      c.setTransform(1, 0, 0, 1, 0, 0);
      if (b.x1 > b.x0) c.clearRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
      boxReset(this.box[k]);
    }
    // 이후 그리는 코드는 월드 좌표를 그대로 쓰면 된다
    this.base.ctx.setTransform(1, 0, 0, 1, -this.ox, -this.oy);
    this.glow.ctx.setTransform(1, 0, 0, 1, -this.ox, -this.oy);
    this.baseDirty = false;
    this.glowDirty = false;
  }

  /** 창 밖(멀리 있는 연출)은 건너뛰기 위한 검사 */
  visible(x, y, r = 0) {
    return x + r > this.ox && x - r < this.ox + WIN_W && y + r > this.oy && y - r < this.oy + WIN_H;
  }

  /**
   * 이번 프레임에 그릴 월드 범위를 알린다 → 그 부분만 지우고 GPU로 올린다.
   * 그리기 전에 반드시 부른다. 범위를 모르면 markBase/markGlow(창 전체)를 쓴다.
   */
  touchBase(x0, y0, x1, y1) { this.touch(this.box.base, x0, y0, x1, y1); }
  touchGlow(x0, y0, x1, y1) { this.touch(this.box.glow, x0, y0, x1, y1); }
  touch(b, x0, y0, x1, y1) {
    const a0 = Math.max(0, Math.floor(x0 - this.ox) - 2), c0 = Math.max(0, Math.floor(y0 - this.oy) - 2);
    const a1 = Math.min(WIN_W, Math.ceil(x1 - this.ox) + 2), c1 = Math.min(WIN_H, Math.ceil(y1 - this.oy) + 2);
    if (!(a1 > a0 && c1 > c0)) return;
    if (b.x1 <= b.x0) { b.x0 = a0; b.y0 = c0; b.x1 = a1; b.y1 = c1; return; }
    if (a0 < b.x0) b.x0 = a0;
    if (c0 < b.y0) b.y0 = c0;
    if (a1 > b.x1) b.x1 = a1;
    if (c1 > b.y1) b.y1 = c1;
  }
  /** 범위를 모를 때: 창 전체를 바뀐 것으로 본다 (느리지만 항상 맞다) */
  markBase() { const b = this.box.base; b.x0 = 0; b.y0 = 0; b.x1 = WIN_W; b.y1 = WIN_H; }
  markGlow() { const b = this.box.glow; b.x0 = 0; b.y0 = 0; b.x1 = WIN_W; b.y1 = WIN_H; }
  /** glow 층: 알려 준 범위 밖은 그리지 않도록 자른다 (범위 밖 잔재가 캔버스에 남지 않게) */
  clipGlow() {
    const b = this.box.glow, c = this.glow.ctx;
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.beginPath(); c.rect(b.x0, b.y0, Math.max(0, b.x1 - b.x0), Math.max(0, b.y1 - b.y0)); c.clip();
    c.setTransform(1, 0, 0, 1, -this.ox, -this.oy);
  }
  unclipGlow() { this.glow.ctx.restore(); }

  /**
   * 그리기가 끝나면 바뀐 영역(지난 프레임 그림 ∪ 이번 프레임 그림)만 GPU로 올린다.
   * 아무것도 없으면 올리지도, 그리지도 않는다. (지운 화면은 한 번 올려야 잔상이 안 남는다)
   */
  end(renderer) {
    for (const k of ["base", "glow"]) {
      const cur = this.box[k], prev = this.prevBox[k];
      const has = cur.x1 > cur.x0, had = prev.x1 > prev.x0;
      if (has || had) {
        const u = had ? { ...prev } : { ...cur };
        if (has && had) { u.x0 = Math.min(u.x0, cur.x0); u.y0 = Math.min(u.y0, cur.y0); u.x1 = Math.max(u.x1, cur.x1); u.y1 = Math.max(u.y1, cur.y1); }
        uploadRegion(renderer, this[k + "Tex"], this[k].cv, u);
      }
      this[k + "Mesh"].visible = has;
      Object.assign(prev, cur);
    }
    this.baseDirty = this.box.base.x1 > this.box.base.x0;
    this.glowDirty = this.box.glow.x1 > this.box.glow.x0;
  }

  clear() {
    for (const c of [this.base, this.glow]) {
      c.ctx.setTransform(1, 0, 0, 1, 0, 0);
      c.ctx.clearRect(0, 0, WIN_W, WIN_H);
    }
    for (const k of ["base", "glow"]) { boxReset(this.box[k]); boxReset(this.prevBox[k]); }
    this.baseTex.needsUpdate = true;
    this.glowTex.needsUpdate = true;
  }

  dispose() {
    this.root.parent?.remove(this.root);
    this.baseTex.dispose();
    this.glowTex.dispose();
    this.baseMesh.material.dispose();
    this.glowMesh.material.dispose();
    this.geo.dispose();
  }
}

function makeCanvas() {
  const cv = document.createElement("canvas");
  cv.width = WIN_W; cv.height = WIN_H;
  const ctx = cv.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  return { cv, ctx };
}

function makeTexture(cv) {
  const tex = new CanvasTexture(cv);
  tex.colorSpace = SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = LinearFilter;
  tex.magFilter = LinearFilter;
  tex.flipY = false; // 부분 업로드(행 건너뛰기)를 쓰려면 뒤집기를 끈다 — 대신 판의 uv를 뒤집었다
  return tex;
}

function newBox() { return { x0: 0, y0: 0, x1: 0, y1: 0 }; }
function boxReset(b) { b.x0 = b.y0 = b.x1 = b.y1 = 0; }

/**
 * 캔버스의 일부(b: 캔버스 px)만 텍스처로 올린다 — 1024² 전체를 매 프레임 올리면 느리다.
 * 처음(아직 GPU에 없을 때)·WebGL1에서는 three가 전체를 올리게 맡긴다.
 */
function uploadRegion(renderer, tex, cv, b) {
  const gl = renderer?.getContext?.();
  const p = renderer?.properties?.get(tex);
  if (!gl || typeof WebGL2RenderingContext === "undefined" || !(gl instanceof WebGL2RenderingContext) || !p?.__webglTexture || p.__version !== tex.version) {
    tex.needsUpdate = true;
    return;
  }
  renderer.state.bindTexture(gl.TEXTURE_2D, p.__webglTexture);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, tex.premultiplyAlpha);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, cv.width);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, b.x0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, b.y0);
  gl.texSubImage2D(gl.TEXTURE_2D, 0, b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0);
  gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
}

/** 지면 위 글자(룬·경고 기호): 월드 좌표에 그린다 */
export function glyphWorld(ctx, x, y, g, t, r = 40) {
  const s = Math.max(8, Math.min(30, r * 0.34));
  ctx.save();
  ctx.translate(x, y);
  if (g === 1) {
    ctx.strokeStyle = `rgba(255,220,90,${0.75 + Math.sin(t * 6) * 0.2})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
      ctx[i ? "lineTo" : "moveTo"](Math.cos(a) * s, Math.sin(a) * s);
    }
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, s * 1.25, 0, 7); ctx.stroke();
  } else {
    ctx.strokeStyle = "rgba(255,70,70,0.85)";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, s, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-s, -s * 0.2); ctx.lineTo(-s * 0.2, s * 0.3);
    ctx.lineTo(s * 0.3, -s * 0.4); ctx.lineTo(s, s * 0.2);
    ctx.stroke();
  }
  ctx.restore();
}
