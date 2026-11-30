import assert from "node:assert/strict";
import { Room } from "../server/game/room.js";
import { TILE, T } from "../shared/constants.js";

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
}

console.log("ROOM / CROWD INTEREST PERFORMANCE TESTS: ALL PASS");
