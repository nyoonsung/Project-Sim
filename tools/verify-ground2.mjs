// 전투 중 지면 예고(장판·공격 범위)가 3D 바닥 위에 보이는지 픽셀 차이로 확인
import { chromium } from "/opt/freecode-tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
const b = await chromium.launch({ executablePath: "/usr/bin/chromium-headless-shell", args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message.split("\n")[0]));
await p.goto("http://127.0.0.1:3000/__demo/?enter=1", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.fill("#lf-user", "gc" + (Date.now() % 9999)); await p.click("#lf-login");
await p.waitForTimeout(12000);
// 가짜 예고를 하나 넣어 지면 층이 그려지는지 본다 (서버 판정과 무관한 시각 검증)
const before = async () => { await p.waitForTimeout(400); return p.locator("#view3d").screenshot(); };
const a = await before();
await p.evaluate(()=>{
  const g=window.__game; const me=g.ents.get(g.you);
  g.tels.set(-999, { sh:"c", x: me.rx + 40, y: me.ry - 30, r: 70, t0: performance.now()/1000, d: 3, gh: 0 });
  g.zones.set(-998, { x: me.rx - 60, y: me.ry, r: 55 });
});
const c = await before();
fs.writeFileSync("/tmp/g-a.png", a); fs.writeFileSync("/tmp/g-c.png", c);
console.log(JSON.stringify(await p.evaluate(()=>{
  const g=window.__game.renderer.ground;
  const cnt=(cv)=>{const d=cv.ctx.getImageData(0,0,cv.cv.width,cv.cv.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>8)n++;return n;};
  return { base:cnt(g.base), glow:cnt(g.glow), baseVis:g.baseMesh.visible, glowVis:g.glowMesh.visible };
})));
console.log("ERR:", errs.slice(0,3).join(" | "));
await b.close();
