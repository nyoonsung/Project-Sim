import assert from "node:assert/strict";
import { createFramePacer } from "../public/js/frame-pacer.js";

function simulate(refreshRate, targetRate = 60, durationMs = 5000) {
  const pacer = createFramePacer();
  let rendered = 0;
  for (let t = 0; t < durationMs; t += 1000 / refreshRate) {
    if (pacer.shouldRender(t, targetRate)) rendered++;
  }
  return rendered;
}

// 60FPS target must remain close to 60 on common 60/90/120/144Hz displays.
for (const hz of [60, 90, 120, 144]) {
  const count = simulate(hz);
  assert.ok(count >= 295 && count <= 305, `60FPS cap on ${hz}Hz display: ${count}`);
}
// 30FPS fallback is also paced consistently on high-refresh displays.
for (const hz of [60, 90, 120, 144]) {
  const count = simulate(hz, 30);
  assert.ok(count >= 145 && count <= 155, `30FPS cap on ${hz}Hz display: ${count}`);
}

// A long stall must not cause multiple back-to-back catch-up renders.
{
  const p = createFramePacer();
  assert.equal(p.shouldRender(0, 60), true);
  assert.equal(p.shouldRender(16.7, 60), true);
  assert.equal(p.shouldRender(200, 60), true);
  assert.equal(p.shouldRender(201, 60), false);
  assert.equal(p.shouldRender(216.7, 60), true);
}
console.log("FRAME PACER TESTS: ALL PASS");
