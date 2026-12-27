import test from "node:test";
import assert from "node:assert/strict";
import * as T from "three";
import {
  fieldHabitat,
  fieldTier,
} from "../../src/components/hero/replayHabitat.js";
import { updateTankTier } from "../../src/components/hero/replayLod.js";
import { MeshoptSimplifier } from "three/addons/libs/meshopt_simplifier.module.js";

test("Field transitions retain the current detail across the threshold band", () => {
  assert.equal(fieldTier(false, 8), false);
  assert.equal(fieldTier(true, 8), true);
  assert.equal(fieldTier(true, 5), false);
  assert.equal(fieldTier(false, 15), true);
});

test("Tank restores original geometry, materials and stable object at close range", async () => {
  await MeshoptSimplifier.ready;
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 3000),
    body = new T.Group(),
    tank = new T.Group();
  const source = new T.SphereGeometry(1, 32, 16);
  const part = new T.Mesh(source),
    mat = part.material;
  body.add(part);
  tank.add(body);
  tank.userData.variants = { m5a1: body };
  const inspect = (z) => {
    camera.position.z = z;
    updateTankTier([tank], camera, 720, new T.Vector3(1, 0.8, 0.67), {
      dataset: {},
    });
    return part.geometry;
  };
  const far = inspect(400);
  assert.ok(far.index.count < source.index.count);
  assert.equal(inspect(15), source);
  assert.equal(inspect(400), far);
  assert.equal(inspect(15), source);
  assert.equal(body.children[0], part);
  assert.equal(part.material, mat);
});

test("Field objects stay out of excluded areas, with stable placement on zoom", () => {
  const group = new T.Group();
  const habitat = fieldHabitat({
    group,
    scale: new T.Vector3(1, 0.8, 0.67),
    ground: { surface: () => 2 },
    openGround: (x, z) => x > 190 && z > 60,
    nearTrack: (x) => x > 399,
    route: (x, z) => z > 200,
    onTrail: () => false,
    plants: [],
    lanes: [{ x: 230, z: 130 }],
    margin: () => null,
  });
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 3000);
  for (const { x, z } of habitat.sites)
    assert.ok(x > 190 && x <= 399 && z > 60 && z <= 200);
  assert.ok(
    habitat.stats.pond > 0 && habitat.stats.tomb > 0 && habitat.stats.rock > 0,
  );
  const objects = group.children.slice();
  camera.position.set(220, 5, 90);
  assert.ok(habitat.update(camera, 720) > 0);
  camera.position.y = 700;
  assert.equal(habitat.update(camera, 720), 0);
  assert.ok(objects.every((m, i) => m === group.children[i]));
});

import {
  lowCamera,
  raisedBanks,
  drainage,
} from "../../src/components/hero/replayFarmDetail.js";
test("Low perspective lens has 18/24 display metre hysteresis relative to local terrain", () => {
  const camera = new T.PerspectiveCamera(),
    scale = new T.Vector3(1, 0.8, 0.67);
  const floor = (x, z) =>
    x === 22 && Math.abs(z - 10) < 0.001 ? 5 : -Infinity;
  camera.position.set(22, 13, 6.7);
  assert.deepEqual(lowCamera(camera, scale, floor, false), {
    low: true,
    height: 18,
  });
  camera.position.y = 15;
  assert.equal(lowCamera(camera, scale, floor, true).low, true);
  assert.equal(lowCamera(camera, scale, floor, false).low, false);
  camera.position.y = 16.2;
  assert.equal(lowCamera(camera, scale, floor, true).low, false);
  camera.position.x = -1;
  assert.equal(lowCamera(camera, scale, floor, true).height, null);
  assert.equal(
    lowCamera(new T.OrthographicCamera(), scale, floor, true).low,
    false,
  );
});

