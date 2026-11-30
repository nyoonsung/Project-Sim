import assert from "node:assert/strict";
import { Room } from "../server/game/room.js";
import { TILE, T } from "../shared/constants.js";
import { cacheMapObjects } from "../public/js/render/depth.js";
import { TileMap } from "../public/js/render/tiles.js";

const map = { w: 80, h: 80, tiles: new Uint8Array(80 * 80).fill(T.FLOOR), objects: [], spawns: [], start: [TILE * 10, TILE * 10], doorsOpen: true };

{
  const room = new Room({ clock: 0 }, { id: "grid-pool", kind: "dungeon", floor: 1, map });
  for (let i = 0; i < 120; i++) room.units.set(i + 1, {
    id: i + 1, type: "m", team: "m", x: 80 + (i % 20) * 56, y: 80 + Math.floor(i / 20) * 56, r: 12, dead: false,
  });
  room.rebuildMobGrid();
  const firstMap = room.mobGrid.buckets;
  const firstPool = room.mobBucketPool;
  const firstBuckets = room.mobBucketPool.slice(0, room.mobBucketUsed);
  room.tickN++;
  room.rebuildMobGrid();
  assert.equal(room.mobGrid.buckets, firstMap, "mob grid Map is reused");
  assert.equal(room.mobBucketPool, firstPool, "mob bucket pool is reused");
  for (const a of firstBuckets) assert.ok(room.mobBucketPool.includes(a), "cell arrays stay pooled");
  const found = new Set();
  room.forEachNearbyMob(80 + 5 * 56, 80 + 2 * 56, 70, u => found.add(u.id));
  const expected = [...room.units.values()].filter(u => Math.abs(u.x - (80 + 5 * 56)) <= 70 && Math.abs(u.y - (80 + 2 * 56)) <= 70);
  for (const u of expected) assert.ok(found.has(u.id), `nearby query omitted ${u.id}`);
  assert.ok(found.size < room.units.size, "nearby query avoids scanning the full mob population");
}

{
  const room = new Room({ clock: 0 }, { id: "town-grid-skip", kind: "town", floor: 0, map: { ...map, kind: "town" } });
  room.rebuildMobGrid();
  assert.equal(room.mobGrid, null, "town does not use a monster grid");
  assert.equal(room.mobBuckets.size, 0);
}

{
  const room = new Room({ clock: 0 }, { id: "flush-grid-equivalence", kind: "town", floor: 0, map: { ...map, kind: "town" } });
  room.tickN = 1;
  const captures = new Map();
  for (let i = 0; i < 36; i++) {
    const p = {
      id: i + 1, userId: "u" + i, type: "p", x: 180 + (i % 9) * 190, y: 160 + Math.floor(i / 9) * 170,
      hp: 100, maxHp: 100, facing: 0, dead: false, status: new Set(), lastSeq: 0, session: {
        sentAck: 0, meDirty: false, send: v => captures.set(i, JSON.parse(v)), sendMe: () => {},
      },
    };
    room.players.set(p.id, p);
    room.units.set(p.id, p);
  }
  room.units.set(999, { id: 999, type: "b", x: 30000, y: 30000, hp: 100, maxHp: 100, facing: 0, dead: false, status: new Set() });
  room.flush();
  assert.ok(room.flushBuckets.size > 0, "crowded room builds a spatial interest index");
  for (const [id, p] of room.players) {
    const msg = captures.get(id - 1);
    assert.ok(msg, "every fixture player receives a state message");
    const expected = [...room.units.values()].filter(u => !u.dead || u.type === "p").filter(u => {
      if (u === p || u.type === "b") return true;
      const ax = Math.abs(u.x - p.x), ay = Math.abs(u.y - p.y);
      return ax < 480 && ay < 520;
    }).filter(u => {
      if (u.type !== "p" || u === p) return true;
      const ax = Math.abs(u.x - p.x), ay = Math.abs(u.y - p.y), far = Math.max(ax, ay);
      const every = far < 300 ? 2 : far < 600 ? 3 : 5;
      return (room.tickN + u.id + p.id) % every === 0;
    }).map(u => u.id);
    const got = msg.e.map(e => e[0]);
    assert.deepEqual(new Set(got), new Set(expected), "spatial flush preserves the original visibility/throttle rules");
  }

  // 상태가 변하지 않으면 스냅샷 문자열을 재사용하고, 위치가 바뀌면 즉시 갱신한다.
  const cachedPlayer = room.players.get(1);
  const cachedWire = cachedPlayer._flushWire;
  assert.equal(typeof cachedWire, "string", "first flush creates a cached wire snapshot");
  room.tickN++;
  room.flush();
  assert.equal(cachedPlayer._flushWire, cachedWire, "unchanged player state reuses its wire snapshot");
  cachedPlayer.x += 1;
  room.tickN++;
  room.flush();
  assert.notEqual(cachedPlayer._flushWire, cachedWire, "position changes invalidate the cached wire snapshot");

}



