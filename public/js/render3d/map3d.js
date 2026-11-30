// 3D 지형: 타일맵 → 병합된 바닥 메시 + 벽 InstancedMesh + 물/구덩이 + 소품(3D 도형 + 빌보드).
// 좌표계: 타일 1칸 = 1유닛, X = 월드 x/32, Z = 월드 y/32, Y = 높이.
import {
  BufferGeometry, BufferAttribute, Float32BufferAttribute, Mesh, MeshStandardMaterial, MeshBasicMaterial,
  BoxGeometry, PlaneGeometry, InstancedMesh, Object3D, Color, Group, CylinderGeometry, ConeGeometry,
  TorusGeometry, SphereGeometry, AdditiveBlending, DoubleSide, Vector3, Sprite, SpriteMaterial, DodecahedronGeometry,
  RepeatWrapping,
} from "/vendor/three/three.module.js";
import { OVERLAY_Y } from "./layers.js";
import { T } from "/shared/constants.js";
import { G } from "./app.js";
import { stoneFloor, stoneWall, ground as groundTex, waterTex, emissiveTex, glowSprite, runeTex, floorDecalTex } from "./textures.js";

const WALKABLE = new Set([T.FLOOR, T.DECO, T.GRASS, T.PATH, T.PLAZA, T.DOOR]);
export const isWalkableTile = (t) => WALKABLE.has(t);

/** 구역 팔레트 → 3D 바닥/벽 팔레트 (언제나 wall 포함) */
const TOWN_WALL = ["#8a8070", "#6e6456", "#544c40", "#332e26"];
const TOWN_WALL_ASTRA = ["#6a6288", "#544c70", "#3e3856", "#221e33"];
const TOWN_WALL_VERDAN = ["#6a7a6a", "#546454", "#3e4c40", "#22302a"];
function palettesFor(zone, map) {
  if (G.kind === "town") {
    if (G.island === "astra") {
      return { floor: ["#4a4468", "#3e3a5a", "#5a5480", "#332f4c"], grass: ["#3d4560", "#4a5470", "#5a6684", "#333c56"], path: ["#6a6488", "#5c5678", "#7a7498", "#4a4468"], water: "#5a7ad0", wall: TOWN_WALL_ASTRA };
    }
    if (G.island === "verdan") {
      return { floor: ["#4a5a52", "#3e4e46", "#586a60", "#333f3a"], grass: ["#3f7a66", "#4a8a74", "#5a9c84", "#356b5a"], path: ["#9a8a68", "#8a7a5a", "#aa9a78", "#7a6c50"], water: "#3a8ac0", wall: TOWN_WALL_VERDAN };
    }
    return { floor: ["#8a7a62", "#7a6c56", "#9a8a70", "#665a48"], grass: ["#4f8a3c", "#5a9a44", "#6aae50", "#467c35"], path: ["#b08a5a", "#a07e52", "#c49c68", "#8e6e46"], water: "#3a78c0", wall: TOWN_WALL };
  }
  const f = zone?.floor ?? ["#3a3a44", "#32323c", "#42424c", "#282830"];
  const w = zone?.wall ?? ["#6a6a78", "#54545e", "#3c3c46", "#222228"];
  return { floor: f, wall: w, water: zone?.accent ?? "#3a78c0" };
}

/** 카메라가 들어갈 수 없는 칸인가 (벽·물·구덩이·맵 밖) — 숄더뷰 카메라 충돌에 쓴다 */
export function blockedTile(map, x, y) {
  if (!map || x < 0 || y < 0 || x >= map.w || y >= map.h) return true;
  return tileKind(map, x, y) !== "floor";
}

/** 타일 하나의 높이/재질 결정 */
function tileKind(map, x, y) {
  const t = map.t(x, y);
  if (t === T.WALL) return "wall";
  if (t === T.WATER) return "water";
  if (t === T.PIT) return "pit";
  if (WALKABLE.has(t)) return "floor";
  return "void";
}

export class Map3D {
  constructor(scene, textures) {
    this.scene = scene;
    this.group = new Group();
    this.scene.add(this.group);
    this.waterMats = [];
    this.animated = [];
    this.built = null;
  }

