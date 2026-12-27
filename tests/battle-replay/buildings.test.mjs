import test from "node:test";
import assert from "node:assert/strict";
import { buildingCatalog } from "../../src/components/hero/replayBuildings.js";
import { replayGrid } from "../../src/components/hero/replayWorld.js";

test("roof triangles and recycled instance slots refer to the same inferred lot", () => {
  const house = {
    id: "anqi:1",
    x: 13,
    z: 7,
    y: 1,
    yaw: Math.PI / 2,
    size: 5,
    type: 2,
    village: 0,
  };
  const annex = { ...house, id: "anqi:1-annex-2", parentId: house.id, x: 18 };
  const catalog = buildingCatalog([house, annex], ["anqi"], replayGrid(15, 10));
  const ids = [house.id, annex.id];
  const roof = { userData: { ids, faceEnds: [12, 46] } };
  const near = { count: 2, userData: { ids: [...ids].reverse() } };
  const hit = (faceIndex) => catalog.fromHit({ object: roof, faceIndex });
  assert.equal(hit(11).id, house.id);
  const lot = hit(12);
  assert.equal(lot, hit(45));
  assert.equal(lot, catalog.fromHit({ object: near, instanceId: 0 }));
  near.userData.ids.reverse();
  assert.equal(lot, catalog.fromHit({ object: near, instanceId: 1 }));
  assert.equal(hit(46), null);
  assert.equal(hit(-1), null);
  assert.equal(lot.parentId, house.id);
  assert.equal(lot.placement, "infill");
  assert.equal(lot.individualLotVerified, false);
  assert.equal(lot.widthMetres, 10);
  assert.ok(Object.isFrozen(lot.position));
  assert.equal(catalog.resolveAsset(lot.id), "home2");
  assert.equal(
    catalog.resolveAsset(lot.id, (anchor) => anchor),
    lot,
  );
  assert.equal(catalog.resolveAsset("missing"), null);
});

test("duplicate legacy addresses cannot replace other buildings", () => {
  const homes = Array.from({ length: 4 }, () => ({
    id: "farm:5",
    x: 1,
    y: 2,
    z: 3,
    type: 1,
    outer: true,
    size: 5,
    yaw: 0,
  }));
  const { anchors } = buildingCatalog(homes, [], replayGrid(15, 10));
  assert.equal(anchors.size, 4);
  assert.equal(anchors.get("farm:5").placement, "modern-map-proxy");
});
