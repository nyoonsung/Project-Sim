// 3D 엔진: 장면·카메라·조명·안개·날씨 파티클. 좌표는 모두 '타일 단위'(1타일 = 1유닛).
import {
  Scene, PerspectiveCamera, WebGLRenderer, Color, FogExp2, HemisphereLight, DirectionalLight, AmbientLight,
  Points, PointsMaterial, BufferGeometry, BufferAttribute, Vector3, Group, Sprite, SpriteMaterial, AdditiveBlending,
} from "/vendor/three/three.module.js";
import { glowSprite, smokeSprite } from "./textures.js";

const PX = 32;
const DEG = Math.PI / 180;

export class Engine3D {
  constructor(canvas) {
    // WebGL 전용 캔버스: #view(2D 오버레이) 뒤에 같은 크기로 깔린다
    this.cv = canvas;
    this.viewW = canvas.width || 640;
    this.viewH = canvas.height || 360;
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setClearColor(0x07060b, 1);
    this.renderer.outputColorSpace = "srgb";
    this.renderer.toneMapping = 4; // ACESFilmic
    this.renderer.toneMappingExposure = 1.12;

    this.scene = new Scene();
    this.camera = new PerspectiveCamera(66, 16 / 9, 0.25, 160);
    // ── 숄더뷰: 캐릭터 오른쪽 어깨 뒤에서 살짝 위로 본다
    this.mode = "shoulder";  // "shoulder" | "topdown"
    this.yaw = 0;            // 마우스 좌우 회전 (라디안) — 0이면 +Z(월드 아래)를 바라봄
    this.pitch = 18 * DEG;   // 마우스 상하 (0 = 거의 수평, 위로 갈수록 내려다봄)
    this.fov = 66;
    this.shoulderX = 0.55;   // 카메라 좌우 오프셋(타일) — 오른쪽 어깨 너머
    this.eyeH = 1.45;        // 카메라 눈높이(타일) — 캐릭터 머리 조금 위
    this.lookAhead = 0.6;    // 시선을 캐릭터 앞쪽에 둔다 (캐릭터가 화면 아래 1/4에 오게)
    this.dist = 5.0;         // 숄더뷰 카메라 거리(타일) — 캐릭터가 화면 높이의 1/4~1/3
    this.tdist = 14;         // 탑다운 거리
    this.target = new Vector3();
    this.camPos = new Vector3();
    this.dpr = 1;
    this.quality = 1;

    this.hemi = new HemisphereLight(0xbcd0ff, 0x2a1c28, 0.85);
    this.scene.add(this.hemi);
    this.key = new DirectionalLight(0xfff0d8, 1.35);
    this.key.position.set(-6, 12, 5);
    this.scene.add(this.key);
    this.fill = new AmbientLight(0x404060, 0.55);
    this.scene.add(this.fill);
    this.accentLight = new DirectionalLight(0x8a6aff, 0.5);
    this.accentLight.position.set(7, 8, -6);
    this.scene.add(this.accentLight);

    this.weather = null;
    this.weatherKind = null;
    this.weatherGroup = new Group();
    this.scene.add(this.weatherGroup);
    this.windYaw = 0;
  }

  /** 화면 크기(백킹 스토어)와 카메라 화각 */
  resize(w, h, dpr = 1) {
    this.viewW = w; this.viewH = h;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.dpr = dpr;
  }

  /** 시점 모드·시야각 반영 */
  setViewMode(mode, fov) {
    this.mode = mode === "topdown" ? "topdown" : "shoulder";
    if (fov) this.setFov(fov);
  }
  setFov(fov) {
    const f = Math.max(60, Math.min(70, fov || 66));
    this.fov = f;
    this.camera.fov = f;
    this.camera.updateProjectionMatrix();
  }
  /** 마우스 이동 → 카메라 회전 (yaw는 자유, pitch는 제한) */
  rotate(dx, dy, sens = 1, invertY = false) {
    this.yaw -= dx * 0.0022 * sens;
    this.pitch += dy * 0.0018 * sens * (invertY ? -1 : 1);
    const lo = -10 * DEG, hi = this.mode === "topdown" ? 78 * DEG : 52 * DEG;
    this.pitch = Math.max(lo, Math.min(hi, this.pitch));
    if (this.yaw > Math.PI) this.yaw -= Math.PI * 2;
    if (this.yaw < -Math.PI) this.yaw += Math.PI * 2;
  }
  /** 카메라가 실제로 보는 수평 각도 (빌보드 방향·미니맵용) */
  get viewYaw() {
    const d = this._dir ??= new Vector3();
    this.camera.getWorldDirection(d);
    return Math.atan2(d.x, d.z);
  }

