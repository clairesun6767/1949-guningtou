import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import { refineRidges } from "../../src/components/hero/replayRelief.js";
import { readFileSync } from "node:fs";

function terrain(asset) {
  const { width: w, height: h } = asset.grid;
  const geom = new T.PlaneGeometry(w - 1, h - 1, w - 1, h - 1).rotateX(
    -Math.PI / 2,
  );
  geom.setAttribute(
    "color",
    new T.Float32BufferAttribute(new Float32Array(w * h * 3), 3),
  );
  asset.heights.forEach((y, i) => geom.attributes.position.setY(i, y));
  return geom;
}
function area(g) {
  let sum = 0;
  const pos = g.attributes.position,
    ix = g.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i],
      b = ix[i + 1],
      c = ix[i + 2];
    const cross =
      (pos.getZ(b) - pos.getZ(a)) * (pos.getX(c) - pos.getX(a)) -
      (pos.getX(b) - pos.getX(a)) * (pos.getZ(c) - pos.getZ(a));
    assert.ok(cross > 0);
    sum += cross / 2;
  }
  return sum;
}
test("regional subdivision preserves source points and bounded heights", () => {
  const asset = JSON.parse(
    readFileSync(
      new URL(
        "../../public/terrain/kinmen-xiamen-regional.json",
        import.meta.url,
      ),
    ),
  );
  const g = terrain(asset),
    before = area(g),
    src = g.attributes.position.array.slice();
  const count = refineRidges(g, asset);
  assert.ok(count > 0);
  assert.equal(before, area(g));
  assert.deepEqual(src, g.attributes.position.array.slice(0, src.length));
  const min = Math.min(...asset.heights),
    max = Math.max(...asset.heights);
  for (let i = src.length / 3; i < g.attributes.position.count; i++) {
    const y = g.attributes.position.getY(i);
    assert.ok(y >= min && y <= max);
  }
  for (const attr of Object.values(g.attributes))
    assert.equal(attr.count, src.length / 3 + count);
});
test("missing triangles stay empty and shoreline edges are not subdivided", () => {
  const d = {
    grid: { width: 3, height: 3 },
    heights: [0, 0, 0, 0, 90, 0, 0, 0, 0],
    land: [1, 1, 1, 1, 1, 1, 1, 1, 1],
  };
  const g = terrain(d);
  g.setIndex([1, 4, 2]);
  assert.equal(refineRidges(g, d), 2);
  assert.equal(area(g), 0.5);
  d.land[4] = 0;
  assert.equal(refineRidges(terrain(d), d), 0);
});