  dispose() {
    this.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose?.();
      if (o.material && o.userData.ownMat) o.material.dispose?.();
    });
    this.scene.remove(this.group);
    this.group = new Group();
    this.scene.add(this.group);
    this.waterMats = [];
    this.animated = [];
  }

  /** 새 지도: G.map / G.zone 으로 지형 생성 */
  build(G) {
    const map = G.map;
    if (!map) return;
    const w = map.w, h = map.h;
    const key = (G.kind === "town" ? "town|" + (G.island ?? "") : "dun|" + (G.zone?.name ?? "")) + "|" + w + "x" + h;
    if (this.built === key) return;
    this.dispose();
    const P = palettesFor(G.zone, map);
    this.built = key;

    const floorTex = G.kind === "town" ? groundTex("plaza", P.floor) : stoneFloor(P.floor);
    // 잔디·길 텍스처는 마을에서만 쓴다 (던전 팔레트에는 grass/path가 없다)
    const grassTex = G.kind === "town" ? groundTex("grass", P.grass ?? P.floor) : null;
    const pathTex = G.kind === "town" ? groundTex("path", P.path ?? P.floor) : null;
    const wallTex = stoneWall(P.wall ?? ["#6a6a78", "#54545e", "#3c3c46", "#222228"]);
    wallTex.repeat.set(1, 1);

    const pos = [], uv = [], col = [], idx = [];
    const wallInst = [];
    const waterTiles = [], pitTiles = [];
    const c = new Color();

    const groundY = 0;
    const shadeAt = (x, y) => {
      // 벽에 인접하면 살짝 어둡게 (가짜 앰비언트 오클루전)
      let s = 1;
      if (tileKind(map, x, y - 1) === "wall") s -= 0.26;
      if (tileKind(map, x - 1, y) === "wall") s -= 0.13;
      if (tileKind(map, x + 1, y) === "wall") s -= 0.13;
      if (tileKind(map, x, y + 1) === "wall") s -= 0.06;
      return Math.max(0.5, s);
    };

    const quad = (x, y, k, top) => {
      const base = pos.length / 3;
      pos.push(x, top, y, x + 1, top, y, x + 1, top, y + 1, x, top, y + 1);
      const u0 = (x % 64) * 0.5, v0 = (y % 64) * 0.5;
      uv.push(u0, v0, u0 + 0.5, v0, u0 + 0.5, v0 + 0.5, u0, v0 + 0.5);
      const s = shadeAt(Math.floor(x), Math.floor(y)) * k;
      c.setRGB(s, s, s);
      for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const k = tileKind(map, x, y);
        if (k === "floor") {
          const t = map.t(x, y);
          quad(x, y, t === T.PLAZA ? 1.04 : t === T.PATH ? 1.0 : 1, groundY);
        } else if (k === "wall") {
          wallInst.push([x, y]);
          // 벽 아래 바닥이 없어도 어둡게 깔아 둠 (틈 방지)
          if (tileKind(map, x, y + 1) === "void") quad(x, y, 0.35, groundY);
        } else if (k === "water") {
          waterTiles.push([x, y]);
        } else if (k === "pit") {
          pitTiles.push([x, y]);
        }
      }
    }

    // 바닥 메시 (마을은 재질 3개를 하나로 합치기 위해 정점 색 + 텍스처 아틀라스 대신 단색 근사)
    if (pos.length) {
      const geo = new BufferGeometry();
      geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
      geo.setAttribute("uv", new Float32BufferAttribute(uv, 2));
      geo.setAttribute("color", new Float32BufferAttribute(col, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const mat = new MeshStandardMaterial({
        map: floorTex, vertexColors: true, roughness: 0.94, metalness: 0.02,
      });
      mat.userData.ownMat = true;
      this.group.add(new Mesh(geo, mat));
      // 마을: 잔디·길을 색으로 구분 (같은 바닥 위에 얇은 오버레이)
      if (G.kind === "town") this.buildTownOverlays(map, grassTex, pathTex, waterTex(P.water));
    }

    // 벽: 이어 붙은 덩어리. 이웃과 맞닿는 면은 그리지 않아 건물처럼 붙어 보인다.
    if (wallInst.length) {
      const geo = buildWallMesh(map, wallInst, G.kind === "town" ? 1.2 : 1.5);
      const mat = new MeshStandardMaterial({ map: wallTex, roughness: 0.9, metalness: 0.04, vertexColors: true });
      mat.userData.ownMat = true;
      const wallMesh = new Mesh(geo, mat);
      this.group.add(wallMesh);
      this.wallMesh = wallMesh;
      this.wallMat = mat;
      this.wallBaseOpacity = 1;
    }

    // 물: 반투명 평면 + 흐르는 UV
    if (waterTiles.length) {
      const wt = waterTex(P.water ?? "#3a86c0");
      wt.repeat.set(2, 2);
      const mat = new MeshStandardMaterial({ map: wt, transparent: true, opacity: 0.86, roughness: 0.15, metalness: 0.4, emissive: new Color(P.water ?? "#3a86c0"), emissiveIntensity: 0.18 });
      mat.userData.ownMat = true;
      this.waterMats.push(wt);
      const geo = mergedQuads(waterTiles, -0.14);
      this.group.add(new Mesh(geo, mat));
    }
    // 구덩이: 아래로 파인 어두운 면
    if (pitTiles.length) {
      const mat = new MeshBasicMaterial({ color: 0x05040a });
      mat.userData.ownMat = true;
      this.group.add(new Mesh(mergedQuads(pitTiles, -0.6), mat));
    }

    this.buildProps(G, P);
  }

  /** 마을 잔디/길 위에 얇게 덮는 색면 (같은 메시 위에 z-fighting 없이) */
  buildTownOverlays(map, grassTex, pathTex, waterT) {
    const groups = new Map();
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const t = map.t(x, y);
      if (t === T.GRASS || t === T.PATH || t === T.PLAZA) {
        const k = t === T.GRASS ? "g" : t === T.PATH ? "p" : null;
        if (!k) continue;
        if (!groups.has(k)) groups.set(k, []);
        groups.get(k).push([x, y]);
      }
    }
    for (const [k, tiles] of groups) {
      if (!tiles.length) continue;
      const tex = k === "g" ? grassTex : pathTex;
      const mat = new MeshStandardMaterial({ map: tex, roughness: k === "g" ? 0.98 : 0.92, transparent: true, opacity: k === "g" ? 0.92 : 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      mat.userData.ownMat = true;
      this.group.add(new Mesh(mergedQuads(tiles, OVERLAY_Y), mat));
    }
  }

  /** 지형지물: 3D 도형으로 만든 소품. 텍스처 없는 단색 + 발광으로 HD-2D 느낌 */
  buildProps(G, P) {
    const accent = G.zone?.accent ?? "#8a6aff";
    const add = (mesh, x, y, opts = {}) => {
      mesh.position.set(x, opts.h ?? 0, y);
      if (opts.rot) mesh.rotation.y = opts.rot;
      if (opts.scale) mesh.scale.setScalar(opts.scale);
      this.group.add(mesh);
      return mesh;
    };
    const glowAt = (x, y, r, color, a, height = 0.8) => {
      const sp = new Sprite(new SpriteMaterial({ map: glowSprite(color), transparent: true, opacity: a, blending: AdditiveBlending, depthWrite: false }));
      sp.position.set(x, height, y);
      sp.scale.set(r, r, 1);
      this.group.add(sp);
      return sp;
    };

    for (const o of G.objects ?? []) {
      const x = o.x / 32, z = o.y / 32;
      switch (o.kind) {
        case "torch": {
          const post = add(new Mesh(new CylinderGeometry(0.06, 0.09, 1.1, 6), matte("#3a2a1a")), x, z, { h: 0.55 });
          const flame = glowAt(x, z, 1.5 + Math.random() * 0.2, G.zone?.torchColor ?? "#ff9a3a", 0.85, 1.15);
          this.animated.push({ kind: "flicker", obj: flame, base: 1.5, t: Math.random() * 6 });
          break;
        }
        case "campfire": {
          const ring = add(new Mesh(new TorusGeometry(0.32, 0.07, 6, 10), matte("#4a4038")), x, z, { h: 0.05, rot: 0 });
          ring.rotation.x = Math.PI / 2;
          const fire = glowAt(x, z, 2.2, "#ff8a30", 0.9, 0.6);
          this.animated.push({ kind: "flicker", obj: fire, base: 2.2, t: Math.random() * 6 });
          break;
        }
        case "lamp": {
          add(new Mesh(new CylinderGeometry(0.05, 0.07, 1.9, 6), matte("#3a2a1a")), x, z, { h: 0.95 });
          const g = glowAt(x, z, 1.6, "#ffd890", 0.8, 1.95);
          this.animated.push({ kind: "flicker", obj: g, base: 1.6, t: Math.random() * 6 });
          break;
        }
        case "portal": {
          const color = o.color === "town" ? "#5aff8a" : o.color === "dungeon2" ? "#ff4a8a" : o.color === "dungeon3" ? "#5ad0ff" : o.color === "dungeon4" ? "#ffd35a" : o.id === "safe" || o.id === "victory" ? "#ffe080" : accent;
          const ring = add(new Mesh(new TorusGeometry(0.62, 0.1, 8, 24), new MeshStandardMaterial({ color, emissive: new Color(color), emissiveIntensity: 2.2, roughness: 0.4 })), x, z, { h: 0.85 });
          ring.rotation.x = 0;
          const disc = add(new Mesh(new PlaneGeometry(1.1, 1.1), new MeshBasicMaterial({ color, transparent: true, opacity: 0.22, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })), x, z, { h: 0.85 });
          const g = glowAt(x, z, 3.2, color, 0.55, 0.9);
          this.animated.push({ kind: "portal", ring, disc, glow: g, t: Math.random() * 6 });
          break;
        }
        case "fountain": {
          add(new Mesh(new CylinderGeometry(1.0, 1.1, 0.28, 14), matte("#8890a0")), x, z, { h: 0.14 });
          const water = add(new Mesh(new CylinderGeometry(0.85, 0.85, 0.06, 14), new MeshStandardMaterial({ color: "#4a9ae0", emissive: new Color("#2a6ab0"), emissiveIntensity: 0.5, roughness: 0.2, metalness: 0.3 })), x, z, { h: 0.3 });
          add(new Mesh(new CylinderGeometry(0.12, 0.16, 0.7, 8), matte("#a0a8b8")), x, z, { h: 0.65 });
          glowAt(x, z, 2.4, "#7ac8ff", 0.4, 0.7);
          break;
        }
        case "crystal": {
          const c = o.c ?? accent;
          const m = add(new Mesh(new ConeGeometry(0.24, 1.1, 5), new MeshStandardMaterial({ color: c, emissive: new Color(c), emissiveIntensity: 1.4, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.92 })), x, z, { h: 0.55 });
          m.rotation.z = (Math.random() - 0.5) * 0.3;
          glowAt(x, z, 1.8, c, 0.5, 0.7);
          break;
        }
        case "column": {
          add(new Mesh(new CylinderGeometry(0.42, 0.48, 2.4, 10), stoneMat(P.wall)), x, z, { h: 1.2 });
          add(new Mesh(new BoxGeometry(1.05, 0.18, 1.05), stoneMat(P.wall)), x, z, { h: 0.09 });
          break;
        }
        case "statue": {
          add(new Mesh(new BoxGeometry(0.8, 0.35, 0.8), stoneMat(P.wall)), x, z, { h: 0.17 });
          const body = add(new Mesh(new CylinderGeometry(0.22, 0.28, 1.2, 7), matte("#a8a8b8")), x, z, { h: 0.95 });
          add(new Mesh(new SphereGeometry(0.18, 8, 6), matte("#c0c0cc")), x, z, { h: 1.62 });
          break;
        }
        case "sign": {
          add(new Mesh(new CylinderGeometry(0.05, 0.05, 0.9, 5), matte("#5a3a20")), x, z, { h: 0.45 });
          add(new Mesh(new BoxGeometry(0.75, 0.34, 0.07), matte("#9a6a3a")), x, z, { h: 0.98 });
          break;
        }
        case "dummy": {
          add(new Mesh(new CylinderGeometry(0.07, 0.07, 1.2, 5), matte("#5a3a20")), x, z, { h: 0.6 });
          add(new Mesh(new BoxGeometry(0.5, 0.7, 0.3), matte("#c8a850")), x, z, { h: 0.95 });
          add(new Mesh(new SphereGeometry(0.15, 7, 5), matte("#d8b860")), x, z, { h: 1.45 });
          break;
        }
        case "tree": {
          add(new Mesh(new CylinderGeometry(0.09, 0.13, 0.8, 6), matte("#5a3a20")), x, z, { h: 0.4 });
          const greens = ["#3e8a36", "#3a7e4a", "#5e8a2a"];
          const gcol = greens[(o.v ?? 0) % 3];
          for (const [dx, dz, r, hh] of [[0, 0, 0.55, 1.15], [-0.22, 0.1, 0.4, 1.0], [0.22, -0.08, 0.42, 1.05], [0, 0, 0.36, 1.55]]) {
            add(new Mesh(new SphereGeometry(r, 7, 6), matte(gcol)), x + dx, z + dz, { h: hh });
          }
          break;
        }
        case "npc": {
          add(new Mesh(new CylinderGeometry(0.2, 0.26, 0.9, 7), matte("#6a5a48")), x, z, { h: 0.45 });
          glowAt(x, z, 1.2, "#9ef0a0", 0.22, 0.9);
          break;
        }
        case "flag": {
          add(new Mesh(new CylinderGeometry(0.045, 0.045, 1.6, 5), matte("#5a4a3a")), x, z, { h: 0.8 });
          const col = (o.c ?? "").includes("red") ? "#c03a4a" : "#3a6ac0";
          const cloth = add(new Mesh(new PlaneGeometry(0.7, 0.45), new MeshStandardMaterial({ color: col, side: DoubleSide, roughness: 0.9 })), x + 0.36, z, { h: 1.32 });
          this.animated.push({ kind: "flag", obj: cloth, t: Math.random() * 6 });
          break;
        }
        case "starchart": {
          add(new Mesh(new BoxGeometry(0.5, 1.5, 0.5), matte("#1a1630")), x, z, { h: 0.75 });
          const g = glowAt(x, z, 3.0, "#b890ff", 0.4, 1.7);
          this.animated.push({ kind: "pulse", obj: g, base: 3.0, t: Math.random() * 6 });
          break;
        }
        case "pvpzone": {
          const ring = add(new Mesh(new TorusGeometry(2.9, 0.06, 6, 40), new MeshBasicMaterial({ color: "#ffd25a", transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false })), x, z, { h: 0.06 });
          ring.rotation.x = Math.PI / 2;
          this.animated.push({ kind: "spin", obj: ring, speed: 0.25 });
          break;
        }
        case "circle": {
          // 룬 마법진: 지면에 깔리는 원형 데칼 (가산 혼합, 낮은 불투명도)
          const tex = runeTex(o.c ?? accent);
          const disc = add(new Mesh(new PlaneGeometry(5.0, 5.0), new MeshBasicMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.42, blending: AdditiveBlending, depthWrite: false, side: DoubleSide })), x, z, { h: 0.04 });
          disc.rotation.x = -Math.PI / 2;
          this.animated.push({ kind: "spin", obj: disc, speed: 0.12 });
          break;
        }
        case "floorfx": {
          // 바닥 무늬: 큰 링 대신 바닥에 눌어붙은 작은 얼룩 데칼
          const tex = floorDecalTex(o.t ?? "moss", o.c ?? accent);
          const d = add(new Mesh(new PlaneGeometry(1.4, 1.4), new MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.5, depthWrite: false, side: DoubleSide })), x, z, { h: 0.03 });
          d.rotation.x = -Math.PI / 2;
          d.rotation.z = (o.v ?? 0) * 0.01;
          break;
        }
        case "wfount": {
          add(new Mesh(new BoxGeometry(0.9, 1.6, 0.3), stoneMat(P.wall)), x, z, { h: 0.8 });
          glowAt(x, z, 1.4, o.c === "red" ? "#ff6040" : "#60b0ff", 0.5, 0.9);
          break;
        }
        case "sarco": {
          add(new Mesh(new BoxGeometry(1.3, 0.6, 0.7), stoneMat(["#bca878", "#8a7a50", "#e8d8b0", "#544a2c"])), x, z, { h: 0.3 });
          if (!o.opened) glowAt(x, z, 1.0, "#5affe0", 0.35, 0.65);
          break;
        }
        case "spikes": break;
        case "prop": case "dprop": case "deco": break;
        default: break;
      }
    }
    // 마을 배경 건물: 벽 타일이 이미 있으므로 별도 처리 없음
  }

  /** 벽 투명도: 카메라가 벽에 막혔을 때만 살짝 비춘다 */
  setOcclusion(k) {
    const m = this.wallMat;
    if (!m) return;
    const want = Math.max(0.2, Math.min(1, k));
    if (Math.abs((m.userData.occ ?? 1) - want) < 0.01) return;
    m.userData.occ = want;
    m.transparent = want < 0.99;
    m.opacity = want;
    m.depthWrite = want > 0.99;
    m.needsUpdate = true;
  }

  /** 매 프레임 소품 애니메이션 (횃불 흔들림·포탈 회전·깃발) */
  update(t, dt) {    for (const a of this.animated) {
      if (a.kind === "flicker") {
        const k = 0.88 + Math.sin(t * 9 + a.t) * 0.08 + Math.sin(t * 23.7 + a.t * 2) * 0.05;
        a.obj.scale.set(a.base * k, a.base * k, 1);
        a.obj.material.opacity = 0.72 + Math.sin(t * 13 + a.t) * 0.12;
      } else if (a.kind === "portal") {
        a.ring.rotation.z = t * 0.8;
        a.disc.rotation.y = t * 0.6;
        a.disc.material.opacity = 0.16 + Math.sin(t * 3 + a.t) * 0.06;
        const k = 1 + Math.sin(t * 2.4 + a.t) * 0.08;
        a.glow.scale.set(3.2 * k, 3.2 * k, 1);
      } else if (a.kind === "spin") {
        a.obj.rotation.z = t * a.speed;
      } else if (a.kind === "flag") {
        a.obj.rotation.y = Math.sin(t * 1.7 + a.t) * 0.18;
      } else if (a.kind === "pulse") {
        const k = 1 + Math.sin(t * 1.4 + a.t) * 0.1;
        a.obj.scale.set(a.base * k, a.base * k, 1);
      }
    }
    for (const m of this.waterMats) { m.offset.x = (t * 0.02) % 1; m.offset.y = (t * 0.013) % 1; }
  }
}