{
  const tiles = new Uint8Array(4 * 4);
  tiles[1 * 4 + 2] = T.DOOR;
  tiles[3 * 4 + 1] = T.DOOR;
  const packedTiles = Buffer.from(tiles).toString("base64");
  const tileMap = new TileMap({ w: 4, h: 4, tiles: packedTiles, kind: "town", objects: [] }, {});
  assert.deepEqual(tileMap.doorCells, [6, 13], "visible-door lookup is pre-indexed once at map load");
}

{
  const objects = [
    { kind: "npc", id: "smith", x: 10, y: 120 },
    { kind: "torch", id: "torch", x: 20, y: 60 },
    { kind: "dummy", id: "dummy", x: 30, y: 90 },
    { kind: "campfire", id: "fire", x: 40, y: 80 },
    { kind: "portal", id: "portal", x: 50, y: 100 },
  ];
  const cached = cacheMapObjects(objects);
  assert.deepEqual(cached.sorted.map(entry => entry.object.id), ["torch", "fire", "portal", "smith"]);
  assert.deepEqual(cached.lights.map(o => o.id), ["torch", "fire"]);
  assert.ok(!cached.sorted.some(entry => entry.object.kind === "dummy"), "depth-dynamic training dummy stays in the live list");
  assert.equal(cached.pad, 20, "cached depth range includes object-specific depth offsets");
}

{
  const mapWithObjects = {
    ...map,
    objects: [
      { kind: "npc", id: "smith", x: 100, y: 100 },
      { kind: "portal", id: "gate", x: 200, y: 200 },
      { kind: "dummy", id: "target", x: 300, y: 300 },
    ],
  };
  const room = new Room({ clock: 0 }, { id: "object-index", kind: "town", floor: 0, map: mapWithObjects });
  assert.deepEqual(room.portalObjects.map(o => o.id), ["gate"], "portal index contains only portals");
  assert.equal(room.npcById.get("smith"), mapWithObjects.objects[0], "NPC lookup is indexed by id");
  assert.equal(room.trainingDummy?.dummy, true, "training dummy reference is stored once");
}

{
  const room = new Room({ clock: 0 }, { id: "projectile-counter", kind: "dungeon", floor: 1, dungeon: 2, map });
  let accepted = 0;
  for (let i = 0; i < 60; i++) {
    const p = { team: "m", fx: i < 20 ? "shadow/void-orb" : "arcane/arcane-orb", x: 100, y: 100, vx: 1, vy: 0, range: 500, r: 6, pierce: 0 };
    if (room.addProjectile(p)) accepted++;
  }
  assert.equal(accepted, 48, "enemy projectile count cap remains enforced");
  assert.equal(room.enemyProjectileCount, 48, "enemy projectile count is O(1) state");
  assert.equal(room.enemyVoidOrbCount, 8, "void orb count cap remains enforced");
  room.projectiles.length = 0;
  room.resetProjectileCounts();
  assert.equal(room.enemyProjectileCount, 0);
  assert.equal(room.enemyVoidOrbCount, 0);
}

{
  const room = new Room({ clock: 0 }, { id: "device-broadphase", kind: "dungeon", floor: 1, map });
  room.mobGrid = { cell: 96, cols: 1, buckets: new Map() };
  let queries = 0;
  room.forEachNearbyMob = (x, y, radius, visit) => { queries++; };
  room.units.clear();
  const d = { id: 50, type: "d", kind: "mine", team: "p", owner: 99, x: 120, y: 130, until: 99, o: { trigger: 24, radius: 80, pow: 1 }, dead: false };
  room.units.set(d.id, d);
  room.tickDevice(d, 1);
  assert.equal(queries, 1, "dungeon player device uses local monster query instead of whole-room scan");
}

console.log("ROOM / CROWD INTEREST PERFORMANCE TESTS: ALL PASS");
