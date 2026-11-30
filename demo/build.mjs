// 링크(데모) 빌드: 서버 엔진 + 클라이언트를 한 파일로 묶고, 폰트를 CSS에 넣는다
//   node demo/build.mjs  →  demo/dist/
import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url)), root = join(here, ".."), out = process.env.DEMO_OUT ? join(root, process.env.DEMO_OUT) : join(here, "dist");
mkdirSync(join(out, "render3d"), { recursive: true });
const paths = [{ name: "paths", setup(b) {
  b.onResolve({ filter: /^\/shared\// }, (a) => ({ path: join(root, a.path) }));
  b.onResolve({ filter: /^\/vendor\/three\// }, (a) => ({ path: join(root, "public", a.path) }));
} }];
// 3D는 지연 로딩: 별도 파일로 묶고 three.js를 함께 넣는다 (2D만 쓰면 내려받지 않음)
await build({
  entryPoints: [join(root, "public/js/render3d/index.js")], bundle: true, format: "esm", target: "es2022", minify: true,
  outfile: join(out, "render3d/index.js"), legalComments: "eof", plugins: paths,
});
await build({
  entryPoints: [join(here, "entry.js")], bundle: true, format: "esm", target: "es2022", minify: true, outfile: join(out, "game.js"), legalComments: "eof",
  plugins: [{ name: "paths", setup(b) {
    b.onResolve({ filter: /^\/shared\// }, (a) => ({ path: join(root, a.path) }));
    b.onResolve({ filter: /^\/vendor\/three\// }, (a) => ({ path: join(root, "public", a.path) }));
    b.onResolve({ filter: /^\.\/render3d\/index\.js$/ }, () => ({ path: "./render3d/index.js", external: true }));
    b.onResolve({ filter: /(^|\/)db\.js$/ }, (a) => a.importer.includes("/server/") ? { path: join(here, "db-stub.js") } : undefined);
  } }],
});
const font = (f) => `url(data:font/woff2;base64,${readFileSync(join(root, "public/fonts", f)).toString("base64")}) format("woff2")`;
let css = readFileSync(join(root, "public/css/game.css"), "utf8")
  .replace(/url\("\/fonts\/([^"]+)"\) format\("woff2"\)/g, (_, f) => font(f));
writeFileSync(join(out, "game.css"), css);

let html = readFileSync(join(root, "public/index.html"), "utf8")
  .replace('href="/css/game.css"', 'href="game.css"')
  .replace('<script type="module" src="/js/main.js"></script>', '<script type="module" src="game.js"></script>')
  .replace("<title>Project-Sim — 던전 RPG</title>", "<title>Project-Sim — 던전 RPG (데모)</title>");

if (process.env.DEMO_DEBUG) {
  const dbg = [
    "<script>",
    'window.addEventListener("error",function(e){var d=document.getElementById("dbgerr");',
    'if(!d){d=document.createElement("pre");d.id="dbgerr";d.style.cssText="position:fixed;left:0;top:0;z-index:999999;background:#300;color:#fcc;font:11px monospace;max-width:100%;max-height:45%;overflow:auto;margin:0;padding:6px;white-space:pre-wrap";document.body.appendChild(d);}',
    'd.textContent+="ERR "+(e.message||"")+"\\n"+String((e.error&&e.error.stack)||"").split("\\n").slice(0,8).join("\\n")+"\\n";});',
    // 검증용 훅 (디버그 빌드에만 들어간다): ?enter=N → N층 던전, ?gfx=2d → 2D로 시작
    'window.addEventListener("load",function(){',
    'var q=new URLSearchParams(location.search);',
    'if(q.get("gfx")==="2d"){try{localStorage.setItem("abyss.gfx3dFail","1")}catch(e){}}',
    "var f=+q.get(\"enter\");",
    "var box=document.createElement(\"pre\");box.id=\"dbglog\";box.style.cssText=\"position:fixed;left:0;bottom:130px;z-index:999998;background:rgba(0,10,20,.8);color:#9ef;font:11px monospace;max-width:55%;max-height:26%;overflow:auto;margin:0;padding:4px\";document.body.appendChild(box);",
    "function log(m){box.textContent+=m+\"\\n\"}",
    "log(\"search=\"+location.search+\" enter=\"+f);",
    "setTimeout(function(){var d=document.getElementById(\"dbglog\"); if(d) d.remove();},25000);",
    "var tries=0, sent=0;",
    "var timer=setInterval(function(){",
    "var g=window.__game;",
    "if(g&&g.kind!==\"town\"&&g.ents){",
    "var n=0, far=1e9, me=g.ents.get(g.you);",
    "g.ents.forEach(function(e){if(e.k===\"m\"||e.k===\"b\"){n++; var d=Math.hypot(e.rx-me.rx,e.ry-me.ry); if(d<far)far=d;}});",
    "log(\"ents=\"+g.ents.size+\" mon=\"+n+\" nearest=\"+Math.round(far));",
    "}",
    "if(g&&g.ents&&tries%3===0){",
    "var me2=g.ents.get(g.you), r=g.renderer;",
    "log(\"me=\"+(me2?Math.round(me2.rx)+\",\"+Math.round(me2.ry):\"none\")+\" cam=\"+Math.round(g.cam.x)+\",\"+Math.round(g.cam.y)+\" onScreen=\"+(r&&r.units?r.units.onScreen.length:\"?\")+\" r3d=\"+(r&&r.constructor?r.constructor.name:\"?\"));",
    "if(r&&r.units&&r.units.dbg)log(\"dbg=\"+JSON.stringify(r.units.dbg)+\" first=\"+JSON.stringify([...g.ents.values()].filter(function(e){return e.k==='m'}).map(function(e){return [e.info&&e.info.m,e.dead,!!e.info]})));",
    "}",
    "log(\"t\"+tries+\" g=\"+(!!g)+\" kind=\"+(g&&g.kind)+\" net=\"+(!!(g&&g.net))+\" you=\"+(g&&g.you));",
    "if(++tries>60) return clearInterval(timer);",
    "if(!g) return;",
    "if(f&&g.net&&g.kind===\"town\"&&g.you!=null&&sent<3){sent++;log(\"send enter \"+f);try{g.net.send({t:\"enter\",floor:f})}catch(e){log(\"ERR \"+e.message)}}",
    // 던전에 들어오면 검증용으로 몬스터를 플레이어 근처에 바로 소환한다 (웨이브 대기 시간 건너뜀)
    "if(g&&g.kind!==\"town\"&&window.__world&&!window.__spawned&&g.ents){",
    "var me0=g.ents.get(g.you);",
    "if(me0){window.__spawned=1;",
    "var r=null;window.__world.rooms.forEach(function(x){if(x.players&&x.players.size&&x.id!==\"town\")r=x});",
    "if(r){r.spawnMonster(\"slime\",me0.rx+70,me0.ry-20,false,{aggro:true});r.spawnMonster(\"bat\",me0.rx-80,me0.ry+40,false,{aggro:true});r.spawnMonster(\"skeleton\",me0.rx+30,me0.ry+90,false,{aggro:true});log(\"spawned test mobs in \"+r.id)}else log(\"no room\")}",
    "}",
    "},300);",
    "});",
    "</script>",
  ].join("\n");
  html = html.replace('<script type="module" src="game.js"></script>', dbg + '\n<script type="module" src="game.js"></script>');
}
writeFileSync(join(out, "index.html"), html);
console.log("built", out);
