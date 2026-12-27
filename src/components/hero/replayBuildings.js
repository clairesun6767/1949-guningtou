import { displayMetre } from "./replayWorld.js";

// Resolve Three.js raycasts immediately. Instance slots are recycled on zoom.
export function buildingCatalog(homes, sites, grid) {
  const anchors = new Map();
  for (const h of homes) {
    const base = h.id;
    if (!base) throw new Error("Missing building ID");
    if (anchors.has(base)) {
      const suffix = base + "-" + h.type;
      h.id = suffix;
      for (let n = 2; anchors.has(h.id); n++) h.id = suffix + "-" + n;
    }
    const district = sites[h.village] ?? null;
    const placement = h.outer
      ? "modern-map-proxy"
      : h.parentId
        ? "infill"
        : district
          ? "village-layout"
          : "farmstead";
    anchors.set(
      h.id,
      Object.freeze({
        id: h.id,
        parentId: h.parentId ?? null,
        position: Object.freeze(grid.toMetres(h)),
        lonLat: Object.freeze(grid.toLonLat(h)),
        widthMetres: h.size / displayMetre,
        yaw: h.yaw - Math.PI / 2,
        asset: "home" + h.type,
        district,
        source: "illustrative",
        placement,
        // The panoramas constrain the general settlement pattern only.
        individualLotVerified: false,
      }),
    );
  }

  function fromHit(hit) {
    const data = hit?.object?.userData;
    if (!data?.ids) return null;
    let index = hit.instanceId;
    if (data.faceEnds) {
      const face = hit.faceIndex;
      if (!Number.isInteger(face) || face < 0) return null;
      index = data.faceEnds.findIndex((end) => face < end);
    } else if (index >= hit.object.count) return null;
    return Number.isInteger(index)
      ? (anchors.get(data.ids[index]) ?? null)
      : null;
  }

  // Future asset providers receive the same frozen record at every detail tier.
  // No asset fetch or scene mutation occurs in the replay.
  function resolveAsset(id, provider) {
    const anchor = anchors.get(id);
    if (!anchor) return null;
    return provider?.(anchor) ?? anchor.asset;
  }
  return Object.freeze({ anchors, fromHit, resolveAsset });
}

// Preserve surveyed parcel positions. Project onto the chosen street segment
// in the same non-square ground plane as the rendered buildings.
export function alignFrontage(h, scaleZ) {
  if (!h.street) return;
  const [, , , ax, az, dx, dz] = h.street;
  const vx = dx,
    vz = dz * scaleZ;
  const len2 = vx * vx + vz * vz;
  if (!(len2 > 0)) return;
  const t = Math.max(
    0,
    Math.min(1, ((h.x - ax) * vx + (h.z - az) * scaleZ * vz) / len2),
  );
  const x = ax + dx * t,
    z = az + dz * t;
  const angle = Math.atan2(-vz, vx);
  const front =
    (x - h.x) * Math.sin(angle) + (z - h.z) * scaleZ * Math.cos(angle);
  if (!h.parentId) h.yaw = angle + Math.PI / 2 + (front < 0 ? Math.PI : 0);
  h.street = [x, z, angle];
}

// Build a small set of candidate lanes in ground coordinates. A straight
// street connection may cross another roof, especially in infilled blocks.
export function yardLane(h, homes, scaleZ, isDry) {
  if (!h.street) return null;
  const a = h.yaw - Math.PI / 2,
    fx = Math.sin(a),
    fz = Math.cos(a);
  const depth = (home) => home.size * [0.375, 0.375, 0.2275, 0.185, .23, .23][home.type];
  const gate = h.type < 2 ? 0.37 * h.size + 0.24 : depth(h) + 0.32;
  const start = [h.x + fx * gate, h.z * scaleZ + fz * gate];
  const end = [h.street[0], h.street[1] * scaleZ];
  const dx = end[0] - start[0],
    dz = end[1] - start[1];
  const distance = Math.hypot(dx, dz);
  if (distance < 0.18) return null;
  const lots = homes
    .filter(
      (o) =>
        Math.hypot(h.x - o.x, (h.z - o.z) * scaleZ) < distance + h.size + 10,
    )
    .map((o) => {
      const angle = o.yaw - Math.PI / 2;
      return {
        x: o.x,
        z: o.z * scaleZ,
        c: Math.cos(angle),
        s: Math.sin(angle),
        w: o.size * 0.49 + 0.19,
        d: depth(o) + 0.16,
      };
    });
  const blocked = ([x, z]) =>
    !isDry(x, z / scaleZ) ||
    lots.some((o) => {
      const u = x - o.x,
        v = z - o.z;
      return (
        Math.abs(u * o.c - v * o.s) < o.w && Math.abs(u * o.s + v * o.c) < o.d
      );
    });
  function clear(p, q) {
    const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.24);
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      if (blocked([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]))
        return false;
    }
    return true;
  }
  if (blocked(start)) return null;
  const forward = dx * fx + dz * fz;
  const side = dx * fz - dz * fx < 0 ? -1 : 1;
  const local = (u, v) => [
    start[0] + fz * u + fx * v,
    start[1] - fx * u + fz * v,
  ];
  const options = [[start, end]];
  for (const sign of [side, -side]) {
    const turn = sign * (h.size * 0.5 + 0.58);
    options.push([start, local(turn, 0.45), local(turn, forward), end]);
    for (const step of [0.35, 0.65]) {
      options.push([start, local(turn, forward * step), end]);
    }
  }
  let best = null,
    length = Infinity;
  for (const lane of options) {
    let cost = 0;
    for (let i = 1; i < lane.length; i++) {
      const p = lane[i - 1],
        q = lane[i];
      cost += Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (cost >= length || !clear(p, q)) {
        cost = Infinity;
        break;
      }
    }
    if (cost < length) {
      length = cost;
      best = lane;
    }
  }
  return best?.map(([x, z]) => [x, z / scaleZ]) ?? null;
}
