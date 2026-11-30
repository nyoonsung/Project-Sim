// 3D 렌더러 파사드: 기존 Renderer(2D)와 똑같은 공개 API를 제공하고, 내부만 3D로 그린다.
//   setView(w,h,focusY) · frame() · onMap() · fx() · zone() · zoneEnd() · statusFx() · maxHoles · fps · cv · ctx
// 게임 판정·프로토콜은 전혀 건드리지 않는다 (G.cam·G.mouse.wx/wy 의미도 그대로 유지).
import { G, localStep, moveDir, netClock, isAllyFx, tickQuality, preset, tickFeel, drawSkillFx, skillFxBounds, tickSkillFx, isFoeEnt, VIEW, toggleViewMode, SKILLS, skillReach } from "./app.js";
import { VIEW_W, VIEW_H, TILE } from "/shared/constants.js";
import { Engine3D } from "./engine.js";
import { Map3D, blockedTile } from "./map3d.js";
import { Units3D } from "./units.js";
import { Props3D, drawnBy3D } from "./props.js";
import { Fx3D } from "./fx3d.js";
import { Overlay2D } from "./overlay2d.js";
import { GroundLayer } from "./ground.js";
import { Mesh, PlaneGeometry, MeshBasicMaterial } from "/vendor/three/three.module.js";

const now = () => performance.now() / 1000;
let VW = VIEW_W, VH = VIEW_H;
export const viewSize3D = () => [VW, VH];

export class Renderer3D {
  constructor(canvas) {
    this.cv = canvas; // #view: 입력(마우스/터치)용 — 3D 모드에서는 투명(opacity 0)
    // WebGL 캔버스 + 2D 오버레이 캔버스를 #view 바로 앞에 만든다.
    // (같은 캔버스에 WebGL과 2D를 동시에 그릴 수 없어서 층을 나눈다)
    const w = canvas.width || VIEW_W, h = canvas.height || VIEW_H;
    this.gl = document.createElement("canvas");
    this.gl.id = "view3d";
    this.gl.width = w; this.gl.height = h;
    this.ov = document.createElement("canvas");
    this.ov.id = "view2d";
    this.ov.width = w; this.ov.height = h;
    canvas.parentNode.insertBefore(this.gl, canvas);
    canvas.parentNode.insertBefore(this.ov, canvas);
    this.engine = new Engine3D(this.gl);
    this.map3d = new Map3D(this.engine.scene);
    this.units = new Units3D(this.engine.scene);
    this.props = new Props3D(this.engine.scene);
    this.drawnBy3D = drawnBy3D;
    this.fx3d = new Fx3D(this.engine.scene);
    this.ground = new GroundLayer(this.engine.scene);
    this.overlay = new Overlay2D(this.ov);
    this.focusY = 0.5;
    this.maxHoles = 120;
    this.last = now();
    this.fps = 60;
    this.ctx = this.overlay.ctx; // 외부에서 ctx를 참조할 수 있으므로 2D 컨텍스트를 그대로 노출
    this.zoneFx = this.fx3d.zoneFx;
    this.mode = "3d";
    this.lost = false;
    this.lastZone = undefined;
    this.rayOut = { x: 0, y: 0 };
    this._frame = 0;
    this.cssSize = { w: 0, h: 0 };
    // 컨텍스트 손실: 복구 불가로 표시하고 2D로 되돌릴 수 있게 알림
    this.gl.addEventListener("webglcontextlost", (e) => { e.preventDefault(); if (this.disposed) return; this.lost = true; this.onLost?.(); });
    this.engine.resize(VW, VH, 1);
    // 시점 설정 반영 (V키 토글·설정 창과 공유)
    this.applyViewCfg();
    this.aimSmooth = { x: 0, y: 0, init: false };
  }

