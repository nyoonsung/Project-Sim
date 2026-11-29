// 3D 이펙트: 장판·예고는 overlay2d가 그리고, 여기서는 짧은 발광(폭발·타격 섬광)만 담당한다.
import {
  Mesh, MeshBasicMaterial, PlaneGeometry, Group, Color,
} from "/vendor/three/three.module.js";

export class Fx3D {
  constructor(scene) {
    this.scene = scene;
    this.root = new Group();
    scene.add(this.root);
    this.pool = [];
    this.active = [];
    this.time = 0;
  }

  reset() {
    for (const s of this.active) { s.mesh.visible = false; s.mat.opacity = 0; }
    this.active.length = 0;
  }

  /** 지속 장판: overlay2d가 그리므로 여기선 아무것도 하지 않는다(호출 호환용) */
  zone() {}
  zoneEnd() {}

  /** 순간 섬광 (폭발·타격). x,y = 타일 단위 */
  spark(tx, tz, color, size = 1.4, life = 0.26) {
    let s = this.pool.find((p) => !p.mesh.visible);
    if (!s) {
      const mat = new MeshBasicMaterial({ transparent: true, depthWrite: false, blending: 1, side: 2, opacity: 0 });
      const mesh = new Mesh(new PlaneGeometry(1, 1), mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 5;
      this.root.add(mesh);
      s = { mesh, mat };
      this.pool.push(s);
      if (this.pool.length > 32) { const old = this.pool.shift(); old.mesh.removeFromParent(); old.mat.dispose(); }
    }
    s.mesh.position.set(tx, 0.06, tz);
    s.mesh.visible = true;
    s.mat.color = new Color(color);
    s.mat.opacity = 0.85;
    s.t0 = this.time;
    s.life = life;
    s.max = size;
    this.active.push(s);
  }

  update(t, dt) {
    this.time = t;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const s = this.active[i];
      const k = (t - s.t0) / s.life;
      if (k >= 1) { s.mesh.visible = false; s.mat.opacity = 0; this.active.splice(i, 1); continue; }
      const g = 0.7 + k * 0.9;
      s.mesh.scale.set(s.max * g, s.max * g, 1);
      s.mat.opacity = 0.8 * (1 - k);
    }
  }

  dispose() {
    for (const s of this.pool) { s.mesh.geometry.dispose(); s.mat.dispose(); }
    this.pool.length = 0; this.active.length = 0;
    this.scene.remove(this.root);
  }
}
