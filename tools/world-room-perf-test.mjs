import assert from "node:assert/strict";
import { World } from "../server/game/world.js";

const world = new World();
clearInterval(world.loop);
world.loop = null;

let idleTicks = 0, idleFlushes = 0, activeTicks = 0, activeFlushes = 0;
const now = Date.now();
const idleRoom = {
  id: "idle-test", kind: "dungeon", createdAt: now, players: new Map(), events: [{ e: "stale" },
  tick() { idleTicks++; }, flush() { idleFlushes++; },
};
const activeRoom = {
  id: "active-test", kind: "dungeon", createdAt: now, players: new Map([[1, {}]]), events: [],
  tick() { activeTicks++; }, flush() { activeFlushes++; },
};
const expiredRoom = {
  id: "expired-test", kind: "dungeon", createdAt: now - 6000, players: new Map(), events: [],
  tick() { throw new Error("expired empty room must not tick"); }, flush() { throw new Error("expired empty room must not flush"); },
};
world.rooms.set(idleRoom.id, idleRoom);
world.rooms.set(activeRoom.id, activeRoom);
world.rooms.set(expiredRoom.id, expiredRoom);
world.tick();

assert.equal(idleTicks, 0, "empty room skips simulation");
assert.equal(idleFlushes, 0, "empty room skips serialization/flush");
assert.equal(idleRoom.events.length, 0, "events without recipients are discarded");
assert.equal(activeTicks, 1, "active room continues simulation");
assert.equal(activeFlushes, 1, "active room still flushes");
assert.ok(!world.rooms.has(expiredRoom.id), "expired empty room is reclaimed in the same pass");

// Chat fanout is room-local, not a scan over every online account.
const room = {
  players: new Map(),
};
let a = 0, b = 0, outside = 0;
const sender = { userId: "sender", name: "Sender", mutedUntil: 0, chatTimes: [], unit: { room } };
const peer = { userId: "peer", unit: { room }, send() { b++; } };
const senderUnit = { session: { send() { a++; } } };
room.players.set(1, senderUnit);
room.players.set(2, peer);
world.sessions.set("outside", { userId: "outside", unit: { room: { players: new Map() } }, send() { outside++; } });
world.chat(sender, "performance test");
assert.equal(a, 1);
assert.equal(b, 1);
assert.equal(outside, 0, "other rooms are not traversed or notified");

clearInterval(world.loop);
console.log("WORLD ACTIVE-ROOM / ROOM-LOCAL CHAT TESTS: ALL PASS");