  /** 설정값(시점·시야각)을 엔진에 반영 */
  applyViewCfg() {
    this.engine.setViewMode(VIEW.mode, VIEW.fov);
  }
  /** V키 / 설정: 숄더뷰 ↔ 탑다운 */
  toggleView() {
    toggleViewMode();
    this.applyViewCfg();
    return VIEW.mode;
  }
  /** 마우스·손가락 이동으로 카메라 회전 (k = 추가 배율: 터치는 조금 더 크게) */
  rotateCamera(dx, dy, k = 1) {
    this.engine.rotate(dx, dy, VIEW.sens * k, VIEW.invertY);
  }
  /** 숄더뷰에서는 조준점이 화면 중앙(카메라 정면)에 고정된다 */
  get aimAsCenter() { return this.mode === "3d" && VIEW.mode === "shoulder"; }

  /** 카메라가 보는 수평 방향(라디안) — 이동·스킬 방향 변환용 */
  get camYaw() { return this.engine.viewYaw; }

  /**
   * 화면 중앙 조준: 레이가 유닛에 맞으면 그 위치, 아니면 바닥 교점.
   * 스킬 사거리로 클램프하고, 설정이 켜져 있으면 부드럽게 보정한 값을 G.mouse.wx/wy에 넣는다.
   */
  aimFromCenter(skillId = null) {
    const me = G.ents.get(G.you);
    const o = this.rayOut;
    const W = this.overlay.W, H = this.overlay.H;
    // 1) 화면 중앙에서 유닛 히트 테스트 (빌보드 근사: 발밑~머리)
    let hit = null, bestT = Infinity;
    const cxw = this.engine.target.x * TILE, cyw = this.engine.target.z * TILE;
    for (const e of G.ents.values()) {
      if (e.k === "d" || (e.dead && e.k !== "p")) continue;
      if (me && e.id === me.id) continue;
      const p = this.engine.project(e.rx, e.ry, e.k === "b" ? 40 : 26, { x: 0, y: 0 });
      if (p.s <= 0) continue;
      const rr = (e.k === "b" ? 34 : 20) * Math.min(1.6, this.overlay.pxPerWorld);
      const dx = p.x - W / 2, dy = p.y - H / 2;
      const d = Math.hypot(dx, dy);
      if (d < rr && d < bestT) { bestT = d; hit = e; }
    }
    let tx, ty;
    if (hit) { tx = hit.rx; ty = hit.ry; }
    else if (this.engine.unproject(W / 2, H / 2, W, H, o)) { tx = o.x; ty = o.y; }
    else { // 카메라가 수평에 가까워 바닥과 만나지 않으면 정면 4타일 앞
      tx = cxw + Math.sin(this.engine.viewYaw) * 128; ty = cyw + Math.cos(this.engine.viewYaw) * 128;
    }
    if (me) {
      // 사거리 클램프 (서버가 판정하는 것과 같은 반경 안으로만 보낸다)
      const id = skillId ?? G.char?.skills?.[0];
      const reach = skillReach(SKILLS[id]) || 150;
      const dx = tx - me.rx, dy = ty - (me.ry - 16);
      const l = Math.hypot(dx, dy);
      if (l > reach) { tx = me.rx + (dx / l) * reach; ty = (me.ry - 16) + (dy / l) * reach; }
    }
    if (VIEW.aimAssist) {
      const s = this.aimSmooth;
      if (!s.init) { s.x = tx; s.y = ty; s.init = true; }
      const k = 0.32; // 프레임마다 32% 따라감 → 톡톡 튀지 않고 부드럽게
      s.x += (tx - s.x) * k; s.y += (ty - s.y) * k;
      G.mouse.wx = s.x; G.mouse.wy = s.y;
    } else { G.mouse.wx = tx; G.mouse.wy = ty; this.aimSmooth.init = false; }
    G.aimHit = hit?.id ?? null;
    return hit;
  }


  /** 화면 크기(논리 해상도) 변경: 내부 해상도는 2D와 같은 640×360 규격 유지 */
  setView(w, h, focusY = 0.5) {
    this.focusY = focusY;
    VW = w; VH = h;
    this.gl.width = w; this.gl.height = h;
    this.ov.width = w; this.ov.height = h;
    this.overlay.setSize(w, h);
    this.engine.resize(w, h, 1);
    this.overlay.titleRect = null;
    this.syncCss();
  }

