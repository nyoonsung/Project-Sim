import assert from "node:assert/strict";
import { CLASS_INFO } from "../shared/classes.js";
import { PATHS } from "../shared/classes2.js";
import { MONSTERS, BOSSES } from "../shared/zones.js";
import {
  HERO_VISUALS, CLASS2_VISUALS, PIXEL_OUTFITS,
  MONSTER_DESIGNS, BOSS_DESIGNS, NPC_VISUALS,
} from "../shared/visuals.js";
import { readFileSync } from "node:fs";

const sorted = (xs) => [...xs].sort();
assert.deepEqual(sorted(Object.keys(HERO_VISUALS)), sorted(Object.keys(CLASS_INFO)), "기본 모험가·1차 직업별 외형 누락");
assert.deepEqual(sorted(Object.keys(CLASS2_VISUALS)), sorted(Object.keys(PATHS)), "2차 전직 외형 누락");

for (const [id, v] of Object.entries(HERO_VISUALS)) {
  assert.ok(v.body && v.style, id + ": 기본 몸체·스타일 누락");
  assert.ok(PIXEL_OUTFITS[v.style], id + ": 픽셀 의상 프리셋 누락 (" + v.style + ")");
}
for (const [id, v] of Object.entries(CLASS2_VISUALS)) {
  assert.ok(v.body && v.style, id + ": 2차 전직 몸체·스타일 누락");
  assert.ok(PIXEL_OUTFITS[v.style], id + ": 2차 전직 의상 프리셋 누락 (" + v.style + ")");
}
for (const [name, style] of Object.entries(NPC_VISUALS)) {
  assert.ok(PIXEL_OUTFITS[style], name + ": NPC 의상 프리셋 누락 (" + style + ")");
}
assert.deepEqual(sorted(Object.keys(MONSTER_DESIGNS)), sorted(Object.keys(MONSTERS)), "일반 몬스터 외형 도감 ID 누락 또는 오타");
assert.deepEqual(sorted(Object.keys(BOSS_DESIGNS)), sorted(Object.keys(BOSSES)), "보스 외형 도감 ID 누락 또는 오타");

const atlas = JSON.parse(readFileSync(new URL("../public/assets/dt2.json", import.meta.url), "utf8"));
const atlasKeys = new Set(Object.keys(atlas));
for (const [id, v] of [...Object.entries(HERO_VISUALS), ...Object.entries(CLASS2_VISUALS)]) {
  assert.ok(atlasKeys.has(v.body + "_idle_anim_f0"), id + ": 스프라이트 아틀라스에 몸체 " + v.body + " 없음");
}
for (const [name, style] of Object.entries(NPC_VISUALS)) {
  assert.ok(style.startsWith("npc_"), name + ": NPC 전용 스타일이 아님 (" + style + ")");
}

console.log(
  "visual design checks passed: " +
  Object.keys(HERO_VISUALS).length + " base classes, " +
  Object.keys(CLASS2_VISUALS).length + " advanced paths, " +
  Object.keys(NPC_VISUALS).length + " NPC profiles, " +
  Object.keys(MONSTER_DESIGNS).length + " monsters, " +
  Object.keys(BOSS_DESIGNS).length + " bosses"
);