const matteCache = new Map();
function matte(color) {
  if (matteCache.has(color)) return matteCache.get(color);
  const m = new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.06 });
  matteCache.set(color, m);
  return m;
}
const stoneCache = new Map();
function stoneMat(palette) {
  const key = palette.join(",");
  if (stoneCache.has(key)) return stoneCache.get(key);
  const m = new MeshStandardMaterial({ color: palette[1] ?? "#6a6a78", roughness: 0.92, metalness: 0.03 });
  stoneCache.set(key, m);
  return m;
}

/** 벽 덩어리: 이웃한 벽과 맞닿는 면은 건너뛰고 바깥면만 만든다 */
function buildWallMesh(map, tiles, baseH) {
  const set = new Set(tiles.map(([x, y]) => x + "," + y));
  const isWall = (x, y) => set.has(x + "," + y);
  const pos = [], uv = [], col = [], idx = [];
  const c = new Color();
  // 위/아래 면 없이 네 방향 옆면 + 윗면만
  for (const [tx, tz] of tiles) {
    const hash = ((tx * 73856093) ^ (tz * 19349663)) >>> 0;
    const jitter = 0.88 + ((hash % 1000) / 1000) * 0.24;
    const h = baseH * jitter;
    const x0 = tx, x1 = tx + 1, z0 = tz, z1 = tz + 1;
    // +Z (남쪽) 면
    if (!isWall(tx, tz + 1)) {
      const b = pos.length / 3;
      pos.push(x0, 0, z1, x1, 0, z1, x1, h, z1, x0, h, z1);
      uv.push(tx * 0.5, 0, tx * 0.5 + 0.5, 0, tx * 0.5 + 0.5, h * 0.5, tx * 0.5, h * 0.5);
      const s = 0.95; c.setRGB(s, s, s);
      for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    // -Z (북쪽) 면
    if (!isWall(tx, tz - 1)) {
      const b = pos.length / 3;
      pos.push(x1, 0, z0, x0, 0, z0, x0, h, z0, x1, h, z0);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      c.setRGB(0.68, 0.68, 0.7);
      for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    // +X (동쪽) 면
    if (!isWall(tx + 1, tz)) {
      const b = pos.length / 3;
      pos.push(x1, 0, z1, x1, 0, z0, x1, h, z0, x1, h, z1);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      c.setRGB(0.84, 0.84, 0.86);
      for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    // -X (서쪽) 면
    if (!isWall(tx - 1, tz)) {
      const b = pos.length / 3;
      pos.push(x0, 0, z0, x0, 0, z1, x0, h, z1, x0, h, z0);
      uv.push(0, 0, 1, 0, 1, 1, 0, 1);
      c.setRGB(0.76, 0.76, 0.78);
      for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
    // 윗면
    {
      const b = pos.length / 3;
      pos.push(x0, h, z0, x0, h, z1, x1, h, z1, x1, h, z0);
      uv.push(0, 0, 0, 1, 1, 1, 1, 0);
      c.setRGB(1, 1, 1);
      for (let i = 0; i < 4; i++) col.push(c.r, c.g, c.b);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** 타일 목록 → 위를 향한 병합 평면 (물/구덩이) */function mergedQuads(tiles, y) {
  const pos = [], uv = [], idx = [];
  tiles.forEach(([x, z], i) => {
    const b = i * 4;
    const yy = y + (((x * 31 + z * 17) % 7) / 7) * 0.03;
    pos.push(x, yy, z, x + 1, yy, z, x + 1, yy, z + 1, x, yy, z + 1);
    uv.push(0, 0, 1, 0, 1, 1, 0, 1);
    idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
