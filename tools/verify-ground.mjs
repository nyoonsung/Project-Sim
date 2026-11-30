// 지면 연출(장판·공격 예고)이 3D 바닥에 실제로 그려지는지 확인한다.
import { chromium } from "/opt/freecode-tools/node_modules/playwright/index.mjs";
import fs from "node:fs";
const b = await chromium.launch({ executablePath: "/usr/bin/chromium-headless-shell", args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message.split("\n")[0]));
p.on("console",m=>{ if(m.type()==="error") errs.push("C:"+m.text().slice(0,160)); });
await p.goto(process.argv[2] ?? "http://127.0.0.1:3000/__demo/?enter=1", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.fill("#lf-user", "gd" + (Date.now() % 9999)); await p.click("#lf-login");
await p.waitForTimeout(11000);
console.log(JSON.stringify(await p.evaluate(()=>{
  const r=window.__game.renderer, g=r.ground;
  // 지면 캔버스에 실제로 픽셀이 찍혔는지 (장판·예고가 있으면 0보다 큼)
  const count = (c) => {
    const d=c.ctx.getImageData(0,0,c.cv.width,c.cv.height).data;
    let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>8) n++;
    return n;
  };
  const info=r.engine.renderer.info;
  return { ox:g.ox, oy:g.oy, basePx:count(g.base), glowPx:count(g.glow),
    zones:window.__game.zones?.size, tels:window.__game.tels?.size,
    calls:info.render.calls, tris:info.render.triangles };
})));
console.log("ERR:", errs.slice(0,4).join(" | "));
fs.writeFileSync("artifacts/ground-layer.png", await p.locator("#view3d").screenshot());
await b.close();
