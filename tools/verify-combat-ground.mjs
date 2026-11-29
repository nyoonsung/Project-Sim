// 실제 전투에서 공격 예고(장판)가 지면 층에 그려지는지 확인
import { chromium } from "/opt/freecode-tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
const b = await chromium.launch({ executablePath: "/usr/bin/chromium-headless-shell", args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message.split("\n")[0]));
await p.goto("http://127.0.0.1:3000/__demo/?enter=1", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.fill("#lf-user", "cg" + (Date.now() % 9999)); await p.click("#lf-login");
let best = { base: 0, glow: 0, t: 0, tels: 0 };
for (let i = 0; i < 24; i++) {
  await p.waitForTimeout(600);
  // 몬스터 쪽으로 카메라를 돌려 전투를 유도
  const s = await p.evaluate(()=>{
    const g=window.__game, r=g.renderer;
    if (g.tels?.size) {
      const t=[...g.tels.values()][0];
      const me=g.ents.get(g.you);
      if (me) r.engine.yaw = Math.atan2(t.x-me.rx, t.y-me.ry);
    }
    const cnt=(cv)=>{const d=cv.ctx.getImageData(0,0,cv.cv.width,cv.cv.height).data;let n=0;for(let i=3;i<d.length;i+=4)if(d[i]>8)n++;return n;};
    return { base:cnt(r.ground.base), glow:cnt(r.ground.glow), tels:g.tels?.size ?? 0, zones:g.zones?.size ?? 0 };
  });
  if (s.base > best.base) best = { ...s, t: i };
}
console.log(JSON.stringify(best));
fs.writeFileSync("artifacts/ground-combat.png", await p.locator("#view3d").screenshot());
console.log("ERR:", errs.slice(0,3).join(" | "));
await b.close();