  /**
   * 카메라 배치.
   *  (tx,tz) = 화면 중앙에 두고 싶은 지면 좌표(유닛, 발밑 기준).
   *  숄더뷰: 오른쪽 어깨 뒤 살짝 위에서 보고, 캐릭터는 화면 아래쪽 1/4 지점에 온다.
   *  blocked(x,z)가 참이면 벽 속에 들어가지 않게 거리를 줄인다.
   */
  placeCamera(tx, tz, viewH, focusY = 0.5, shake = 0, blocked = null) {
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const fx = sy, fz = cy;                 // 정면(수평)
    const rx = cy, rz = -sy;                // 오른쪽
    const shoulder = this.mode === "topdown" ? 0 : this.shoulderX;
    const pitch = this.mode === "topdown" ? Math.max(52 * DEG, this.pitch) : this.pitch;
    // 캐릭터가 화면 높이의 약 1/4~1/3을 차지하도록 거리 고정 (FOV 66 기준 ≈ 4.9타일)
    let dist = this.mode === "topdown" ? this.tdist : this.dist;
    if (this.mode === "topdown") dist = Math.max(11, Math.min(18, (viewH / PX) * 1.05));

    const eyeY = (this.mode === "topdown" ? 0.9 : this.eyeH) + Math.sin(pitch) * dist;
    const dh = Math.cos(pitch) * dist;
    // 벽 충돌: 발밑에서 카메라까지 선을 따라가며 막힌 칸이면 그 앞까지 당긴다
    if (blocked && this.mode !== "topdown") {
      let safe = dh;
      for (let s = 0.8; s <= dh; s += 0.3) {
        const bx = tx - fx * s + rx * shoulder * (s / dh);
        const bz = tz - fz * s + rz * shoulder * (s / dh);
        if (blocked(bx, bz)) { safe = Math.max(1.5, s - 0.5); break; }
      }
      if (safe < dh) {
        // 당긴 만큼 각도를 조금 올려 캐릭터가 화면에서 사라지지 않게 한다
        const k = safe / dh;
        dist *= Math.max(0.42, k);
      }
    }
    const hh = Math.cos(pitch) * dist;
    const back = Math.max(0.2, hh);
    const camX = tx - fx * back + rx * shoulder;
    const camZ = tz - fz * back + rz * shoulder;
    const camY = (this.mode === "topdown" ? 0.9 : this.eyeH) + Math.sin(pitch) * dist;
    this.pitchNow = pitch;
    this.camPos.set(camX, camY, camZ);
    this.camera.position.copy(this.camPos);
    if (shake) {
      const a = 0.05 * shake;
      this.camera.position.x += Math.sin(a * 91.2) * a;
      this.camera.position.y += Math.sin(a * 77.4 + 1.2) * a * 0.7;
      this.camera.position.z += Math.sin(a * 63.7 + 2.4) * a;
    }
    // 시선: 캐릭터보다 앞(정면)의 가슴 높이 → 캐릭터가 화면 아래 1/4에 온다
    const ahead = this.mode === "topdown" ? 0.15 : this.lookAhead;
    const aimY = 0.95 + (this.mode === "topdown" ? 0 : Math.sin(pitch) * 1.4);
    this.target.set(tx + fx * ahead, aimY, tz + fz * ahead);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    // 빌보드(캐릭터 판)가 카메라를 바라보도록: 카메라→기준점 방향
    this.billboardYaw = Math.atan2(camX - tx, camZ - tz);
    this.camRightX = rx; this.camRightZ = rz; this.camFwdX = fx; this.camFwdZ = fz;
    // 카메라가 벽에 막혀 당겨졌는지 (렌더러가 벽 반투명 처리에 쓴다)
    this.camTight = this.mode !== "topdown" && dist < this.dist - 0.05;
    void eyeY;
  }

  setZone(zone, kind, island) {
    const accent = zone?.accent ?? "#8a6aff";
    this.tight = kind === "town";
    const amb = kind === "town" ? (island === "astra" ? 0.78 : 0.66) : Math.min(0.95, zone?.ambient ?? 0.8);
    // 조명: 구역 팔레트로 색을 옮긴다
    const ground = new Color(kind === "town" ? "#2e3a2a" : (zone?.floor?.[2] ?? "#2a2430"));
    this.hemi.color = new Color(kind === "town" ? "#cfe0ff" : "#c8d8ff");
    this.hemi.groundColor = ground;
    this.hemi.intensity = kind === "town" ? 0.55 + (1 - amb) * 0.7 : 1.15 + (1 - amb) * 0.5;
    this.key.intensity = kind === "town" ? 1.5 : 2.1 + (1 - amb) * 1.0;
    this.key.color = new Color(kind === "town" ? "#fff3d6" : "#efe4ff");
    this.fill.color = new Color(accent);
    this.fill.intensity = kind === "town" ? 0.16 + (1 - amb) * 0.25 : 0.5 + (1 - amb) * 0.35;
    this.accentLight.color = new Color(accent);
    this.accentLight.intensity = kind === "town" ? 0.25 : 0.55;
    // 안개: 어두운 구역일수록 짙게 (던전은 전투 가독성을 위해 옅게)
    const fogColor = new Color(kind === "town" ? (island === "astra" ? "#141228" : "#1b2422") : (zone?.wall?.[3] ?? "#0a0810"));
    this.scene.fog = new FogExp2(fogColor.getHex(), kind === "town" ? 0.014 : 0.012 + amb * 0.008);
    this.renderer.setClearColor(fogColor, 1);
  }

