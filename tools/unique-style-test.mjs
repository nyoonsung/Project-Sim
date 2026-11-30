import assert from "node:assert/strict";
import { UNIQUES, UNIQUE_BOSS_LOCATIONS, uniqueDepth, uniqueSkin } from "../shared/uniques.js";
import { BOSSES } from "../shared/zones.js";
import { CONSTELLATIONS } from "../shared/astra.js";
import { makeItem, rollUnique, RARITY_COLOR } from "../shared/items.js";

const bosses = Object.values(UNIQUES);
assert.equal(bosses.length, 66, "보스 유니크 66종이 유지되어야 합니다.");
assert.deepEqual(Object.keys(UNIQUES).sort(), Object.keys(BOSSES).sort(), "모든 보스는 유니크 아이템 하나와 정확히 대응해야 합니다.");
assert.equal(RARITY_COLOR["유니크"], "#f044ff", "유니크 색은 전설과 구분되는 마젠타여야 합니다.");
assert.equal(UNIQUE_BOSS_LOCATIONS.skeleton_lord.dungeon, 1);
assert.equal(UNIQUE_BOSS_LOCATIONS.skeleton_lord.floor, 10);
assert.equal(UNIQUE_BOSS_LOCATIONS.skeleton_lord.depth, 10);
assert.equal(UNIQUE_BOSS_LOCATIONS.rift_harbinger.dungeon, 2);
assert.equal(UNIQUE_BOSS_LOCATIONS.rift_harbinger.floor, 5);
assert.equal(UNIQUE_BOSS_LOCATIONS.rift_harbinger.depth, 105);
assert.equal(UNIQUE_BOSS_LOCATIONS.tb_memory_king.floor, 30);
assert.equal(UNIQUE_BOSS_LOCATIONS.tb_memory_king.depth, 260);
assert.equal(UNIQUE_BOSS_LOCATIONS.ab_ophiuchus.floor, 65);
assert.equal(UNIQUE_BOSS_LOCATIONS.ab_ophiuchus.depth, 325);
for (const [bossId, loc] of Object.entries(UNIQUE_BOSS_LOCATIONS)) {
  assert.ok(UNIQUES[bossId], bossId + " 위치가 존재하지 않는 유니크 ID를 가리킵니다.");
  assert.equal(loc.depth, uniqueDepth(loc.dungeon, loc.floor), bossId + " 누적 깊이 계산이 일치하지 않습니다.");
}
assert.ok(!UNIQUE_BOSS_LOCATIONS.void_emperor, "던전 층표에 등록되지 않은 특수 보스의 획득 위치를 임의로 만들면 안 됩니다.");
for (const item of bosses) {
  assert.ok(item.art && item.col && item.hi && item.dark, item.id + " 전용 아이콘 팔레트/문양이 없습니다.");
  const drop = rollUnique(() => 0.5, { boss: item.id, dungeon: 5, floor: 65, cls: "adventurer" });
  assert.ok(drop, item.id + " 보스 유니크가 생성되지 않습니다.");
  assert.equal(drop.unique, item.id, item.id + " 보스가 다른 보스의 유니크를 받았습니다.");
  assert.equal(drop.name, item.name, item.id + " 아이템명이 정의와 다릅니다.");
  assert.equal(drop.slot, item.slot, item.id + " 아이템 부위가 정의와 다릅니다.");
  assert.equal(drop.rarity, "유니크");
}
assert.equal(rollUnique(() => 0.5, { boss: "not_a_boss" }), null);
assert.equal(makeItem({ slot: "helmet", rarity: "유니크", ilvl: 50 }), null, "보스 ID 없는 유니크 생성은 금지");
assert.equal(makeItem({ slot: "helmet", rarity: "유니크", ilvl: 50, unique: "giant_slime" }), null, "잘못된 부위의 유니크 생성은 금지");
const skin = uniqueSkin(bosses.map((item) => item.id));
assert.equal(skin.gear.length, 66, "모든 유니크 장착 외형을 만들어야 합니다.");
for (const item of skin.gear) assert.ok(item.slot && item.art && item.col && item.hi && item.dark, item.id + " 외형 누락");
for (const slot of ["weapon", "offhand", "helmet", "armor", "trinket"]) assert.ok(bosses.some((item) => item.slot === slot));
const zodiacVisuals = CONSTELLATIONS.map((sign) => {
  const item = UNIQUES["ab_" + sign.key];
  if (!item?.head || !item?.back || !item?.aura) throw new Error(sign.name + " 성좌 외형 설정이 누락되었습니다.");
  return [item.head, item.back, item.aura].join("|");
});
assert.equal(new Set(zodiacVisuals).size, CONSTELLATIONS.length, "13개 성좌는 서로 구분되는 장착 외형 조합을 가져야 합니다.");
for (const sign of CONSTELLATIONS) {
  const item = UNIQUES["ab_" + sign.key];
  const bossName = sign.id === 13 ? "오피우코스" : sign.star;
  assert.ok(item && item.name.includes(bossName), sign.name + " 보스명이 유니크 아이템명에 들어가야 합니다.");
}
console.log("보스 유니크 66종의 1:1 드롭·아이템명·장착 외형 검증 완료");