  /** #view와 같은 위치·크기로 두 캔버스를 맞춘다 (CSS 규칙·미디어쿼리 결과를 그대로 복사) */
  syncCss() {
    const cs = getComputedStyle(this.cv);
    if (!cs.width || cs.width === "0px") return;
    for (const el of [this.gl, this.ov]) {
      el.style.position = "absolute";
      el.style.left = cs.left;
      el.style.top = cs.top;
      el.style.transform = cs.transform === "none" ? "" : cs.transform;
      el.style.width = cs.width;
      el.style.height = cs.height;
      el.style.pointerEvents = "none";
    }
    this.gl.style.zIndex = "0";
    this.gl.style.imageRendering = "auto";
    this.gl.style.background = "#07060b";
    this.ov.style.zIndex = "1";
    this.ov.style.imageRendering = "auto"; // 오버레이 글자를 부드럽게
    if (!this._resizeHook) {
      this._resizeHook = true;
      addEventListener("resize", () => requestAnimationFrame(() => this.syncCss()));
    }
  }

  onMap() {
    this.map3d.build(G);
    this.props.build(G);
    this.ground.build(G);
    this.units.clear();
    this.fx3d.reset();
    this.overlay.hideTitles();
    this.lastZone = undefined;
    this.singlePassPlanes();
    this.warmShaders();
  }

  /**
   * 반투명 + 양면 재질을 three는 매 프레임 '뒷면 → 앞면' 두 번 그리고, 그때마다 셰이더를 다시 고른다.
   * 납작한 판(스프라이트·데칼)은 자기 자신과 겹칠 일이 없어 한 번만 그려도 화면이 똑같으므로 한 번에 그린다.
   * (판이 아닌 입체 도형은 건드리지 않는다)
   */
  singlePassPlanes() {
    this.engine.scene.traverse((o) => {
      if (o.geometry?.type !== "PlaneGeometry" || !o.material) return;
      for (const m of [].concat(o.material)) if (m.transparent && m.side === 2 && !m.forceSinglePass) m.forceSinglePass = true;
    });
  }