test("Field ridges project above their sampled soil without altering its position", () => {
  const surface = (x, z) => 0.1 * x + 0.025 * z,
    scale = new T.Vector3(1, 0.8, 0.67);
  const list = raisedBanks({
    paths: [],
    scale,
    surface,
    clear: () => true,
    openGround: () => true,
    nearTrack: () => false,
    route: () => false,
    rows: [[225, 147, 1.03]],
  });
  assert.ok(list.length > 0);
  const p = list[0].attributes.position;
  const heights = Array.from(
    { length: p.count },
    (_, i) => (p.getY(i) - surface(p.getX(i), p.getZ(i))) * scale.y,
  );
  assert.ok(Math.max(...heights) > 0.05 && Math.min(...heights) < 0);
});
test("Watercourses finish at the coast and include raised banks", () => {
  const group = new T.Group(),
    scale = new T.Vector3(1, 0.8, 0.67);
  const streams = drainage({
    scale,
    surface: () => 0,
    land: [
      [200, 110],
      [490, 110],
    ],
    group,
    homes: [],
    onTrail: () => false,
    nearTrack: () => false,
    add: () => {},
  });
  assert.equal(streams.mouths.length, 3);
  for (const [x, z] of streams.mouths) {
    assert.ok(Math.abs(z - 110) < 0.01);
    assert.ok(streams.mask(x, z));
  }
  for (const m of group.children) {
    m.geometry.computeBoundingBox();
    assert.ok(m.geometry.boundingBox.max.y > 0.15);
    const { position, color } = m.geometry.attributes;
    assert.equal(color.count, position.count);
    assert.equal(color.itemSize, 4);
    assert.equal(color.getW(position.count - 1), 0);
    assert.equal(color.getW(0), 0);
    assert.ok(color.getW(Math.floor(position.count / 26) * 13 + 6) > 0.9);
  }
});

import { fieldCover } from "../../src/components/hero/replayCover.js";
test("Whole fallow lots and open patches exclude roads, groves and raised rows share a mask", () => {
  const road = (x, z) => Math.floor(x) % 16 === 0 || Math.floor(z) % 14 === 0;
  const cover = fieldCover(road);
  const uses = new Set();
  for (let x = 65; x < 465; x += 16) {
    for (let z = 29; z < 260; z += 14) {
      assert.equal(cover.get(x, z), cover.get(x + 10, z + 9));
      uses.add(cover.get(x, z));
    }
  }
  assert.ok(uses.has(0) && uses.size >= 2);
  cover.grove(151, 62, 1.12, 10, 4);
  assert.equal(cover.get(151, 62), 1);
  assert.equal(cover.get(144, 62), 0);
  const banks = raisedBanks({
    paths: [],
    scale: new T.Vector3(1, 0.8, 0.67),
    surface: () => 1,
    clear: () => true,
    openGround: () => true,
    nearTrack: () => false,
    route: () => false,
    wild: cover.get,
    rows: [[151, 62, 1.12]],
  });
  assert.equal(banks.length, 0);
});

test("Yard props become visible at low altitude and retain transforms on return", () => {
  const group = new T.Group(),
    scale = new T.Vector3(1, 0.8, 0.67);
  const habitat = fieldHabitat({
    group,
    scale,
    ground: { surface: () => 1 },
    openGround: () => false,
    nearTrack: () => false,
    route: () => false,
    onTrail: () => false,
    plants: [],
    lanes: [{ x: 300, z: 130 }],
    homes: [{ x: 250, z: 144, type: 1, size: 5, yaw: 0.25 }],
    margin: () => null,
  });
  const camera = new T.PerspectiveCamera(49, 1, 0.35, 1000);
  assert.equal(habitat.stats.yard, 1);
  const prop = group.children.find((m) => m.isInstancedMesh);
  const before = prop.instanceMatrix.array.slice();
  camera.position.set(250, 400, 144 * 0.67);
  habitat.update(camera, 760);
  assert.equal(prop.visible, false);
  camera.position.y = 6;
  habitat.update(camera, 760);
  assert.equal(prop.visible, true);
  assert.ok(prop.geometry.attributes.position.count > 600);
  camera.position.y = 400;
  habitat.update(camera, 760);
  assert.equal(prop.visible, false);
  assert.deepEqual(prop.instanceMatrix.array, before);
});

test("No raised rows on a beach even if a path crosses it", () => {
  const banks = raisedBanks({
    paths: [],
    scale: new T.Vector3(1, 0.8, 0.67),
    surface: () => 1,
    clear: () => true,
    openGround: () => true,
    nearTrack: () => false,
    route: () => false,
    inland: () => false,
    rows: [[250, 144, 0.5]],
  });
  assert.equal(banks.length, 0);
});
