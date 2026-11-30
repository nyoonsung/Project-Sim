import assert from "node:assert/strict";
import { UNIQUES, uniqueSkin } from "../shared/uniques.js";

const bosses = Object.values(UNIQUES);
assert.equal(bosses.length, 66, "보스 유니크 66종이 유지되어야 합니다.");
for (const item of bosses) {
  assert.ok(item.art && typeof item.art === "string", item.id + " 전용 아트 문양이 없습니다.");
  assert.ok(item.col && item.hi && item.dark, item.id + " 전용 색상 팔레트가 없습니다.");
}
const skin = uniqueSkin(bosses.map((item) => item.id));
assert.equal(skin.gear.length, bosses.length, "장착 외형 데이터가 모든 유니크에 생성되어야 합니다.");
for (const item of skin.gear) {
  assert.ok(item.slot && item.art && item.col && item.hi && item.dark, item.id + " 외형 데이터가 불완전합니다.");
}
for (const slot of ["weapon", "offhand", "helmet", "armor", "trinket"]) {
  assert.ok(bosses.some((item) => item.slot === slot), slot + " 부위의 보스 유니크가 존재해야 합니다.");
}
console.log("보스 유니크 전용 아트 66종 및 장착 외형 데이터 검증 완료");
