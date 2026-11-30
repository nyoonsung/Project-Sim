// 마을/던전 소품이 3D에 올라갔는지 확인하는 스크립트
import { chromium } from "/opt/freecode-tools/node_modules/playwright/index.mjs";
const url = process.argv[2] ?? "http://127.0.0.1:3000/__demo/";
const user = process.argv[3] ?? "vp" + Date.now() % 10000;
const b = await chromium.launch({ executablePath: "/usr/bin/chromium-headless-shell", args:["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"] });
const p = await b.newPage({ viewport: { width: 900, height: 560 } });
const errs=[]; p.on("pageerror",e=>errs.push(e.message.split("\n")[0]));
p.on("console",m=>{ if(m.type()==="error") errs.push("C:"+m.text().slice(0,160)); });
await p.goto(url, { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.fill("#lf-user", user); await p.click("#lf-login");
await p.waitForTimeout(10000);
console.log(JSON.stringify(await p.evaluate(()=>{
  const r=window.__game.renderer, kinds={};
  for(const it of (r.props.items||[])) kinds[it.o.kind]=(kinds[it.o.kind]||0)+1;
  const info=r.engine.renderer.info;
  return { props:(r.props.items||[]).length, batches:(r.props.batches||[]).length, decals:(r.props.decals||[]).length,
    kinds, missing:(r.props.batches||[]).filter(b=>!b.entry).length,
    calls:info.render.calls, tris:info.render.triangles, units:r.units?.map?.size };
})));
console.log("ERR:", errs.slice(0,4).join(" | "));
await b.close();
