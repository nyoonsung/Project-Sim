// 3D 렌더러 성능 측정 도구
//   node tools/perf-3d.mjs            → 번들 크기 + 측정 안내 출력
//   node tools/perf-3d.mjs --json     → 기계가 읽는 JSON
//
// 브라우저 안에서의 FPS·프레임 시간은 브라우저에서만 잴 수 있다.
// 그래서 이 스크립트는 (1) 내려받는 양(번들 크기)을 재고
// (2) 브라우저에서 그대로 붙여 넣어 실행할 수 있는 수집 코드를 출력한다.
//
// 사용법(브라우저):
//   1) 데모/배포 페이지를 연다 (?gfx=3d 로 3D 강제)
//   2) 콘솔에 아래 출력된 코드를 붙여 넣는다
//   3) 결과 객체를 이 스크립트에 --from <파일> 로 넘기면 표로 정리한다
import { readFileSync, existsSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const json = process.argv.includes("--json");

/** 후보 경로에서 처음 존재하는 파일 크기를 잰다 */
function size(paths) {
  for (const p of paths) {
    const full = join(root, p);
    if (!existsSync(full)) continue;
    const buf = readFileSync(full);
    return { path: p, raw: buf.length, gzip: gzipSync(buf).length };
  }
  return null;
}

const targets = [
  ["게임 본체(2D 포함)", ["public/__demo/game.js", "cf-dist/js/game.js"]],
  ["3D 청크(지연 로딩)", ["public/__demo/render3d/index.js", "cf-dist/js/render3d/index.js"]],
  ["three.js 모듈", ["public/vendor/three/three.module.js"]],
  ["three.js 코어", ["public/vendor/three/three.core.js"]],
  ["CSS", ["public/__demo/game.css", "cf-dist/css/game.css"]],
];

const rows = [];
for (const [name, paths] of targets) {
  const s = size(paths);
  rows.push({ name, ...(s ?? { path: null, raw: 0, gzip: 0 }) });
}

const kb = (n) => (n / 1024).toFixed(1) + " KB";
const mb = (n) => (n / 1024 / 1024).toFixed(2) + " MB";

const collector = `
// ── 3D 성능 수집 (브라우저 콘솔에 붙여 넣기) ──
// 3D 모드로 게임을 시작한 뒤 5초 이상 플레이하고 실행한다.
(() => {
  const r = window.__game?.renderer;
  if (!r || !r.engine) return console.warn("3D 렌더러가 아닙니다. 설정에서 3D로 바꾸세요.");
  const out = { frames: 0, total: 0, worst: 0, samples: [], mem: 0 };
  let last = performance.now();
  const tick = () => {
    const now = performance.now();
    const dt = now - last; last = now;
    out.frames++; out.total += dt;
    if (dt > out.worst) out.worst = dt;
    if (out.samples.length < 300) out.samples.push(Math.round(dt * 100) / 100);
    if (out.frames < 300) requestAnimationFrame(tick);
    else {
      const s = out.samples.slice().sort((a, b) => a - b);
      const info = r.engine.renderer.info;
      const result = {
        avgFrameMs: Math.round((out.total / out.frames) * 100) / 100,
        fps: Math.round((1000 / (out.total / out.frames)) * 10) / 10,
        p95FrameMs: s[Math.floor(s.length * 0.95)],
        worstFrameMs: Math.round(out.worst * 100) / 100,
        drawCalls: info.render.calls,
        triangles: info.render.triangles,
        textures: info.memory.textures,
        geometries: info.memory.geometries,
        quality: r.engine.quality,
        dpr: r.engine.renderer.getPixelRatio(),
        scene: r.engine.scene.children.length,
      };
      console.log("PERF3D", JSON.stringify(result));
      window.__perf3d = result;
    }
  };
  requestAnimationFrame(tick);
})();
`;

if (json) {
  console.log(JSON.stringify({ bundles: rows, collector: undefined }, null, 2));
} else {
  console.log("3D 렌더러 성능 측정\n");
  console.log("■ 번들 크기 (내려받는 양)");
  for (const r of rows) {
    if (!r.path) { console.log(`  - ${r.name}: (빌드 산출물 없음)`); continue; }
    console.log(`  - ${r.name}: ${kb(r.raw)} (gzip ${kb(r.gzip)})  ← ${r.path}`);
  }
  const d3 = rows.find((r) => r.name.startsWith("3D 청크"));
  if (d3?.path) {
    console.log(`\n  2D만 쓰는 사용자는 3D 청크(${kb(d3.raw)})를 내려받지 않는다.`);
  }
  const total = rows.reduce((a, r) => a + (r.path ? r.raw : 0), 0);
  console.log(`  합계(참고): ${mb(total)}`);
  console.log("\n■ 프레임 시간·FPS 수집");
  console.log("  브라우저 콘솔에서 아래 코드를 실행하면 PERF3D 로그가 찍힌다.\n");
  console.log(collector);
  console.log("  결과를 표로 정리하려면:");
  console.log("    node tools/perf-3d.mjs --from perf.json");
}
