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
    this.base.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.glow.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.base.ctx.clearRect(0, 0, WIN_W, WIN_H);
    this.glow.ctx.clearRect(0, 0, WIN_W, WIN_H);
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

  markBase() { this.baseDirty = true; }
  markGlow() { this.glowDirty = true; }

  /** 그리기가 끝나면 텍스처를 GPU로 올린다 (변경된 층만) */
  end() {
    // 그린 층은 올리고, 직전 프레임엔 그렸는데 이번엔 비었으면 "지운 화면"도 한 번 올려야 한다
    // (안 그러면 연출이 끝난 뒤에도 마지막 그림이 바닥에 남아 보임)
    if (this.baseDirty || this.basePrev) this.baseTex.needsUpdate = true;
    if (this.glowDirty || this.glowPrev) this.glowTex.needsUpdate = true;
    this.baseMesh.visible = this.baseDirty;
    this.glowMesh.visible = this.glowDirty;
    this.basePrev = this.baseDirty;
    this.glowPrev = this.glowDirty;
  }

  clear() {
    for (const c of [this.base, this.glow]) {
      c.ctx.setTransform(1, 0, 0, 1, 0, 0);
      c.ctx.clearRect(0, 0, WIN_W, WIN_H);
    }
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
  return tex;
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