  /** 3D 좌표 → 화면 px */
  project(wx, wy, h, out) {
    this._v ??= new Vector3();
    const v = this._v.set(wx / PX, h, wy / PX).project(this.camera);
    const W = this.viewW, H = this.viewH;
    out.x = (v.x * 0.5 + 0.5) * W;
    out.y = (-v.y * 0.5 + 0.5) * H;
    out.s = v.z < 1 ? 1 : 0;
    return out;
  }

  /** 화면 px → 지면 월드 px (레이캐스트) */
  unproject(sx, sy, W, H, out) {
    this._v2 ??= new Vector3();
    const v = this._v2.set((sx / W) * 2 - 1, -(sy / H) * 2 + 1, 0.5).unproject(this.camera);
    const origin = this.camera.position;
    const dir = v.sub(origin).normalize();
    if (dir.y >= -0.02) { out.x = 0; out.y = 0; return false; }
    const t = -origin.y / dir.y;
    out.x = (origin.x + dir.x * t) * PX;
    out.y = (origin.z + dir.z * t) * PX;
    return true;
  }

  setQuality(level) {
    this.quality = level;
    this.renderer.setPixelRatio(1);
    this.weatherGroup.visible = level > 0;
  }

  /** 구역 날씨: 비·눈·재·안개 입자 (3D 파티클) */
  setWeather(id, dense = true) {
    if (this.weatherKind === id) return;
    this.weatherKind = id;
    this.weatherGroup.clear();
    this.weather = null;
    if (!id) return;
    const kind = /rain|storm/.test(id) ? "rain" : /snow|ice|frost/.test(id) ? "snow" : /fog|mist/.test(id) ? "fog" : /ember|fire|lava|ash/.test(id) ? "ember" : /star/.test(id) ? "star" : "dust";
    const n = kind === "rain" ? 900 : kind === "snow" ? 700 : kind === "fog" ? 140 : kind === "star" ? 320 : 420;
    const pos = new Float32Array(n * 3), vel = new Float32Array(n);
    const spread = 34, height = 24;
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * spread;
      pos[i * 3 + 1] = Math.random() * height;
      pos[i * 3 + 2] = (Math.random() - 0.5) * spread;
      vel[i] = 0.4 + Math.random() * 0.8;
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    let mat;
    if (kind === "fog") {
      mat = new PointsMaterial({ map: smokeSprite(), size: 7.5, transparent: true, opacity: 0.20, depthWrite: false, color: 0xbfc8e0, sizeAttenuation: true });
    } else if (kind === "star") {
      mat = new PointsMaterial({ map: glowSprite("#fff2c0"), size: 0.55, transparent: true, opacity: 0.8, depthWrite: false, blending: AdditiveBlending, color: 0xfff0c0 });
    } else {
      const col = kind === "rain" ? 0x9ec8ff : kind === "snow" ? 0xffffff : kind === "ember" ? 0xff9a3a : 0xd8d0c0;
      mat = new PointsMaterial({ map: glowSprite("#ffffff"), size: kind === "rain" ? 0.12 : kind === "ember" ? 0.3 : 0.22, transparent: true, opacity: kind === "rain" ? 0.55 : 0.75, depthWrite: false, color: col, blending: kind === "ember" ? AdditiveBlending : undefined });
    }
    const points = new Points(geo, mat);
    points.frustumCulled = false;
    this.weatherGroup.add(points);
    this.weather = { kind, points, pos, vel, n, spread, height };
    if (!dense) this.weatherGroup.visible = false;
  }

  tickWeather(dt, tx, tz) {
    const w = this.weather;
    if (!w) return;
    const { kind, pos, vel, n, spread, height } = w;
    const rain = kind === "rain", snow = kind === "snow", ember = kind === "ember", fog = kind === "fog";
    const fall = rain ? 34 : snow ? 2.4 : ember ? 1.1 : fog ? 0.6 : 1.2;
    for (let i = 0; i < n; i++) {
      const j = i * 3;
      pos[j + 1] -= fall * vel[i] * dt;
      pos[j] += (rain ? 2.6 : snow ? Math.sin(pos[j + 1] * 0.6 + i) * 0.7 : 0.35) * dt;
      if (rainingSplash(rain, pos, j, i)) {}
      if (pos[j + 1] < 0) { pos[j + 1] += height; pos[j] = (Math.random() - 0.5) * spread; }
      // 카메라 주변으로 따라다님
      const wx = pos[j] + tx, wz = pos[j + 2] + tz;
      pos[j] = wx - tx;
      pos[j + 2] = wz - tz;
    }
    w.points.geometry.attributes.position.needsUpdate = true;
  }
}

function rainingSplash() { return false; }
