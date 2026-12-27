import test from "node:test";
import assert from "node:assert/strict";
import { bayParcels } from "../../src/components/hero/replayParcels.js";

const sample = (data, x, z) => {
  const k = 4 * (x * 2 + 512 * (z + 64) * 2);
  return Array.from(data.subarray(k, k + 4));
};

test("Roads bound crop identity and projected field margins", () => {
  const roads = (x, z) =>
    [40, 80, 90].some((v) => Math.abs(x - v) < 0.6) ||
    [10, 22, 55].some((v) => Math.abs(z - v) < 0.6);
  const data = bayParcels(roads);
  assert.deepEqual(data, bayParcels(roads));
  assert.deepEqual(sample(data, 40, 15), [0, 0, 0, 0]);
  assert.equal(sample(data, 22, 15)[2], 58);
  assert.equal(sample(data, 60, 15)[1], 255);
  assert.equal(sample(data, 85, 35)[0], 0);
  assert.deepEqual(
    sample(data, 60, 15).slice(0, 3),
    sample(data, 76, 20).slice(0, 3),
  );
  assert.equal(sample(data, 40.5, 15)[3], 32);
  assert.equal(sample(data, 60, 10.5)[3], 21);
  assert.equal(sample(data, 60, 15)[3], 210);
  assert.equal(sample(data, 60, 35)[3], 255);
});

test("Diagonal furrows follow the compressed map axis", () => {
  const data = bayParcels(
    (x, z) =>
      Math.abs(Math.abs(z - x) - 7) < 0.6 ||
      Math.abs(Math.abs(z + x - 160) - 40) < 0.6,
  );
  const [r, g] = sample(data, 80, 80);
  assert.ok(Math.abs((r - 127.5) / (g - 127.5) + 0.67) < 0.04);
});