  /**
   * 셰이더 미리 컴파일: 몬스터·캐릭터·섬광·바닥 층 재질이 '처음 보이는 순간' 컴파일되면
   * 전투 중에 한 번씩 멈칫한다. 지도를 만들 때(로딩 중) 같은 종류의 재질을 잠깐 보이게 하고
   * 비동기로 컴파일해 둔다. 화면에는 그리지 않는다(컴파일만).
   */
  warmShaders() {
    try {
      const sc = this.engine.scene, r = this.engine.renderer;
      const u = this.units.entry(-1e9);           // 유닛과 똑같은 재질 세트 (그림은 아무거나: 셰이더 종류만 맞추면 된다)
      if (!u.mat.map) u.mat.map = u.shadow.material.map;
      const objs = [u.mesh, u.body, u.head, u.shadow, u.glow, this.ground.baseMesh, this.ground.glowMesh];
      if (!this.warmFx) {
        // fx3d 섬광과 같은 재질 (재질이 살아 있어야 컴파일된 셰이더가 버려지지 않는다)
        this.warmFx = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: 1, side: 2, opacity: 0 }));
        this.warmFx.visible = false;
        sc.add(this.warmFx);
      }
      objs.push(this.warmFx);
      const was = objs.map((o) => o.visible);
      for (const o of objs) o.visible = true;
      // compileAsync는 컴파일을 즉시 시작하고(병렬 컴파일 확장이 있으면 기다리지 않음) 끝나면 알려 준다
      const done = r.compileAsync ? r.compileAsync(sc, this.engine.camera) : (r.compile(sc, this.engine.camera), null);
      done?.catch?.(() => {});
      objs.forEach((o, i) => (o.visible = was[i]));
      this.units.hide(-1e9);
    } catch { /* 미리 컴파일은 실패해도 게임에는 영향 없음 */ }
  }

  fx(id, x, y, o = {}) {
    if (!id) return;
    // 3D: 순간 효과는 짧은 발광으로, 지속 장판류는 아래 zone() 경로로 처리
    if (o.silent) return;
    const color = /fire|ember|lava|burn/.test(id) ? "#ff9a3a" : /ice|frost|snow/.test(id) ? "#9ad8ff" : /shadow|void|dark|curse/.test(id) ? "#b070ff" : /holy|heal|light/.test(id) ? "#ffe8a0" : /nature|poison/.test(id) ? "#8ade6a" : /lightning|storm/.test(id) ? "#c0e0ff" : "#c8b0ff";
    this.fx3d.spark(x / TILE, y / TILE, color, 1.2 + (o.s ?? 1) * 0.9, 0.26);
  }

  zone(e) { this.fx3d.zone(e); }
  zoneEnd(id) { this.fx3d.zoneEnd(id); }
  statusFx() { /* 유닛 발광으로 대체 */ }

  /**
   * 손가락(화면 좌표)으로 직접 조준: 그 지점의 바닥 교점을 조준점으로 삼는다.
   * 스킬 사거리로 클램프하고, 2D와 같은 G.mouse.wx/wy(월드 px)에 넣는다 → 서버 ax/ay 형식 그대로.
   */
  aimFromScreen(clientX, clientY, skillId = null) {
    const r = this.cv.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    const W = this.overlay.W, H = this.overlay.H;
    const sx = ((clientX - r.left) / r.width) * W, sy = ((clientY - r.top) / r.height) * H;
    // 조준점 표시용(화면 좌표) — overlay가 점을 찍는다
    this.touchAimPoint = { x: sx, y: sy };
    this.touchAimAt = now();
    const o = this.rayOut;
    let tx, ty;
    if (this.engine.unproject(sx, sy, W, H, o)) { tx = o.x; ty = o.y; }
    else {
      const me = G.ents.get(G.you);
      const bx = (me?.rx ?? 0), by = (me?.ry ?? 0);
      tx = bx + Math.sin(this.engine.viewYaw) * 128; ty = by + Math.cos(this.engine.viewYaw) * 128;
    }
    const me = G.ents.get(G.you);
    if (me) {
      const id = skillId ?? G.char?.skills?.[0];
      const reach = skillReach(SKILLS[id]) || 150;
      const dx = tx - me.rx, dy = ty - (me.ry - 16);
      const l = Math.hypot(dx, dy);
      if (l > reach) { tx = me.rx + (dx / l) * reach; ty = (me.ry - 16) + (dy / l) * reach; }
    }
    G.mouse.wx = tx; G.mouse.wy = ty;
    this.aimSmooth.init = false; // 직접 조준은 즉시 (보정 안 함)
    return { x: tx, y: ty };
  }

  /** 마우스 화면 좌표 → 지면 월드 좌표 (3D 카메라 기준 레이캐스트). G.mouse.wx/wy 갱신용. */
  aimAt(mx, my) {
    // 숄더뷰에서는 조준점이 화면 중앙에 고정된다 (마우스는 카메라 회전에 쓴다)
    if (this.mode === "3d" && VIEW.mode === "shoulder") return this.aimFromCenter();
    const o = this.rayOut;
    if (this.engine.unproject(mx, my, this.overlay.W, this.overlay.H, o)) {
      G.mouse.wx = o.x; G.mouse.wy = o.y;
    }
  }

  frame() {
    const t = now();
    // 새로 생긴 유닛·섬광 재질도 가끔 한 번씩 정리 (장면을 매 프레임 훑지 않도록 1초마다)
    if (!(this._spCheck > t)) { this._spCheck = t + 1; this.singlePassPlanes(); }
    const elapsed = Math.max(1e-3, t - this.last);
    const dt = Math.min(0.1, elapsed);
    this.last = t;
    this.fps = this.fps * 0.95 + (1 / elapsed) * 0.05;
    tickQuality(elapsed, this);

    if (!G.map) { this.engine.renderer.clear(); return; }
    if (this.lastZone !== G.zone?.name + "|" + G.kind + "|" + G.island) {
      this.lastZone = G.zone?.name + "|" + G.kind + "|" + G.island;
      this.engine.setZone(G.zone, G.kind, G.island);
      this.engine.setWeather(G.kind === "town" ? null : G.zone?.weather ?? null, preset().weather);
    }

    // ── 2D와 같은 순서로 상태 갱신 (판정·조준·군중 수·흔들림)
    localStep(dt);
    tickFeel(dt);
    tickSkillFx(dt);
    const rt = netClock.renderTime(dt, t);
    for (const e of G.ents.values()) {
      if (e.id === G.you) { e.rx = G.local.x; e.ry = G.local.y; continue; }
      const b = e.buf;
      if (b.length >= 2 && rt >= b[0][0]) {
        let i = b.length - 2;
        while (i > 0 && b[i][0] > rt) i--;
        const a = b[i], c = b[i + 1];
        const k = Math.max(0, Math.min(1, (rt - a[0]) / Math.max(1e-3, c[0] - a[0])));
        e.rx = a[1] + (c[1] - a[1]) * k; e.ry = a[2] + (c[2] - a[2]) * k;
      } else { e.rx = e.x; e.ry = e.y; }
    }
    const me = G.ents.get(G.you);
    const mw = G.map.w * TILE, mh = G.map.h * TILE;
    // ── 카메라 기준점: 숄더뷰는 캐릭터 바로 위에 서서 본다
    const px = me?.rx ?? G.local.x, py = me?.ry ?? G.local.y;
    G.cam.x = Math.round(mw <= VW ? (mw - VW) / 2 : Math.max(0, Math.min(mw - VW, px - VW / 2)));
    G.cam.y = Math.round(mh <= VH ? (mh - VH) / 2 : Math.max(0, Math.min(mh - VH, py - VH * 0.62)));
    let sx = 0, sy = 0;
    const tr = G.trauma ?? 0, amp = Math.max(G.shake, Math.pow(tr, 1.5) * 10);
    if (amp > 0.05) {
      sx = amp * (Math.sin(t * 63.1) * 0.6 + Math.sin(t * 29.7 + 1.3) * 0.4);
      sy = amp * (Math.sin(t * 57.3 + 0.7) * 0.6 + Math.sin(t * 33.9 + 2.1) * 0.4);
    }
    G.shake = Math.max(0, G.shake - dt * 18);
    if (me) G.map.reveal(me.rx, me.ry);
    // 군중 수
    {
      let n = 0;
      for (const e of G.ents.values()) if (e.k === "p" && e.id !== G.you && Math.abs(e.rx - px) < VW && Math.abs(e.ry - py) < VH) n++;
      G.crowdN = n;
      G.crowdK = globalThis.__crowdK = n <= 6 ? 1 : n <= 15 ? 0.5 : n <= 30 ? 0.3 : 0.15;
    }
    // 내 이동 상태(빌보드 애니메이션용)
    if (me) {
      const [mx, my] = moveDir();
      me.moving = !!(mx || my) && !(me.fl & 10) && !G.me?.dead;
    }

    // ── 숄더뷰 카메라: 캐릭터 발밑을 기준으로 어깨 너머에서 본다
    const cxw = px + sx + (G.camKick?.x ?? 0);
    const cyw = py + sy + (G.camKick?.y ?? 0);
    // 숄더뷰: 카메라가 벽에 끼지 않도록 막힌 칸을 알려 준다
    const blockFn = (wx, wy) => blockedTile(G.map, Math.floor(wx), Math.floor(wy));
    this.engine.placeCamera(cxw / TILE, cyw / TILE, VH, this.focusY ?? 0.5, amp > 0.05 ? Math.min(1, amp / 9) : 0, blockFn);
    const yaw = this.engine.viewYaw;
    this.overlay.project = (wx, wy, h, out) => this.engine.project(wx, wy, h, out);
    this.overlay.camera = this.engine.camera;
    // 화면 px / 월드 px 비율은 투영으로 직접 계산 (카메라 거리·화각 반영)
    {
      const a = this.engine.project(cxw, cyw + TILE, 0, { x: 0, y: 0 }), b = this.engine.project(cxw, cyw, 0, { x: 0, y: 0 });
      this.overlay.pxPerWorld = Math.max(0.4, Math.abs(a.y - b.y));
    }

    // ── 3D 그리기
    this.map3d.update(t, dt);
    this.props.update(t, yaw);
    this.units.update(t, dt, yaw, this.engine.camera);
    this.fx3d.update(t, dt, this.engine.camera);
    this.engine.tickWeather(dt, cxw / TILE, cyw / TILE);

    // ── 지면 연출(렌더 전에 그려 같은 프레임에 반영): 월드 좌표로 그려 3D 바닥 판 텍스처로 입힌다 (판정 범위와 1:1)
    {
      const sh = this.engine.mode !== "topdown", yw = this.engine.viewYaw;
      this.ground.begin(cxw, cyw, sh ? Math.sin(yw) : 0, sh ? Math.cos(yw) : 0);
    }
    this.overlay.drawGroundLayer(this.ground, t);
    this.overlay.drawSkillLayerGlow(this.ground, t, drawSkillFx, skillFxBounds);
    // 다음에 쓸 스킬(기본 칸)의 사거리·조준 지점을 옅게
    {
      const sid = G.char?.skills?.[0];
      if (sid && SKILLS[sid]) this.overlay.drawAimPreviewGround(this.ground, t, SKILLS[sid]);
    }
    this.ground.end(this.engine.renderer);

    const r = this.engine.renderer;
    r.render(this.engine.scene, this.engine.camera);


    // ── 2D 오버레이 (화면에 얹는 층: 이름표·체력바·아이템·조준점)
    const ctx = this.overlay.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, VW, VH);
    this.overlay.drawWorldBits(t);
    // 소품에 가린 위험 예고는 외곽선을 화면에 다시 얹어 놓친 공격이 없게 한다
    // (가림 판정용으로 이번 프레임 소품의 화면 사각형을 모아 둔다)
    this.overlay.propBoxes = G.tels.size ? this.props.screenBoxes(this.overlay.project, this.engine.camera.position) : null;
    this.overlay.drawTelsOverlay(t);
    this.overlay.drawOverhead(t);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = Math.min(1, Math.max(0, this.overlay.bright ?? 0));
    this.overlay.drawScreenFx(t);
    ctx.globalAlpha = 1;
    // 숄더뷰에선 화면 중앙 조준점, 모바일 직접 조준 중이면 손가락 위치를 표시
    if (G.touch && this.touchAimPoint && now() - (this.touchAimAt ?? 0) < 0.6) this.overlay.drawTouchAim(this.touchAimPoint, t);
    else this.overlay.drawReticle(t);
    this.overlay.syncTitles(t);

    // 카메라가 벽에 막혔거나 캐릭터가 벽 뒤에 가리면 벽을 반투명으로 (좁은 복도에서도 캐릭터가 보이게)
    this.map3d.setOcclusion(this.engine.camTight ? 0.34 : 1);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    try { this.map3d.dispose(); } catch {}
    try { this.props.dispose(); } catch {}
    try { this.units.clear(); } catch {}
    try { this.fx3d.dispose(); } catch {}
    try { this.ground.dispose(); } catch {}
    try { this.overlay.hideTitles(); } catch {}
    // WebGL 컨텍스트를 확실히 돌려준다 (브라우저는 동시 컨텍스트 수에 한도가 있어, 안 돌려주면 전환을 반복할 때 오래된 화면이 꺼짐)
    try { this.engine.renderer.dispose(); this.engine.renderer.forceContextLoss(); } catch {}
    this.gl.remove();
    this.ov.remove();
  }

}
