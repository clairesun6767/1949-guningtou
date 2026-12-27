import { walkSpace } from "./replayObstacles.js";
import {cattle} from "./replayCattle.js";
import {loadRelics,ornamentBatches} from "./replayRelics.js";
import {GLTFLoader} from "three/addons/loaders/GLTFLoader.js";
import {MeshoptDecoder} from "three/addons/libs/meshopt_decoder.module.js";

import { taiwuOutcrops } from "./replayTaiwu.js";
import { islandWoodland } from "./replayIsland.js";
import {fieldCover} from "./replayCover.js";
import { shoreDistance, fieldHabitat } from "./replayHabitat.js";
import { bayParcels } from "./replayParcels.js";
import { buildingCatalog, alignFrontage, yardLane } from "./replayBuildings.js";
import {
  courtyardKit,
  courtyardPlan,
  roofProfile,
  yardWallGeometry,
} from "./replayCourtyards.js";
import { displayMetre, correctBasis, projectedSpan } from "./replayWorld.js";
import network from "./kinmenRoads.json";
export const pursuitRoad = [
  [187, 99],
  [205, 123],
  [226, 128],
  [269, 152],
  [318, 174],
  [362, 193],
  [406, 214],
  [435, 253],
];

// Local reconstruction coordinates use the same east/south grid as the replay.
// Only the village centres are anchored. Individual courtyards and crops are illustrative.
export async function landscape(
  T,
  doc,
  scene,
  coast,
  features,
  ground,
  maps,
  moving,
  division,
  approach,
  regional,
  island,
  track,
  foliage,
  lakeDistance,
  satellite,
  study,
  islet,
  shorelines,
  grid, wet=()=>false, progress,
) {
  // Keep trees out of the paths and the two tank lanes. Sample in replay space.
  const roads = new Set();
  function reserve(line, dx, dz, r) {
    for (const p of line.getSpacedPoints(
      Math.max(1, Math.ceil(line.getLength() / 3)),
    )) {
      for (let i = -r; i <= r; i++)
        for (let j = -r; j <= r; j++)
          if (i * i + j * j <= r * r)
            roads.add(
              (Math.round((p.x + dx) / 3) + i) * 1000 +
                Math.round((p.z + dz) / 3) +
                j,
            );
    }
  }
  for (const unit of moving)
    for (const path of unit.paths) reserve(path.c, 0, 0, 1);
  for (const side of [-1, 1]) {
    reserve(approach, side * 12, 9, 4);
    for (const path of division.paths)
      if (path.start < 70) reserve(path.c, side * 12, 19 + side * 3, 5);
  }
  const route = (x, z) =>
    roads.has(Math.round(x / 3) * 1000 + Math.round(z / 3));

  const group = new T.Group();
  scene.add(group);
  let seed = 19491025;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const project = ([x, y]) => [
    (x - 118.289) / 0.000149,
    (24.4841 - y) / 0.0000912,
  ];
  function canvas(size) {
    const m = doc.createElement("canvas");
    m.width = m.height = size;
    return m.getContext("2d");
  }
  const ctx = canvas(2048);
  ctx.scale(3, 3);
  ctx.translate(40, 120);
  function path(ring) {
    ctx.beginPath();
    for (const p of ring) ctx.lineTo(...project(p));
    ctx.closePath();
  }
  path(coast);
  ctx.clip();
  ctx.fillStyle = "#928453";
  ctx.fillRect(-40, -120, 685, 685);
  // Irregular fields run along several axes and follow land cover masks.
  function allotments(x, z, w, h, a) {
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(a);
    const colors = [
      "#8a8045",
      "#968155",
      "#b4a16a",
      "#737538",
      "#b09a5b",
      "#717343",
      "#ada076",
      "#878947",
      "#937446",
    ];
    for (let y = -h / 2; y < h / 2;) {
      const dy = 5 + random() * 11;
      for (let u = -w / 2; u < w / 2;) {
        const dx = 9 + random() * 125;
        ctx.fillStyle = colors[Math.floor(random() * colors.length)];
        ctx.fillRect(u, y, dx, dy);
        ctx.strokeStyle = "#5a5933";
        ctx.lineWidth = 0.53;
        ctx.strokeRect(u, y, dx, dy);
        ctx.fillStyle = "#eed9a377";
        ctx.fillRect(u + 0.25, y + 0.28, dx - 0.5, 0.26);
        ctx.fillStyle = "#26331847";
        for (let b = 1; b < dy - 0.4; b += 0.87)
          ctx.fillRect(u + 0.4, y + b, dx - 0.8, 0.29);
        u += dx;
      }
      y += dy;
    }
    ctx.restore();
  }
  allotments(254, 220, 760, 760, -0.35);
  for (const feature of features) {
    const kind = feature.properties.category;
    if (
      !["forest", "agriculture", "beach", "settlement"].includes(kind) ||
      feature.geometry.type !== "Polygon"
    )
      continue;
    const ring = feature.geometry.coordinates[0];
    ctx.save();
    path(ring);
    ctx.clip();
    if (kind === "agriculture") {
      const pts = ring.map(project),
        xs = pts.map((p) => p[0]),
        zs = pts.map((p) => p[1]);
      const x = Math.min(...xs),
        z = Math.min(...zs),
        w = Math.max(...xs) - x,
        h = Math.max(...zs) - z;
      allotments(
        x + w / 2,
        z + h / 2,
        w + h * 0.8 + 10,
        h + w * 0.8 + 10,
        random() * 1.6 - 0.8,
      );
    } else {
      ctx.fillStyle =
        kind === "forest"
          ? "#475333"
          : kind === "beach"
            ? "#cfb787"
            : "#977958";
      ctx.fill();
    }
    ctx.restore();
  }
  path(coast);
  ctx.lineWidth = 13;
  ctx.strokeStyle = "#d1bb8b";
  ctx.stroke();
  const land = coast.map(project);
  function inside(x, z) {
    let ok = false;
    for (let i = 1; i < land.length; i++) {
      const [a, b] = land[i - 1],
        [c, d] = land[i];
      if (b > z !== d > z && x < a + ((c - a) * (z - b)) / (d - b)) ok = !ok;
    }
    return ok;
  }
  // A coarser land-cover texture continues across the rest of Kinmen.
  const wide = canvas(2048);
  wide.translate(160, 560);
  function outline(ring) {
    wide.beginPath();
    for (const pos of ring) wide.lineTo(...project(pos));
    wide.closePath();
  }
  outline(island);
  wide.clip();
  wide.fillStyle = "#8b844f";
  wide.fillRect(-160, -560, 2048, 2048);
  for (const feature of regional) {
    const category = feature.properties.category;
    if (
      feature.geometry.type !== "Polygon" ||
      !["agriculture", "forest", "beach", "open-ground"].includes(category)
    )
      continue;
    const ring = feature.geometry.coordinates[0];
    const points = ring.map(project),
      xs = points.map((p) => p[0]),
      zs = points.map((p) => p[1]);
    const left = Math.max(-160, Math.min(...xs)),
      right = Math.min(1500, Math.max(...xs));
    const top = Math.max(-540, Math.min(...zs)),
      bottom = Math.min(1250, Math.max(...zs));
    if (left > right || top > bottom) continue;
    wide.save();
    outline(ring);
    wide.clip();
    wide.fillStyle =
      category === "forest"
        ? "#40542c"
        : category === "beach"
          ? "#d3b785"
          : "#8f884d";
    wide.fill();
    if (category === "agriculture") {
      for (let v = top; v < bottom; v += 12)
        for (let x = left; x < right; x += 23) {
          wide.fillStyle = ["#af965f", "#a3924d", "#717c40", "#746b44"][
            Math.floor(random() * 4)
          ];
          wide.fillRect(x, v, 22, 11);
          wide.fillStyle = "#fbe39b48";
          for (let i = 1; i < 11; i += 2) wide.fillRect(x, v + i, 22, 0.7);
        }
    }
    if (category === "forest") {
      for (let i = 0; i < ((right - left) * (bottom - top)) / 19; i++) {
        wide.fillStyle = random() < 0.5 ? "#617038" : "#313f20";
        wide.beginPath();
        wide.arc(
          left + random() * (right - left),
          top + random() * (bottom - top),
          random() * 4,
          0,
          7,
        );
        wide.fill();
      }
    }
    wide.restore();
  }
  const regionalMap = new T.CanvasTexture(wide.canvas);
  maps.push(regionalMap);
  const paths = canvas(2048);
  paths.scale(3, 3);
  paths.translate(40, 120);
  paths.save();
  paths.beginPath();
  for (const p of land) paths.lineTo(...p);
  paths.closePath();
  paths.clip();
  paths.lineCap = paths.lineJoin = "round";
  const streets = new Map();
  const laneside = [];
  for (const f of features) {
    if (
      f.properties.layer !== "roads" ||
      f.geometry.type !== "LineString" ||
      /橋|堤|碼頭|機場/.test(f.properties.name || "")
    )
      continue;
    const line = f.geometry.coordinates.map(project);
    survey(line);
    const w = f.properties.category === "road-local" ? 0.72 : 1.32;
    paths.beginPath();
    for (const p of line) paths.lineTo(...p);
    for (const [width, c] of [
      [w + 0.54, "#fff6"],
      [w, "white"],
    ]) {
      paths.lineWidth = width;
      paths.strokeStyle = c;
      paths.stroke();
    }
    for (let j = 1; j < line.length; j++) {
      const [x, z] = line[j - 1],
        dx = line[j][0] - x,
        dz = line[j][1] - z,
        len = Math.hypot(dx, dz);
      for (let t = 1; t < len; t += 3.6)
        for (const side of [-1, 1]) {
          const d = side * (w * 0.5 + 1.45 + 0.5 * Math.sin(t + x));
          laneside.push([
            x + (dx * t - dz * d) / len,
            z + (dz * t + dx * d) / len,
          ]);
        }
    }
  }
  // Field paths between the open tank corridor and village lanes.
  const fieldPaths = [
    pursuitRoad,
    [
      [205, 123],
      [243, 158],
      [295, 186],
      [337, 201],
      [377, 223],
      [425, 237],
    ],
    [
      [247, 205],
      [269, 152],
      [291, 124],
    ],
    [
      [312, 226],
      [318, 174],
      [349, 146],
    ],
    [
      [377, 223],
      [406, 214],
      [428, 182],
    ],
  ];
  for (const line of fieldPaths) {
    paths.beginPath();
    for (const p of line) paths.lineTo(...p);
    paths.strokeStyle = "#ffffffcf";
    paths.lineWidth = 0.84;
    paths.stroke();
  }
  paths.restore();
  const trailMap = new T.CanvasTexture(paths.canvas);
  trailMap.anisotropy = 8;
  maps.push(trailMap);
  const mask = paths.getImageData(0, 0, 2048, 2048).data;

  const regionalYards = canvas(2048);
  regionalYards.translate(640, 560);
  regionalYards.save();
  regionalYards.beginPath();
  for (const ring of [island, islet].filter(Boolean)) {
    regionalYards.moveTo(...project(ring[0]));
    for (const coord of ring) regionalYards.lineTo(...project(coord));
    regionalYards.closePath();
  }
  regionalYards.clip("evenodd");
  regionalYards.lineCap = regionalYards.lineJoin = "round";
  for (const [w, ...coords] of network.roads) {
    regionalYards.beginPath();
    for (let j = 0; j < coords.length; j += 2)
      regionalYards.lineTo(coords[j] / 10, coords[j + 1] / 10);
    for (const [extra, opacity] of [
      [0.74, 0.19],
      [0, 0.96],
    ]) {
      regionalYards.lineWidth = w / 15 + extra;
      regionalYards.strokeStyle = "rgba(255,255,255," + opacity + ")";
      regionalYards.stroke();
    }
  }
  regionalYards.restore();
  const roadMask = regionalYards.getImageData(0, 0, 2048, 2048).data;
  const regionalTrail = (x, z) =>
    x >= -640 &&
    x < 1408 &&
    z >= -560 &&
    z < 1488 &&
    roadMask[4 * (Math.floor(x + 640) + 2048 * Math.floor(z + 560)) + 3] > 65;
  const onTrail = (x, z) =>
    regionalTrail(x, z) ||
    (x >= -40 &&
      z >= -120 &&
      x < 640 &&
      z < 555 &&
      mask[
        4 * (Math.floor((x + 40) * 3) + 2048 * Math.floor((z + 120) * 3)) + 3
      ] > 55);
  const uncultivated=fieldCover(onTrail);
  const bayFields = new T.DataTexture(bayParcels(onTrail), 512, 512);
  bayFields.magFilter = bayFields.minFilter = T.NearestFilter;
  bayFields.needsUpdate = true;
  // Sample road tangents once for infill and courtyard entrances.

  function survey(line) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        dx = line[i][0] - x,
        dz = line[i][1] - z;
      const n = Math.ceil(Math.hypot(dx, dz) / 2);
      for (let j = 0; j < n; j++) {
        const px = x + (dx * j) / n,
          pz = z + (dz * j) / n;
        const key = Math.floor(px / 25) * 10000 + Math.floor(pz / 25);
        if (!streets.has(key)) streets.set(key, []);
        streets.get(key).push([px, pz, Math.atan2(-dz, dx), x, z, dx, dz]);
      }
    }
  }
  fieldPaths.forEach(survey);
  for (const [w, ...coords] of network.roads) {
    const line = [];
    for (let j = 0; j < coords.length; j += 2)
      line.push([coords[j] / 10, coords[j + 1] / 10]);
    if (line.some(([x, z]) => x < 520 && z < 380)) survey(line);
  }
  function nearest(x, z) {
    let best = 25 * 25,
      street;
    const key = Math.floor(x / 25) * 10000 + Math.floor(z / 25);
    for (let i = -1; i <= 1; i++)
      for (let j = -1; j <= 1; j++)
        for (const pt of streets.get(key + i * 10000 + j) || []) {
          const d = (pt[0] - x) ** 2 + (pt[1] - z) ** 2;
          if (d < best) {
            best = d;
            street = pt;
          }
        }
    return street;
  }
  const placements = [],
    obstacles = [];
  // Estimate canopy density and built-up patches from the registered Sentinel-2 mosaic.
  const cover = canvas(2048);
  cover.drawImage(satellite, 0, 0, 2048, 2048);
  const rgb = cover.getImageData(0, 0, 2048, 2048).data;
  function coverAt(x, z) {
    const i =
      (Math.floor(((0.319 + x * 0.000149) * 2048) / 0.61) +
        2048 * Math.floor(((0.1659 + z * 0.0000912) * 2048) / 0.31)) *
      4;
    const r = rgb[i],
      g = rgb[i + 1],
      b = rgb[i + 2];
    return g > r * 0.94 && g > b * 1.09 && g < 135
      ? 1
      : r > 100 && r >= g && b > 62
        ? -0.5
        : 0;
  }
  // Approximate blocks and roof axes from modern World Imagery at z15/17.
  // Angles are in the replay's east/south grid. Front doors are illustrative.
  const villages = [
    [150, 54, 0.73, -0.91],
    [127, 65, -0.89, 0.7],
    [166, 84, 0.26, 0.69],
    [246, 232, 0.7, -0.82],
    [188, 201, 0.1, -0.12],
    [424, 234, -0.64, 0.94],
    [300, 323, 0.55, -0.95],
  ];
  // Indicative roof groups, not a historical household census. The 1944
  // panoramas establish the inlet and compact clusters, not individual lots.
  const sites = [
    "beishan",
    "nanshan",
    "lincuo",
    "anqi",
    "west",
    "longkou",
    "south",
  ];
  const limits = [30, 27, 22, 32, 8, 24, 10];
  const pixels = wide.getImageData(0, 0, 2048, 2048).data;
  function landPixel(x, z) {
    const n = 4 * (Math.floor(z + 560) * 2048 + Math.floor(x + 160));
    return pixels[n + 3] === 255 && pixels[n] < 201;
  }
  const solid = (x, z, r) =>
    [
      [0, 0],
      [r, 0],
      [-r, 0],
      [0, r],
      [0, -r],
    ].every(([a, b]) => landPixel(x + a, z + b));
  // Both tracks include the changing formation offset between Anqi and Lincuo.
  const lanes = [];
  for (let i = 0; i <= 620; i++)
    for (const side of [-1, 1]) lanes.push(track(39 + i / 20, side));
  for (const [i, [cx, cz, axis, cross]] of villages.entries()) {
    const local = i < 7;
    let count = 0;
    const slots = [];
    // Multiple blocks per village, mirrored across alleys. Bearings follow the local roofs.
    const blocks = [
      [
        [141, 42, 0.73],
        [147, 48, 0.69],
        [151, 55, 0.35],
        [153, 63, 0.27],
        [156, 47, -0.84],
      ],
      [
        [114, 51, 0.74],
        [119, 55, 0.72],
        [124, 61, 0.69],
        [128, 69, 0.63],
        [132, 73, -0.9],
      ],
      [
        [167, 81, 0.25],
        [163, 76, 0.67],
        [177, 84, -0.8],
      ],
      [
        [244, 202, 0.7],
        [238, 213, 0.56],
        [251, 218, -0.78],
      ],
      [
        [188, 201, 0.1],
        [195, 207, -0.12],
      ],
      [
        [424, 234, -0.64],
        [439, 242, 0.94],
        [414, 231, -0.71],
      ],
      [
        [300, 323, 0.55],
        [310, 319, -0.95],
      ],
    ][i] || [[cx, cz, axis]];

    for (const [ox, oz, theta] of blocks)
      for (let a = -6; a <= 6; a++)
        for (let b = -6; b <= 6; b++) {
          const u = a * 6.2 + (b % 2) * 2.41,
            v = b * 6.9 + Math.sin(a * 1.8) * 1.4;
          const x =
            ox +
            u * Math.cos(theta) +
            v * Math.sin(theta) +
            (random() - 0.5) * 2.9;
          const z =
            oz +
            v * Math.cos(theta) -
            u * Math.sin(theta) +
            (random() - 0.5) * 2.4;
          // Modern World Imagery reference. Keep the two long village blocks on opposite banks.
          if (i < 2) {
            const west = i === 1;
            const along = west ? z - 60 : z - 51;
            const dx = x - (west ? 123 + 0.56 * along : 148 + 0.45 * along);
            if (
              Math.abs(along) > 25 ||
              Math.abs(dx) > (west ? 19 : 20) - 0.009 * along * along ||
              lakeDistance(x, z) > 30
            )
              continue;
          }
          if (i === 2 && (x < 154 || z < 64)) continue;
          slots.push({
            x,
            z,
            yaw: theta + (b % 2 === 0 ? Math.PI : 0) + 0.095 * (random() - 0.5),
            // Prioritise groups of adjacent lots along each lane.
            rank:
              u * u +
              v * v * 0.86 +
              coverAt(x, z) * 65 +
              random() * 58 +
              (Math.abs(b) % 3 === 2 ? 175 : 0) +
              (Math.abs(a) % 4 === 3 ? 190 : 0),
          });
        }
    slots.sort((a, b) => a.rank - b.rank);
    const neighbours = [];
    for (const { x, z, yaw } of slots) {
      const type =
        i < 2
          ? random() < 0.55
            ? 3
            : 2
          : random() < 0.06
            ? 3
            : Math.floor(random() * 3);
      const size =
          (i < 2 ? 7.8 : [9, 8, 10, 8][type]) *
          displayMetre *
          (0.95 + 0.12 * random()),
        r = size * (i < 2 ? 0.67 : 0.74);
      if (onTrail(x, z)) continue;
      const street = nearest(x, z);
      const closeBy = neighbours.find((h) => Math.hypot(h.x - x, h.z - z) < 16);
      if (
        i >= 2 &&
        neighbours.length >= 3 &&
        !closeBy &&
        (!street || Math.hypot(x - street[0], z - street[1]) > 8)
      )
        continue;
      // Roof depth, projected onto the street normal in the replay grid.
      if (street) {
        const [sx, sz, angle] = street;
        const halfDepth = size * [0.398, 0.474, 0.269, 0.214][type];
        const setback =
          halfDepth *
          Math.hypot(Math.sin(angle), Math.cos(angle) / scene.scale.z);
        if (Math.hypot(x - sx, z - sz) < setback + 0.95) continue;
      }
      if (
        lakeDistance(x, z) < r + (i < 2 ? 0.7 : 2.6) ||
        !solid(x, z, r) ||
        placements.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + r)
      )
        continue;
      if (
        local &&
        ((i >= 2 && route(x, z)) ||
          lanes.some((p) => Math.hypot(x - p.x, z - p.z) < r + 7.6))
      )
        continue;
      const y = ground.surface(x, z);
      if (!Number.isFinite(y)) continue;
      const h = { x, z, r, y, yaw: yaw - Math.PI / 2, size, type, village: i };
      if (street) {
        const [sx, sz, angle] = street;
        const facing = (sx - x) * Math.sin(angle) + (sz - z) * Math.cos(angle);
        h.yaw = angle + Math.PI / 2 + (facing < 0 ? Math.PI : 0);
        h.street = street;
      }
      if (closeBy && !street) h.yaw = closeBy.yaw;
      neighbours.push(h);
      placements.push(h);
      if (local) {
        obstacles.push(h);
      }
      h.id = sites[i] + ":" + Math.round(x * 100) + ":" + Math.round(z * 100);
      if (++count >= limits[i]) break;
    }
  }
  // Infill in an independent pass, retaining the previous addresses and lane axes.
  // The target is visual mass, not an archival count of households.
  const densityTargets = [34, 32, 28, 64, 8, 48, 10];
  for (const i of [0, 1, 2, 3, 5]) {
    const district = placements.filter((h) => h.village === i);
    const seeds = district.slice();
    for (
      let pass = 0;
      pass < 72 && district.length < densityTargets[i];
      pass++
    ) {
      for (const h of seeds) {
        if (district.length >= densityTargets[i]) break;
        const a = h.yaw - Math.PI / 2,
          sign = pass % 2 ? -1 : 1;
        const off = Math.floor(pass / 2);
        const angle = off * 2.39996;
        const radius = 7 + (off - 6) * 0.35;
        const u =
          sign *
          (off < 6
            ? [4.98, 1.1, 2.4, 5.5, 6.25, 7.2][off]
            : radius * Math.cos(angle));
        const v =
          off < 6
            ? [0, 5.1, -5.3, 4.6, -4.7, 1.6][off]
            : radius * Math.sin(angle);
        const x = h.x + u * Math.cos(a) + v * Math.sin(a);
        const z = h.z + (-u * Math.sin(a) + v * Math.cos(a)) / scene.scale.z;
        const type = pass < 2 && i >= 2 ? 0 : district.length % 3 ? 2 : 3;
        const size = type === 0 ? 4.02 : 3.68,
          r = size * (type === 0 ? 0.654 : 0.577);
        if (
          !solid(x, z, r) ||
          onTrail(x, z) ||
          lakeDistance(x, z) < r + 1 ||
          (i >= 2 && route(x, z)) ||
          lanes.some((p) => Math.hypot(x - p.x, z - p.z) < r + 7.6)
        )
          continue;
        if (
          placements.some(
            (p) =>
              Math.hypot(x - p.x, (z - p.z) * scene.scale.z) <
              r + p.size * (p.type < 2 ? 0.646 : 0.568) + 0.12,
          )
        )
          continue;
        const street = nearest(x, z);
        if (
          street &&
          Math.hypot(x - street[0], (z - street[1]) * scene.scale.z) < r + 0.38
        )
          continue;
        const y = ground.surface(x, z);
        if (!Number.isFinite(y)) continue;
        const lot = {
          x,
          y,
          z,
          r,
          size,
          type,
          yaw: h.yaw + (v > 3 ? Math.PI : 0),
          village: i,
          parentId: h.id,
          id: h.id + "-annex-" + pass,
          street,
        };
        placements.push(lot);
        district.push(lot);
        obstacles.push(lot);
      }
    }
  }
  // Sparse farmsteads along the open belt inland of the north coast.
  for (let i = 0; i < 320; i++) {
    const x = 212 + random() * 1259,
      z = 0.72 * x - 100 + random() * 72;
    if (
      !inside(x, z) ||
      onTrail(x, z) ||
      !solid(x, z, 3) ||
      lakeDistance(x, z) < 6 ||
      lanes.some((p) => Math.hypot(x - p.x, z - p.z) < 9) ||
      placements.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 4.6)
    )
      continue;
    const y = ground.surface(x, z);
    if (!Number.isFinite(y)) continue;
    if (!route(x, z)) {
      const h = {
        x,
        y,
        z,
        r: 4.6,
        type: i % 3,
        size: 5.8,
        yaw: 0.46 + random() * 0.49,
      };
      placements.push(h);
      obstacles.push(h);
    }
  }
  // Satellite roof patches with street-facing axes, prefiltered to the replay shoreline.
  const regionalHomes = [];
  const occupied = new Set();
  function occupy(x, z) {
    const key = Math.round(x / 5) * 10000 + Math.round(z / 5);
    if (occupied.has(key)) return false;
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) occupied.add(key + a * 10000 + b);
    return true;
  }
  // Group peripheral farmsteads around retained satellite anchors, leaving open land between them.
  const hamlets = [];
  placements.forEach((h) => occupy(h.x, h.z));
  for (let i = 0; i < network.homes.length; i += 3) {
    const [east, south, angle] = network.homes[i],
      x = east / 10,
      z = south / 10;
    if (
      [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ].some(([a, b]) => onTrail(x + a, z + b))
    )
      continue;
    const y = ground.surface(x, z);
    if (!Number.isFinite(y) || y < 0.1 || y > 15) continue;
    if (x > 75 && x < 530 && z > -40 && z < 380) {
      if (placements.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 5))
        continue;
      const near = hamlets.find((h) => Math.hypot(h.x - x, h.z - z) < 23);
      if (!near) {
        if (
          hamlets.some((h) => Math.hypot(h.x - x, h.z - z) < 54) ||
          i % 5 !== 0
        )
          continue;
        hamlets.push({ x, z });
      }
    }
    if (!occupy(x, z)) continue;
    regionalHomes.push({
      x,
      y,
      z,
      yaw: angle / 100,
      size: 5.3 + 0.27 * (i % 4),
      type: i % 4,
      outer: true,
    });
  }
  const shoreLine=island.map(project);
  const inlandGap=(x,z)=>shoreDistance(x,z,shoreLine,scene.scale.z);
  // Do not use the clipped study-area boundary as a coast.
  for(let i=regionalHomes.length-1;i>=0;i--){
    const h=regionalHomes[i];
    if(h.x>=-68 && (inlandGap(h.x,h.z)<19 || !solid(h.x,h.z,6))) regionalHomes.splice(i,1);
  }
  const allHomes = placements.concat(regionalHomes);
  // Keep the village plan fixed. Resize before deriving walls, paths, masks
  // and meshes. Trees retain their own scale independent of the new frontage.
  const frontageScale = 0.82;
  for (const home of allHomes) {
    home.size *= frontageScale;
    if (Number.isFinite(home.r)) home.r *= frontageScale;
  }
  // Add small earth houses only on vacant, road-facing land. Keep the old
  // address set intact and count new buildings separately for the field audit.
  const earthCounts = {};
  for (const village of [0,1,2,3,5]) {
    const seeds = placements.filter(h => h.village === village);
    const tally = earthCounts[sites[village]] = {
      before:seeds.filter(h=>h.type>=2).length, added:0,
    };
    const goal = [10,10,9,15,0,13][village];
    for (let pass=0;pass<96 && tally.added<goal;pass++) {
      for (const seed of seeds) {
        if (tally.added>=goal) break;
        const angle = pass*2.399963 + seed.yaw;
        const dist = 4.6 + pass*.128;
        const x = seed.x + Math.cos(angle)*dist;
        const z = seed.z + Math.sin(angle)*dist/scene.scale.z;
        const size = 3.1+.28*Math.sin(x*4+z)**2, r = size*.62;
        const street = nearest(x,z);
        if (!street || onTrail(x,z) || route(x,z) || !solid(x,z,r+1) ||
            lakeDistance(x,z)<r+2 || !inside(x,z)) continue;
        const lot = {x,z,size,r,street,village,type:tally.added%3===1?3:2,
          yaw:seed.yaw, id:sites[village]+":earth:"+tally.added, addedEarth:true};
        alignFrontage(lot,scene.scale.z);
        const gap=Math.hypot(lot.street[0]-x,(lot.street[1]-z)*scene.scale.z);
        if(gap<r+.38 || gap>8.5 ||
          lanes.some(p=>Math.hypot(x-p.x,z-p.z)<r+7.6) ||
          allHomes.some(p=>Math.abs(p.x-x)<7 &&
            Math.hypot(p.x-x,(p.z-z)*scene.scale.z)<r+(p.r||p.size*.7)+.45)) continue;
        lot.y=ground.surface(x,z);
        if(!Number.isFinite(lot.y)) continue;
        let clear=true;
        for(let j=0;j<12;j++){
          const u=x+r*Math.cos(j*Math.PI/6),v=z+r*Math.sin(j*Math.PI/6)/scene.scale.z;
          const y=ground.surface(u,v);
          if(!Number.isFinite(y)||Math.abs(y-lot.y)>.37||route(u,v)||onTrail(u,v)) {clear=false;break}
        }
        if(!clear) continue;
        placements.push(lot);
        allHomes.push(lot);
        obstacles.push(lot);
        tally.added++;
      }
    }
  }
  // A separate infill pass only after all previous addresses are committed.
  const shedCounts={};
  for(const village of [0,1,2,3,5]){
    const seeds=placements.filter(h=>h.village===village);
    let n=0;
    const limit=[5,9,10,11,0,0][village];
    for(let pass=0;pass<360&&n<limit;pass++)for(const seed of seeds){
      if(n>=limit)break;
      const a=pass*2.39996+seed.yaw+.42, d=4.2+(pass%85)*.18;
      const x=seed.x+Math.cos(a)*d,z=seed.z+Math.sin(a)*d/scene.scale.z;
      const street=nearest(x,z),y=ground.surface(x,z);
      if(!street||!Number.isFinite(y)||!solid(x,z,3)||!inside(x,z)||lakeDistance(x,z)<4||
         route(x,z)||onTrail(x,z)||lanes.some(p=>Math.hypot(x-p.x,z-p.z)<9.5))continue;
      if(allHomes.some(p=>Math.abs(p.x-x)<8&&Math.hypot(x-p.x,(z-p.z)*scene.scale.z)<(p.r||p.size*.75)+2.1))continue;
      const lot={x,y,z,street,village,size:2.55+.14*(n%3),r:1.88,type:4+n%2,
        yaw:seed.yaw,id:sites[village]+":shed:"+n};
      alignFrontage(lot,scene.scale.z);
      const gap=Math.hypot(x-lot.street[0],(z-lot.street[1])*scene.scale.z);
      if(gap<2.4||gap>9||inlandGap(x,z)<29 ||
         seeds.filter(h=>Math.hypot(x-h.x,(z-h.z)*scene.scale.z)<16).length<3)continue;
      let ok=true;
      for(let j=0;j<12;j++){
        const u=x+1.82*Math.cos(j*Math.PI/6),v=z+1.82*Math.sin(j*Math.PI/6)/scene.scale.z;
        const floor=ground.surface(u,v);
        if(!Number.isFinite(floor)||Math.abs(floor-y)>.31||route(u,v)||onTrail(u,v)){ok=false;break}
      }
      if(!ok)continue;
      placements.push(lot); allHomes.push(lot); obstacles.push(lot); n++;
    }
    shedCounts[sites[village]]=n;
  }
  const blockTurn = new Map();
  for (const home of placements) {
    const previous = home.yaw;
    if (!home.addedEarth && home.type<4) alignFrontage(home, scene.scale.z);
    if (home.parentId) home.yaw += blockTurn.get(home.parentId) ?? 0;
    else if (home.id) blockTurn.set(home.id, home.yaw - previous);
  }
  // Use the model footprint and yaw for each packed-earth courtyard.

  const wallRuns = [],
    walls = [],
    bushes = [];
  // Inferred foot traffic, kept separate from mapped roads and unit paths.
  const approaches = [];
  function courtyardFootpath(h) {
    const lane = yardLane(
      h,
      placements,
      scene.scale.z,
      (x, z) => lakeDistance(x, z) > 0.45 && landPixel(x, z),
    );
    if (!lane) return;
    const path = new Path2D();
    path.moveTo(...lane[0]);
    for (let i = 1; i < lane.length; i++) path.lineTo(...lane[i]);
    return path;
  }
  function drawYard(ctx, h, box) {
    const w = (box.max.x - box.min.x) * h.size,
      d = (box.max.z - box.min.z) * h.size;
    ctx.save();
    const entry = courtyardFootpath(h);
    if (entry) {
      approaches.push(entry);
      ctx.lineCap = ctx.lineJoin = "round";
      for (const [width, alpha] of [
        [1.55, 0.15],
        [0.96, 0.38],
        [0.56, 0.72],
      ]) {
        ctx.strokeStyle = "rgba(255,255,255," + alpha + ")";
        ctx.lineWidth = width;
        ctx.stroke(entry);
      }
    }
    ctx.translate(h.x, h.z);
    ctx.scale(1, 1 / scene.scale.z);
    ctx.rotate(Math.PI / 2 - h.yaw);
    ctx.translate(
      (box.min.x + box.max.x) * h.size * 0.5,
      (box.min.z + box.max.z) * h.size * 0.5,
    );
    if (!h.outer && h.type<4) {
      const a = h.yaw - Math.PI / 2;
      for (const side of [-1, 1]) {
        const u = side * (w * 0.5 + 0.65);
        let run = [];
        function flushWall() {
          if (run.length >= 2) {
            wallRuns.push(run);
            walls.push(...run);
          }
          run = [];
        }
        for (let j = 0; j < 5; j++) {
          const v = d * 0.5 - 1 + j * 0.65;
          const x = h.x + u * Math.cos(a) + v * Math.sin(a),
            z = h.z + (-u * Math.sin(a) + v * Math.cos(a)) / scene.scale.z;
          const y = ground.surface(x, z);
          if (
            !Number.isFinite(y) ||
            onTrail(x, z) ||
            lakeDistance(x, z) < 0.4
          ) {
            flushWall();
            continue;
          }
          if (run.length && Math.abs(y - run.at(-1)[1]) * scene.scale.y > 0.24)
            flushWall();
          run.push([x, y, z, a]);
          if (j === 0 || j === 4) {
            const bx = x + side * 0.48 * Math.cos(a);
            const bz = z - (side * 0.48 * Math.sin(a)) / scene.scale.z;
            const by = ground.surface(bx, bz);
            if (
              Number.isFinite(by) &&
              !onTrail(bx, bz) &&
              lakeDistance(bx, bz) > 1.5
            )
              bushes.push([bx, by, bz, j % 3, 0.83 + 0.22 * side]);
          }
        }
        flushWall();
      }
    }
    for (const [pad, opacity] of [
      [1.12, 0.19],
      [0.91, 0.33],
      [0.68, 0.6],
      [0.46, 1],
    ]) {
      ctx.fillStyle = "rgba(255,255,255," + opacity + ")";
      ctx.beginPath();
      ctx.roundRect(
        -w / 2 - pad,
        -d / 2 - pad,
        w + 2 * pad,
        d + 2 * pad + 1.48,
        pad * 0.88,
      );
      ctx.fill();
    }
    ctx.restore();
  }
  // A tile owns both representations. The same anchors drive collision,
  // courtyard masks, detailed courtyard meshes and the distant roof mesh.
  for(const lots of [allHomes,placements,regionalHomes]){
    for(let i=lots.length-1;i>=0;i--)if(wet(lots[i].x,lots[i].z))lots.splice(i,1);
  }
  const sectors = new Map();
  for (const h of allHomes) {
    const a = Math.floor(h.x / 56),
      b = Math.floor(h.z / 56);
    const key = a + "," + b;
    if (!sectors.has(key))
      sectors.set(key, {
        x: a * 56 + 28,
        z: b * 56 + 28,
        homes: [],
        detail: [],
        near: false,
      });
    h.id ??= "farm:" + Math.round(h.x * 100) + ":" + Math.round(h.z * 100);
    sectors.get(key).homes.push(h);
  }
  // Stable references for the future exploration layer. Exact door locations
  // and individual buildings remain illustrative, independent of camera LOD.
  const buildings = buildingCatalog(allHomes, sites, grid);
  const anchors = buildings.anchors;
  const roofMaterial = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  function roofTile(tile) {
    const xyz = [],
      rgb = [],
      faceEnds = [];
    for (const h of tile.homes) {
      const a = h.yaw - Math.PI / 2,
        c = Math.cos(a),
        s = Math.sin(a),
        k = h.size;
      const tint = new T.Color(
        [0x9b604c, 0x995f4d, 0x99513b, 0xa35a41,0x9e7b46,0x89623c][h.type],
      );
      const wall = new T.Color(
        [0xb89072, 0xc5b094, 0xb58b59, 0xaf8658,0x96683b,0x69492a][h.type],
      );
      const stone = new T.Color(0x806f5e);
      const lime = new T.Color(0xbfa78a);
      const opening = new T.Color(0x39281e);
      tint.multiplyScalar(0.92 + 0.16 * Math.sin(h.x * 6 + h.z));
      function point(u, v, w) {
        return [
          h.x + k * (u * c + w * s),
          h.y - 0.025 + (k * v) / scene.scale.y,
          h.z + (k * (w * c - u * s)) / scene.scale.z,
        ];
      }
      function quad(a, b, c, d, color) {
        for (const pt of [a, b, c, a, c, d]) {
          xyz.push(...pt);
          rgb.push(color.r, color.g, color.b);
        }
      }
      function wing(x, z, w, d, height, main) {
        const at = roofProfile(x, z, w, d, height, main, h.type >= 2);
        const l = x - w / 2,
          r = x + w / 2;
        for (const sign of [-1, 1]) {
          const f = z + (sign * d) / 2;
          quad(
            point(l, -0.06, f),
            point(r, -0.06, f),
            point(r, height, f),
            point(l, height, f),
            wall,
          );
          const front = f + sign * 0.01;
          const band = (lo, hi, left, right, colour) =>
            quad(
              point(left, lo, front),
              point(right, lo, front),
              point(right, hi, front),
              point(left, hi, front),
              colour,
            );
          band(-0.12, 0.072, l, r, stone);
          band(0.075, height - 0.064, x - w * 0.085, x + w * 0.085, opening);
          band(height - 0.05, height, l, r, opening);
          // Use the same silhouette as the detailed mesh, with fewer tile courses.
          const sample = (u, v, dy = 0) => point(...at(u, v, sign, dy));
          const cuts = [-1, -2 / 3, 2 / 3, 1];
          for (let j = 0; j < 3; j++) {
            const a = cuts[j],
              b = cuts[j + 1];
            for (const v of [0, 0.5])
              quad(
                sample(a, v + 0.5),
                sample(b, v + 0.5),
                sample(b, v),
                sample(a, v),
                tint,
              );
            const cap = (u, dy) => {
              const pos = at(u, 0, sign, dy);
              pos[2] += sign * 0.014;
              return point(...pos);
            };
            quad(
              cap(a, -0.01),
              cap(b, -0.01),
              cap(b, 0.023),
              cap(a, 0.023),
              lime,
            );
            quad(
              cap(a, 0.023),
              cap(b, 0.023),
              sample(b, 0, 0.031),
              sample(a, 0, 0.031),
              tint,
            );
          }
          const outer = sign,
            inner = sign * (1 - 0.018 / (w * 0.5 + 0.022));
          for (const side of [-1, 1]) {
            const trim = (u, v) => point(...at(u, v, side, 0.011));
            quad(
              trim(outer, 1),
              trim(inner, 1),
              trim(inner, 0),
              trim(outer, 0),
              lime,
            );
          }
          const end = x + (sign * w) / 2;
          quad(
            point(end, -0.06, z - d / 2),
            point(end, -0.06, z + d / 2),
            point(end, height, z + d / 2),
            point(end, height, z - d / 2),
            wall,
          );
          const u = (sign * w) / (w + 0.044);
          for (const side of [-1, 1]) {
            const peak = at(u, 0, side),
              eave = at(u, 1, side);
            quad(
              point(end, height - 0.024, z),
              point(end, height - 0.024, eave[2]),
              point(...eave),
              point(...peak),
              wall,
            );
          }
        }
      }
      if(h.type>=4){
        for(const side of [-1,1]){
          quad(point(-.5,.295,side*.35),point(.5,.27,side*.35),point(.5,.49,0),point(-.5,.5,0),tint);
          if(h.type===4||side<0)quad(point(-.42,0,side*.23),point(.42,0,side*.23),point(.42,.3,side*.23),point(-.42,.3,side*.23),wall);
        }
      }else for (const roof of courtyardPlan(h.type)) wing(...roof);
      if (h.type < 2) {
        const apron = new T.Color(0x907e68);
        quad(
          point(-0.237, 0.013, -0.024),
          point(-0.237, 0.013, 0.352),
          point(0.237, 0.013, 0.352),
          point(0.237, 0.013, -0.024),
          apron,
        );
        for (const side of [-1, 1]) {
          const a = side * 0.0945,
            b = side * 0.2475;
          quad(
            point(a, -0.02, 0.361),
            point(b, -0.02, 0.361),
            point(b, 0.12, 0.361),
            point(a, 0.12, 0.361),
            wall,
          );
          quad(
            point(a, 0.141, 0.324),
            point(b, 0.141, 0.324),
            point(b, 0.141, 0.37),
            point(a, 0.141, 0.37),
            tint,
          );
        }
        if (h.type === 1) {
          for (const side of [-1, 1]) {
            const a = side * 0.09,
              b = side * 0.122;
            quad(
              point(a, 0, 0.367),
              point(b, 0, 0.367),
              point(b, 0.213, 0.367),
              point(a, 0.213, 0.367),
              stone,
            );
          }
          quad(
            point(-0.147, 0.247, 0.292),
            point(0.147, 0.247, 0.292),
            point(0.147, 0.247, 0.396),
            point(-0.147, 0.247, 0.396),
            tint,
          );
        }
      }
      faceEnds.push(xyz.length / 9);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    geometry.computeVertexNormals();
    tile.far = new T.Mesh(geometry, roofMaterial);
    tile.far.userData.ids = tile.homes.map((h) => h.id);
    tile.far.userData.faceEnds = faceEnds;
    tile.far.castShadow = tile.far.receiveShadow = true;
    group.add(tile.far);
  }
  for (const tile of sectors.values()) roofTile(tile);
  const dummy = new T.Object3D();
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const urls=import.meta.glob("./replayModels/*.glb",{eager:true,query:"?url",import:"default"});
  const propFiles=import.meta.glob("../../../data/kinmen-props/*.glb",{eager:true,query:"?url",import:"default"});
  progress?.(51,"載入村落模型");
  const relics=await loadRelics(loader,{...urls,...propFiles},maps);
  const ornaments=ornamentBatches(group,relics,allHomes.length);
  const sheds=await Promise.all(['earthHut','strawShelter'].map(async (name,index)=>{
    const {scene:model}=await loader.loadAsync(urls['./replayModels/'+name+'.glb']);
    model.updateMatrixWorld(true);
    let mesh;model.traverse(m=>{if(m.isMesh)mesh=m});
    const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
    geometry.rotateY(-Math.PI/2);
    geometry.scale(1,.91,.81);geometry.translate(0,-.025,0);geometry.computeBoundingBox();
    const map=mesh.material.map;map.anisotropy=6;maps.push(map);
    const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,color:0xdedbd3});
    return {type:4+index,mat,box:geometry.boundingBox,o:{geometry},mid:geometry};
  }));
  const recipes = [...courtyardKit(T, doc, maps),...sheds];
  for (const h of allHomes)
    drawYard(
      !h.outer && h.x < 635 && h.z < 550 ? paths : regionalYards,
      h,
      recipes[h.type].box,
    );
  // Tile changes rebuild at most two instance batches per architectural type.
  // Keep the transforms on the active sectors, never allocate a mesh per street.
  const variants=recipes.concat(recipes.flatMap(r=>r.variants||[]));
  const housing = variants.flatMap(({ type, mat, o, mid }) => {
    const capacity = allHomes.filter((h) => h.type === type).length;
    return [mid, o.geometry].map((geometry) => {
      const mesh = new T.InstancedMesh(geometry, mat, capacity);
      mesh.fullGeometry = o.geometry;
      mesh.userData.ids = [];
      mesh.visible = false;
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.setColorAt(0, new T.Color());
      mesh.instanceColor.setUsage(T.DynamicDrawUsage);
      group.add(mesh);
      return mesh;
    });
  });
  function loadSector(tile) {
    for (const h of tile.homes) {
      const { x, y, z, yaw, size } = h;
      dummy.position.set(x, y - 0.025, z);
      dummy.rotation.set(0, yaw - Math.PI / 2, 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      const matrix = correctBasis(dummy.matrix.clone(), scene.scale);
      const age = 0.5 + 0.5 * Math.sin(x * 16.43 + z * 3.41);
      const tint = new T.Color().setRGB(
        0.74 + 0.26 * age,
        0.78 + 0.21 * age,
        0.81 + 0.17 * age,
      );
      tile.detail.push({ matrix, tint, h });
    }
  }
  function rebuildHousing() {
    ornaments.reset();

    for (const mesh of housing) {
      mesh.count = 0;
      mesh.userData.ids.length = 0;
    }
    for (const tile of sectors.values())
      if (tile.near) {
        for (const { matrix, tint, h } of tile.detail) {
          const style=h.type<2?Math.floor(Math.abs(h.x*2.1+h.z*7.6))%6:0;
          const recipe=style?recipes.length+h.type*5+style-1:h.type;
          const mesh = housing[2 * recipe + Number(tile.close)];
          mesh.setMatrixAt(mesh.count, matrix);
          mesh.setColorAt(mesh.count++, tint);
          mesh.userData.ids.push(h.id);
          if(h.type<2&&tile.close)ornaments.add(matrix,h,style);
        }
      }
    ornaments.finish();

    for (const mesh of housing) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
      mesh.computeBoundingSphere();
    }
  }
  const masonry = new T.Mesh(
    yardWallGeometry(T, wallRuns, scene.scale),
    new T.MeshLambertMaterial({
      map: recipes[0].mat.map,
      vertexColors: true,
      side: T.DoubleSide,
    }),
  );
  masonry.material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float wallGrey=dot(diffuseColor.rgb,vec3(.27,.64,.09));
      float clay=smoothstep(.022,.13,diffuseColor.r-diffuseColor.b);
      diffuseColor.rgb=mix(diffuseColor.rgb,wallGrey*vec3(.91,.86,.79),.32+.43*clay);
    `);
  };
  masonry.castShadow = masonry.receiveShadow = true;
  group.add(masonry);
  // Pack high-resolution road + courtyard coverage and outer-island coverage
  // in separate channels. Keep the original road mask for placement tests.
  paths.save();
  paths.setTransform(1, 0, 0, 1, 0, 0);
  const packed = paths.getImageData(0, 0, 2048, 2048),
    outer = regionalYards.getImageData(0, 0, 2048, 2048).data;
  // Pack a feathered coastal exclusion mask separately from the two road channels.
  const rim = canvas(2048);
  rim.scale(0.5, 0.5);
  rim.translate(2048, 2048);
  rim.lineJoin = "round";
  rim.beginPath();
  for (const ring of shorelines) {
    rim.moveTo(...project(ring[0]));
    for (const point of ring) rim.lineTo(...project(point));
  }
  for (let radius = 38; radius >= 19; radius -= 2) {
    rim.strokeStyle = "rgba(255,255,255," + 1 / (1 + (radius - 20) / 2) + ")";
    rim.lineWidth = radius * 2;
    rim.stroke();
  }
  const rimPixels = rim.getImageData(0, 0, 2048, 2048).data;
  // Store distance to the high-water line in the upper half of alpha.
  // Keeping alpha nonzero preserves the three existing colour masks.
  const strand = canvas(2048);
  strand.scale(3, 3);
  strand.translate(40, 120);
  strand.lineJoin = "round";
  strand.beginPath();
  // The local study polygon closes across inland fields. Only trace the island shore.
  for (const p of island) strand.lineTo(...project(p));
  strand.closePath();
  for (let n = 16; n > 0; n--) {
    strand.lineWidth = n * 1.5;
    strand.strokeStyle = "rgba(255,255,255," + 1 / n + ")";
    strand.stroke();
  }
  const shoreMask = strand.getImageData(0, 0, 2048, 2048).data;
  for (let i = 0; i < outer.length; i += 4) {
    packed.data[i] = packed.data[i + 3];
    packed.data[i + 1] = outer[i + 3];
    packed.data[i + 2] = rimPixels[i + 3];
    packed.data[i + 3] = 255 - Math.round(shoreMask[i + 3] * 0.49);
  }
  paths.putImageData(packed, 0, 0);
  paths.restore();
  trailMap.needsUpdate = true;
  // Surveyed land cover supplies candidate locations only.
  // A camera-facing quad per plant keeps the whole island in one draw.
  const originalHomes=placements.filter(h=>h.type<4);
  const averageHeight =
    originalHomes.reduce(
      (sum, h) => sum + (h.size / (frontageScale * 1.2)) * [0.472, 0.599, 0.461, 0.6][h.type],
      0,
    ) / originalHomes.length;
  const plants = [];
  let rejected = 0;
  function plant(x, z, id, h) {
    if (onTrail(x, z) || lakeDistance(x, z) < 1.6) return;
    const near = inside(x, z);
    if (
      near &&
      (route(x, z) ||
        obstacles.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 0.32))
    )
      return;
    const y = ground.surface(x, z);
    if (!Number.isFinite(y)) {
      rejected++;
      return;
    }
    plants.push([x, y, z, id, h * displayMetre]);
  }
  const treeTarget = 76020;
  for (let i = 0; i < 65000 && plants.length < treeTarget; i++) {
    const x = random() * (i < 3300 ? 524 : 1500),
      z = i < 3300 ? random() * 435 - 40 : random() * 1530 - 400;
    if (!solid(x, z, 6)) continue;
    const forest =
      pixels[4 * (Math.floor(z + 560) * 2048 + Math.floor(x + 160))] < 105;
    for (let j = 0; j < (forest ? 36 : 14) && plants.length < treeTarget; j++) {
      const a = random() * 6.283,
        d = random() * 24,
        u = x + d * Math.sin(a),
        v = z + d * Math.cos(a);
      if (!solid(u, v, 4)) continue;
      const coverScore = coverAt(u, v);
      if (coverScore < 1 && random() < (coverScore < 0 ? 0.95 : 0.83)) continue;
      const id = Math.floor(random() * 4);
      plant(u, v, id, 5.2 + random() * 6);
    }
  }

  // Small yard trees between compounds. Exclude tank lanes and the lake.

  for (const h of placements) {
    for (let i = 0; i < 12; i++) {
      const a = random() * 6.283,
        d = h.r + 0.55 + random() * 1.6;
      const x = h.x + Math.sin(a) * d,
        z = h.z + Math.cos(a) * d;
      if (
        plants.length >= treeTarget + 1120 ||
        !solid(x, z, 1) ||
        route(x, z) ||
        placements.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.28)
      )
        continue;
      plant(x, z, Math.floor(random() * 4), 7.8 + random() * 3);
      break;
    }
  }
  progress?.(55,"配置樹木與植被");
  const flora = await new T.ImageLoader().loadAsync(foliage + "kinmen-flora.png");
  const board = canvas(1024);

  for (let i = 0; i < 2700; i++) {
    const x = 195 + random() * 250,
      z = 0.72 * x - 109 + random() * 90;
    if (
      !onTrail(x, z) &&
      solid(x, z, 3) &&
      inside(x, z) &&
      !obstacles.some((p) => Math.hypot(x - p.x, z - p.z) < p.r + 1) &&
      !lanes.some((p) => Math.hypot(x - p.x, z - p.z) < 8) &&
      lakeDistance(x, z) > 2
    ) {
      const y = ground.surface(x, z);
      if (Number.isFinite(y))
        plants.push([x, y, z, i % 4, 1.8 * averageHeight]);
    }
  }
  const groveStart = plants.length;
  for (let i = 0; i < 1100; i++) {
    const x = 185 + random() * 265,
      z = 0.52 * x - 15 + random() * 52;
    if (
      !solid(x, z, 2) ||
      onTrail(x, z) ||
      !inside(x, z) ||
      obstacles.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + 0.7) ||
      lanes.some((p) => Math.hypot(p.x - x, p.z - z) < 5)
    )
      continue;
    const y = ground.surface(x, z);
    if (Number.isFinite(y))
      plants.push([x, y, z, i % 4, averageHeight * (1.28 + random() * 0.55)]);
  }
  const stripStart = plants.length;
  for (let i = 0; i < 680; i++) {
    const x = 210 + random() * 232,
      z = x * 0.56 - 8 + (random() - 0.5) * 43;
    if (
      !inside(x, z) ||
      onTrail(x, z) ||
      !solid(x, z, 1) ||
      obstacles.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + 0.8) ||
      lanes.some((p) => Math.hypot(p.x - x, p.z - z) < 3.7)
    )
      continue;
    const y = ground.surface(x, z);
    if (Number.isFinite(y))
      plants.push([x, y, z, i % 4, averageHeight * (1.6 + random() * 0.8)]);
  }
  for (let i = 0; i < 540; i++) {
    const x = 233 + random() * 190,
      z = x * 0.63 - 13 + random() * 34;
    if (
      onTrail(x, z) ||
      !inside(x, z) ||
      obstacles.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + 0.75) ||
      lanes.some((p) => Math.hypot(p.x - x, p.z - z) < 3.15)
    )
      continue;
    const y = ground.surface(x, z);
    if (Number.isFinite(y))
      plants.push([x, y, z, i % 4, averageHeight * (1.62 + random() * 0.53)]);
  }
  // The open corridor lies on either side of the tracked vehicle path.
  for (let i = 0; i < 470; i++) {
    const x = 245 + random() * 172,
      z = 0.69 * x - 38 + random() * 30;
    if (
      !inside(x, z) ||
      onTrail(x, z) ||
      obstacles.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + 0.5) ||
      lanes.some((p) => Math.hypot(x - p.x, z - p.z) < 2.75)
    )
      continue;
    const y = ground.surface(x, z);
    if (Number.isFinite(y))
      plants.push([x, y, z, i % 4, averageHeight * (1.6 + random() * 0.7)]);
  }
  // Scattered copses along the Anqi plain, including gaps in the movement corridor.
  const plain = [
    [176, 93],
    [173, 96],
    [176, 113],
    [199, 132],
    [205, 155],
    [234, 153],
    [247, 170],
    [242, 180],
    [269, 192],
    [276, 207],
    [280, 203],
    [283, 191],
    [297, 220],
    [298, 215],
    [296, 203],
    [319, 202],
    [321, 215],
    [315, 229],
    [326, 240],
    [335, 235],
    [330, 228],
    [331, 210],
    [337, 217],
    [343, 225],
    [341, 241],
    [343, 230],
    [348, 248],
    [351, 236],
    [374, 240],
    [387, 243],
    [388, 241],
    [392, 245],
    [395, 245],
    [402, 247],
  ];
  plain.forEach(([cx, cz], i) => {
    for (let n = 0; n < 9; n++) {
      const angle = i * 1.72 + n * 2.4,
        r = n ? 2 + n * 1.05 : 0;
      const x = cx + r * Math.cos(angle),
        z = cz + r * Math.sin(angle);
      if (
        onTrail(x, z) ||
        lakeDistance(x, z) < 3 ||
        obstacles.some((h) => Math.hypot(x - h.x, z - h.z) < h.r + 0.5)
      )
        continue;
      const y = ground.surface(x, z);
      if (Number.isFinite(y))
        plants.push([
          x,
          y,
          z,
          (i + n) % 4,
          averageHeight * (2.3 + 0.4 * Math.sin(i + n)),
        ]);
    }
  });
  const stripCount = plants.length - stripStart;
  // Choose an unoccupied field on screen below and right of Beishan, clear of roads and buildings.
  let field = null;
  for (let x = 141; x <= 175; x++)
    for (let z = -9; z <= 24; z++) {
      if (!solid(x, z, 13) || onTrail(x, z) || !inside(x, z)) continue;
      let gap = Infinity;
      for (const h of placements)
        gap = Math.min(gap, Math.hypot(h.x - x, h.z - z) - h.r);
      const score = Math.min(gap, 27) - Math.hypot(x - 145, z + 4) * 1.1;
      if (!field || score > field.score) field = { x, z, gap, score };
    }
  if (field)
    for (let i = plants.length - 1; i >= 0; i--)
      if (Math.hypot(plants[i][0] - field.x, plants[i][2] - field.z) < 14)
        plants.splice(i, 1);
  // Sample separate open plots for the two illustrative passes, away from village roofs.
  const strikeFields = [];
  for (const [cx,cz] of [[179,53],[176,36]]) {
    let best;
    for (let x=cx-12;x<=cx+12;x++) for (let z=cz-12;z<=cz+12;z++) {
      if (!solid(x,z,6) || onTrail(x,z) || !inside(x,z) ||
          strikeFields.some(p=>Math.hypot(x-p.x,z-p.z)<12)) continue;
      let gap=Infinity;
      for (const h of placements) gap=Math.min(gap,Math.hypot(h.x-x,h.z-z)-h.r);
      const score=Math.min(gap,11)-.48*Math.hypot(x-cx,z-cz);
      if (gap>5 && (!best || best.score<score)) best={x,z,gap,score};
    }
    if (best) strikeFields.push(best);
  }
  const beforeRoads = plants.length;
  for (const [x, z] of laneside) {
    if (random() < 0.26 || !solid(x, z, 2) || onTrail(x, z) || !inside(x, z))
      continue;
    plant(x, z, Math.floor(random() * 4), 6.4 + 1.2*Math.sin(x+z));
  }
  // Thin only near houses, after all vegetation sources have been merged.
  const yards = new Set();
  for (const h of allHomes) {
    const i = Math.round(h.x / 3),
      j = Math.round(h.z / 3);
    for (let u = -2; u <= 2; u++)
      for (let v = -2; v <= 2; v++)
        if (u * u + v * v <= 5) yards.add((i + u) * 10000 + j + v);
  }
  let kept = 0;
  for (const tree of plants) {
    const [x, , z] = tree;
    if (onTrail(x, z)) continue;
    if (
      x > 178 &&
      x < 445 &&
      z > 84 &&
      z < 267 &&
      pursuitRoad.some(([ax, az], i) => {
        if (!i) return false;
        const [bx, bz] = pursuitRoad[i - 1],
          dx = bx - ax,
          dz = bz - az;
        const t = Math.max(
          0,
          Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
        );
        return Math.hypot(x - ax - dx * t, z - az - dz * t) < 5.7;
      })
    )
      continue;
    if (field && Math.hypot(x - field.x, z - field.z) < 14) continue;
    if (yards.has(Math.round(tree[0] / 3) * 10000 + Math.round(tree[2] / 3)))
      continue;
    plants[kept++] = tree;
  }
  const roadsideCount = plants.length - beforeRoads;
  plants.length = kept;
  // Keep scattered trees inland. Use the remaining shoreline locations for low shrubs.
  const hedgeRoots=[];
  const shrubs = plants.filter(
    ([x, , z], i) => i % (coastal(x, z) ? 4 : 5) === 0,
  );
  function coastal(x, z) {
    return (
      rimPixels[
        4 * (Math.floor((x + 2048) / 2) + 2048 * Math.floor((z + 2048) / 2)) + 3
      ] > 18
    );
  }
  const treeHeightScale = 1,
    treeCountScale = 1.2;
  const extras = [];
  let survivors = 0;
  for (const tree of plants) {
    const [x, , z] = tree;
    const draw = Math.sin(x * 31.4 + z * 16.2) * 9357.6;
    const rank = (draw - Math.floor(draw)) / (coastal(x, z) ? 0.003 : 0.024);
    if (rank < 1) plants[survivors++] = tree;
    else if (rank < 2) extras.push({ tree, rank });
  }
  plants.length = survivors;
  // Extend the same seeded selection, preserving existing trees and the coastal bias.
  extras.sort((a, b) => a.rank - b.rank);
  const additional = Math.min(
    extras.length,
    Math.round(survivors * treeCountScale) - survivors,
  );
  for (let i = 0; i < additional; i++) plants.push(extras[i].tree);
  extras.length = 0;
  function bayMargin(x,z) {
    if (Math.hypot((x-133)/106,(z-55)/112)>.91) return null;
    const i=Math.floor(2*x)+512*Math.floor(2*(z+64));
    return bayFields.image.data[4*i+3]/64;
  }
  // Broken field hedges follow the same warped parcel boundaries as the terrain.
  for (let i = 0; i < 8000; i++) {
    const x = 105 + random() * 380,
      z = 12 + random() * 276,
      v = z * 0.67;
    const u =
      0.92 * x -
      0.392 * v +
      4.1 * Math.sin(v * 0.057) +
      1.45 * Math.sin(x * 0.129) +
      0.29;
    const b =
      0.392 * x +
      0.92 * v +
      3.4 * Math.sin(x * 0.057) +
      1.45 * Math.sin(v * 0.129) +
      0.29;
    const strip = Math.floor(b / 25),
      width = 24 + 8 * Math.sin(strip * 7.63 + 1);
    const along = u + 12 * Math.sin(strip * 2.76),
      block = Math.floor(along / width);
    const px = along - block * width,
      py = b - strip * 25;
    const division = Math.sin(block * 7.31 + strip * 3.72),
      split = width * (0.5 + 0.16 * division);
    const bank =
      11.8 +
      3.8 * Math.cos(block * 3.23 + strip * 5.1) +
      0.12 * division * (px - split);
    const side =
      division + (py >= bank ? 0.6 : 0) >= 0.22
        ? Math.abs(px - split)
        : Infinity;
    const margin=bayMargin(x,z);
    if (margin === null
      ? Math.min(px, width - px, py, 25 - py, Math.abs(py - bank), side) > 0.53
      : margin < .46 || margin > 1.28 || Math.sin(x*.48+z*.28)<-.25)
      continue;
    if (
      !inside(x, z) ||
      !solid(x, z, 2) ||
      onTrail(x, z) ||
      lakeDistance(x, z) < 2 ||
      route(x, z)
    )
      continue;
    if (obstacles.some((h) => Math.hypot(h.x - x, h.z - z) < h.r + 1)) continue;
    const y = ground.surface(x, z);
    if (Number.isFinite(y)) { hedgeRoots.push([x,z]); plants.push([x, y, z, i % 4, random() < 0.83 ? 1.06 : 3.6]); }
  }
  for (const t of plants) t[4] = Math.min(5.6, t[4]) * (0.64 + 0.53 * random());
  // Clump trees in irregular stands with low satellite crowns at their margins.
  const saplings = [];
  for (const [x, y, z, id, h] of plants) {
    if (x < 100 || x > 480 || z < 22 || z > 310 || h < 3.4 || random() > 0.35)
      continue;
    for (let n = 0; n < 3; n++) {
      const a = random() * 6.283,
        d = 2 + random() * 3.6;
      const xx = x + d * Math.cos(a),
        zz = z + d * Math.sin(a);
      if (
        onTrail(xx, zz) ||
        route(xx, zz) ||
        lakeDistance(xx, zz) < 2 ||
        !solid(xx, zz, 2)
      )
        continue;
      if (allHomes.some((o) => Math.hypot(xx - o.x, zz - o.z) < o.size * 0.86))
        continue;
      const floor = ground.surface(xx, zz);
      if (Number.isFinite(floor))
        saplings.push([
          xx,
          floor,
          zz,
          (id + n) % 4,
          h * (0.35 + random() * 0.5),
        ]);
    }
  }
  plants.push(...saplings);
  // Interrupted low scrub, without the later planted shelter belts.
  let brushSeed = 438177;
  const brushRand = () =>
    (brushSeed = (Math.imul(brushSeed, 1664525) + 1013904223) >>> 0) /
    4294967296;
  const lowGrass = [];
  const nearTrack = (x, z, r) =>
    lanes.some(
      (pt) =>
        Math.abs(pt.x - x) < r &&
        (pt.x - x) ** 2 + ((pt.z - z) * scene.scale.z) ** 2 < r * r,
    );
  const openGround = (x, z) =>
    inside(x, z) &&
    solid(x, z, 1.2) &&
    !onTrail(x, z) &&
    lakeDistance(x, z) > 2 &&
    !placements.some(
      (h) => Math.hypot(h.x - x, (h.z - z) * scene.scale.z) < h.r + 0.55,
    );
  let laneBrush = 0;
  // Grow compact stands around existing trees without reseeding the replay.
  function growStands(plants, scaleZ, openGround, nearTrack, surface) {
    let state = 19491025;
    const roll = () =>
      (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    const cells = new Map(),
      centres = [];
    const key = (u, v) => u * 65536 + v;
    function reserve(x, z) {
      const u = Math.floor(x / 2),
        v = Math.floor((z * scaleZ) / 2);
      const id = key(u, v);
      if (!cells.has(id)) cells.set(id, []);
      cells.get(id).push([x, z]);
    }
    function crowded(x, z) {
      const u = Math.floor(x / 2),
        v = Math.floor((z * scaleZ) / 2);
      for (let a = u - 1; a <= u + 1; a++)
        for (let b = v - 1; b <= v + 1; b++) {
          if (
            cells
              .get(key(a, b))
              ?.some(
                ([px, pz]) => (px - x) ** 2 + ((pz - z) * scaleZ) ** 2 < 2.25,
              )
          )
            return true;
        }
      return false;
    }
    const start = plants.length;
    for (const [x, , z, , h] of plants) if (h > 2) reserve(x, z);
    for (let i = 0; i < start; i++) {
      const [x, , z, , h] = plants[i];
      if (h < 2.65 || coastal(x,z) || roll() > 0.46) continue;
      if (centres.some(([u, v]) => (u - x) ** 2 + ((v - z) * scaleZ) ** 2 < 361))
        continue;
      if (!openGround(x, z) || nearTrack(x, z, 6)) continue;
      const angle = roll() * Math.PI;
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const length = 8 + roll() * 5,
        width = 4 + roll() * 2;
      const lot = [];
      for (let j = 0; j < 82; j++) {
        const r = j >= 60 ? .88 + .32 * roll() : Math.sqrt(roll()),
          t = j * 2.39996 + roll() * 0.5;
        const a = length * r * Math.cos(t),
          b = width * r * Math.sin(t) + 1.1 * Math.sin(a * 0.63);
        const px = x + a * c - b * s,
          pz = z + (a * s + b * c) / scaleZ;
        // Thin the outer crown line and leave cultivated interiors open.
        const margin = bayMargin(px, pz);
        if (
          (margin !== null && margin > 2) ||
          (r > 0.76 && Math.sin(t * 3 + a) < 0.12)
        )
          continue;
        if (
          route(px, pz) ||
          crowded(px, pz) ||
          !openGround(px, pz) ||
          nearTrack(px, pz, 5)
        )
          continue;
        const y = surface(px, pz);
        if (!Number.isFinite(y)) continue;
        lot.push([
          px,
          y,
          pz,
          j % 4,
          j >= 60 ? .68 + roll() * .87 : 2.2 + 3.85 * (1 - r * r) + 1.2 * roll(),

        ]);
        reserve(px, pz);
      }
      if (lot.length >= 5) {
        centres.push([x, z]);
        uncultivated.grove(x,z,angle,length,width);
        plants.push(...lot);
      } else {
        for (let j = lot.length - 1; j >= 0; j--) {
          const [u, , v] = lot[j];
          cells.get(key(Math.floor(u / 2), Math.floor((v * scaleZ) / 2))).pop();
        }
      }
    }
    return { stands: centres.length, trees: plants.length - start };
  }
  const woodland = growStands(
    plants,
    scene.scale.z,
    openGround,
    nearTrack,
    (x, z) => ground.surface(x, z),
  );
  // Sample by travelled distance so paused sections never accumulate shrubs.
  let lastPatch;
  for (let i = 0; i < lanes.length; i += 2) {
    const p = lanes[i];
    if (
      lastPatch &&
      Math.hypot(p.x - lastPatch.x, (p.z - lastPatch.z) * scene.scale.z) < 2.4
    )
      continue;
    lastPatch = p;
    for (const side of [-1, 1]) {
      const angle = brushRand() * Math.PI + Math.PI * (side < 0 ? 1 : 0);
      const offset = 3.1 + brushRand() * 8;
      const x = p.x + Math.cos(angle) * offset,
        z = p.z + (Math.sin(angle) * offset) / scene.scale.z;
      if (!openGround(x, z) || nearTrack(x, z, 2.7)) continue;
      for (let j = 0; j < 6; j++) {
        const px = x + (brushRand() - 0.5) * 4,
          pz = z + (brushRand() - 0.5) * 5;
        if (!openGround(px, pz) || nearTrack(px, pz, 1.94)) continue;
        const y = ground.surface(px, pz);
        if (!Number.isFinite(y)) continue;
        lowGrass.push([px, pz]);
        if (j === 0 && !nearTrack(px, pz, 5.4) && brushRand() < 0.46)
          plants.push([px, y, pz, 3, 1.05 + brushRand() * 1.42]);
        else if (j < 3) {
          shrubs.push([px, y, pz]);
          laneBrush++;
        }
      }
    }
  }
  // Dense irregular pockets along the foot and joints of Taiwu, with gaps for paths.
  for(let j=0;j<640;j++){
    const cx=860+(brushRand()-.5)*342,cz=225+(brushRand()-.5)*390;
    const height=ground.surface(cx,cz);
    if(!(height>9)||Math.abs(Math.sin(cx*.053+cz*.012)+.5*Math.sin(cz*.13))<.095)continue;
    for(let i=0;i<15;i++){
      const a=brushRand()*6.28,r=10*Math.sqrt(brushRand());
      const x=cx+r*Math.cos(a),z=cz+r*Math.sin(a),y=ground.surface(x,z);
      if(!Number.isFinite(y)||!solid(x,z,3)||onTrail(x,z)||Math.abs(y-ground.surface(x+1,z))>1.12)continue;
      if(allHomes.some(h=>Math.abs(x-h.x)<5&&Math.abs(z-h.z)<6))continue;
      plants.push([x,y,z,i%4,.91+brushRand()*(height>38?1.45:2.6)]);
    }
  }
  // Replace isolated low cards with overlapping crowns.
  const keptPlants=plants.filter(p=>p[4]>=1.43);
  const roots=plants.filter(p=>p[4]<1.43);
  plants.length=0; plants.push(...keptPlants);
  for(const [x,,z] of roots){
    if(brushRand()>.24||!solid(x,z,5)||coastal(x,z))continue;
    const clump=[];
    for(let j=0;j<10;j++){
      const a=brushRand()*6.28,r=Math.sqrt(brushRand())*1.9;
      const u=x+Math.cos(a)*r,v=z+Math.sin(a)*r/scene.scale.z,y=ground.surface(u,v);
      if(!Number.isFinite(y)||onTrail(u,v)||!solid(u,v,3)||lakeDistance(u,v)<2)continue;
      if(placements.some(h=>Math.abs(h.x-u)<h.r+1&&Math.abs(h.z-v)<h.r+1))continue;
      clump.push([u,y,v,j%4,.74+brushRand()*.96]);
    }
    if(clump.length>=5)plants.push(...clump);
  }
  progress?.(59,"建立岩壁與灘地");
  const graniteFace=await new T.TextureLoader().loadAsync(foliage+"taiwu-face.png");
  graniteFace.colorSpace=T.SRGBColorSpace;
  graniteFace.wrapS=graniteFace.wrapT=T.RepeatWrapping;
  graniteFace.anisotropy=6;
  maps.push(graniteFace);
  const rockSlabs = taiwuOutcrops(group,scene.scale,ground.surface,graniteFace);
  const islandStems = islandWoodland({
    plants, scale:scene.scale, solid, coastal, road:onTrail, route, homes:allHomes,
    surface:ground.surface,
    forest:(x,z)=>pixels[4*(Math.floor(z+560)*2048+Math.floor(x+160))]<105,
  });
  for(let i=plants.length-1;i>=0;i--)if(wet(plants[i][0],plants[i][2]))plants.splice(i,1);
  // Use one physical height for cards, detailed meshes and ground shadows.
  for(const pt of plants) {
    const variation=.91+.095*Math.sin(pt[0]*5.93+pt[2]*9.37);
    pt[4]=Math.min(3.32,pt[4]*(pt[4]<2.15?.84:.69)*variation);
  }
  // Reuse broad crowns and thorn scrub in the distance. No coastal conifer slot.
  board.drawImage(flora, 0, 746, 603, 500, 4, 516, 504, 504);
  board.drawImage(flora, 624, 752, 635, 475, 516, 516, 504, 504);
  // Alpha cutouts are already keyed. The two crowns meet at an irregular boundary.
  const silhouettes = [
    [0, 62, 798, 615],
    [733, 0, 521, 695],
  ];
  silhouettes.forEach(([x, y, w, h], i) => {
    board.clearRect(512 * i, 0, 512, 512);
    board.save();
    board.beginPath();
    const seam = [
      [705, 0],
      [720, 242],
      [768, 303],
      [814, 450],
      [752, 700],
    ];
    board.moveTo(i ? 1024 : 0, 0);
    for (const [u, v] of seam)
      board.lineTo(i * 512 + 4 + ((u - x) / w) * 504, 4 + ((v - y) / h) * 504);
    board.lineTo(i ? 1024 : 0, 512);
    board.clip();
    board.drawImage(flora, x, y, w, h, i * 512 + 4, 4, 504, 504);
    board.restore();
  });
  const atlas = new T.CanvasTexture(board.canvas);
  atlas.colorSpace = T.SRGBColorSpace;
  maps.push(atlas);
  const geo = new T.PlaneGeometry(),
    offsets = [];
  // The distant canopy samples the same sun, sky and bounced soil light as the village.
  const mat = new T.MeshLambertMaterial({ map: atlas, alphaTest: 0.23 });
  // Grade the albedo in linear light, before direct sun and sky bounce.
  // Preserve luminance and leave warm trunks and dry straw alone.
  const leafGrade = `
    vec3 coastalLeaf(vec3 base) {
      float y=dot(base,vec3(.2126,.7152,.0722));
      float green=smoothstep(-.18,.18,(base.g-base.r)/max(y,.008));
      float dry=smoothstep(.04,.22,y);
      vec3 tint=mix(vec3(.94,1.,1.09),vec3(1.06,1.,.94),dry);
      tint/=dot(tint,vec3(.2126,.7152,.0722));
      return mix(base,y*tint,green*(.69+.12*dry));
    }
  `;
  function gradeSpray(shader) {
    shader.fragmentShader =
      leafGrade +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `#include <color_fragment>
       diffuseColor.rgb=coastalLeaf(diffuseColor.rgb);`,
      );
  }
  // One owner per tree, including the switching frame. Y stores a signed
  // planting flag, negative for trees omitted by the village clearing.
  const treeState = new T.InstancedBufferAttribute(
    new Float32Array(plants.length * 2),
    2,
  );
  treeState.setUsage(T.DynamicDrawUsage);
  geo.setAttribute("treeState", treeState);
  function crownBreadth(kind, x, z) {
    return 0.98 + 0.16 * Math.sin(4.146 * x + 2.71 * z);
  }
  const heightRatio = [0.93, 1.14, 1, 0.91];
  const treeSize = (x, z, h) =>
    h;
  function sightRadius(x, z) {
    const wave = Math.sin(x * 47.6 + z * 6.72) * 738.1;
    const seed = wave - Math.floor(wave);
    const density = T.MathUtils.smoothstep(
      Math.hypot((x - 402) / 77, (z - 227) / 54),
      0.72,
      1.1,
    );
    if (seed < 0.91 * (1 - density)) return -1;
    return 6.3 + 3.8 * (1 - seed);
  }
  const leafMaterials = [];
  function lightGroves(day) {
    for (const m of leafMaterials) m.emissiveIntensity = 0.09 + 0.23 * day;
  }
  const trunks = [];
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.study = study;
    shader.fragmentShader =
      leafGrade +
      "varying vec2 foliageUv;\n" +
      shader.fragmentShader
        .replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 {
 vec3 chlorophyll=coastalLeaf(diffuseColor.rgb);
 diffuseColor.rgb=(chlorophyll*.79+vec3(.012,.014,.009))*mix(.62,1.04,smoothstep(.06,.84,foliageUv.y));
 }
 `,
        )
        .replace(
          "#include <normal_fragment_begin>",
          `
 #include <normal_fragment_begin>
 vec2 crownXY=(foliageUv-vec2(.5,.55))*vec2(1.78,1.56);
 vec3 dome=vec3(crownXY,sqrt(max(.035,1.-dot(crownXY,crownXY))));
 normal=normalize(dome+.38*viewMatrix[1].xyz);
 `,
        );
    shader.vertexShader =
      "attribute vec2 treeState; uniform bool study; varying vec2 foliageUv; attribute vec2 tile;\n" +
      shader.vertexShader
        .replace(
          "#include <uv_vertex>",
          "#include <uv_vertex>\nvMapUv=(tile+uv)/vec2(2.,2.);",
        )
        .replace(
          "#include <project_vertex>",
          `
 foliageUv=uv;
 vec4 mvPosition=modelViewMatrix*instanceMatrix[3];
 {
 if((study && treeState.x>.5) || treeState.y<0.){gl_Position=vec4(2.,2.,2.,1.);return;}
 }
 mvPosition.xy+=vec2(position.x*instanceMatrix[0].x,(position.y+.47)*instanceMatrix[1].y);
 gl_Position=projectionMatrix*mvPosition;`,
        )
        .replace(
          "#include <worldpos_vertex>",
          // The billboard is displaced in view space. Sample the shadow at that displaced point.
          `vec4 worldPosition=vec4(cameraPosition+mvPosition.xyz*mat3(viewMatrix),1.);`,
        );
  };
  const trees = new T.InstancedMesh(geo, mat, plants.length);
  // Reserve the old atlas index 1 so the remaining species keep their IDs.
  const speciesCount = [0, 0, 0, 0];
  for (const pt of plants) {
    const [x, , z, id, height] = pt;
    pt[3] = height < 1.42 || (coastal(x,z) && pt[1]<3) ? 2+(id%2) : 0;
    if (coastal(x,z) && pt[1]<3) pt[4]=Math.min(height,1.55);
    speciesCount[pt[3]]++;
  }
  plants.forEach(([x, y, z, id, h], i) => {
    const planted = sightRadius(x,z) >= 0;
    treeState.setXY(i, 0, planted ? 1 : -1);
    if(planted && h >= 1.42) trunks.push({x,z,r:Math.min(.46,.12+h*.046)});
    const k = treeSize(x, z, h);
    offsets.push(id % 2, 1 - Math.floor(id / 2));
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, y, z);
    dummy.scale.set(
      treeHeightScale *
        k *
        crownBreadth(id, x, z) *
        [1.18, 0.79, 0.75, 0.94][id],
      treeHeightScale * k * heightRatio[id],
      1,
    );
    dummy.updateMatrix();
    trees.setMatrixAt(i, dummy.matrix);
    trees.setColorAt(
      i,
      new T.Color(0xf3ffd9).multiplyScalar(0.94 + random() * 0.48),
    );
  });
  geo.setAttribute(
    "tile",
    new T.InstancedBufferAttribute(new Float32Array(offsets), 2),
  );
  trees.receiveShadow = true;
  group.add(trees);
  const spray = await new T.TextureLoader()
    .loadAsync(foliage + "field-branch.png")
    .catch(() => null);
  if (spray) {
    spray.colorSpace = T.SRGBColorSpace;
    maps.push(spray);
  }
  // Root each shrub at the surface. Three folded sprays retain depth from
  // any azimuth. Cull whole sectors instead of testing each blade per frame.
  // Second channel records irregular wooded ground even when trees are subpixel.
  const coverBytes = new Uint8Array(512*512*2);
  uncultivated.mask.forEach((v,i)=>{coverBytes[2*i]=v});
  for (const [x,,z,,h] of plants) {
    const a=(x+128)/3, b=(z+560)/3.5;
    for(let i=Math.floor(a)-1;i<=a+1;i++)for(let j=Math.floor(b)-2;j<=b+2;j++){
      const w=Math.max(0,1-Math.hypot(i+.5-a,(j+.5-b)*.785)/(h*.35+.53));
      const n=2*(j*512+i)+1;
      coverBytes[n]=Math.min(255,coverBytes[n]+w*145);
    }
  }
  const wildCover = new T.DataTexture(coverBytes,512,512,T.RGFormat);
  wildCover.minFilter=wildCover.magFilter=T.LinearFilter;
  wildCover.needsUpdate=true;
  maps.push(wildCover,bayFields);
  const habitat = fieldHabitat({
    relics,
    wild:uncultivated.get,
    shoreBuffer:(x,z)=>!coastal(x,z),
    inland:(x,z)=>!wet(x,z)&&solid(x,z,8)&&inside(x,z-10),
    group, scale: scene.scale, ground, openGround, nearTrack, route, onTrail,
    plants, lanes, margin: bayMargin,land:shoreLine,homes:placements,paths:fieldPaths,
    axis(x,z){
      const m=bayMargin(x,z);
      if(m!==null){
        const i=4*(Math.floor(x*2)+512*Math.floor((z+64)*2));
        const data=bayFields.image.data;
        if(m<1.5||data[i+2]<97)return null;
        return Math.atan2(127.5-data[i],data[i+1]-127.5);
      }
      return null;
    }
  });
  progress?.(63,"載入黃牛與農田");
  const graze=await cattle(loader,urls['./replayModels/ox.glb'],group,scene.scale,habitat.sites,ground.surface,
    (x,z)=>!wet(x,z)&&solid(x,z,5)&&!onTrail(x,z)&&!route(x,z)&&
      !allHomes.some(h=>Math.hypot(x-h.x,(z-h.z)*scene.scale.z)<h.size*.76+1));
  const scrubTiles = new Map();
  const scrubGeometry = new T.PlaneGeometry(1, 1, 2, 1);
  const vertices = scrubGeometry.attributes.position;
  for (let j = 0; j < vertices.count; j++) {
    vertices.setZ(j, 0.42 * Math.abs(vertices.getX(j)));
    vertices.setY(j, vertices.getY(j) + 0.48);
  }
  scrubGeometry.computeVertexNormals();
  const thicket = new T.Texture(flora);
  thicket.colorSpace = T.SRGBColorSpace;
  thicket.needsUpdate = true;
  maps.push(thicket);
  const scrubMaterial = new T.MeshLambertMaterial({
    map: thicket,
    side: T.DoubleSide,
    alphaTest: 0.42,
    color: 0xfdf5d2,
    emissive: 0x232515,
  });
  leafMaterials.push(scrubMaterial);
  scrubMaterial.onBeforeCompile = (shader) => {
    gradeSpray(shader);
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `
      #include <uv_vertex>
      float silver=step(.0,sin(instanceMatrix[3].x*.69+instanceMatrix[3].z*.39)+.52*cos(instanceMatrix[3].z*.91));
      vMapUv=vec2(.012+.49*silver+uv.x*.477,.024+uv.y*.392);
    `,
    );
  };
  const tuft = new T.BufferGeometry();
  const blades = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4,
      r = 0.052 + (0.182 * (i % 7)) / 7,
      x = r * Math.cos(a),
      z = r * Math.sin(a);
    const w = 0.006 + 0.003 * Math.cos(i),
      h = 0.068 + (0.099 * (i % 5)) / 5;
    // Different blade planes keep grass visible from both sides of the road.
    const wx = w * Math.cos(a + 0.52),
      wz = w * Math.sin(a + 0.52);
    blades.push(
      x - wx,
      0,
      z - wz,
      x + wx,
      0,
      z + wz,
      x * 1.19 + 0.032,
      h,
      z * 1.21,
    );
  }
  tuft.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  const strawColors = [];
  for (let i = 0; i < blades.length / 9; i++) {
    const sunBleach = 0.5 + 0.5 * Math.sin(i * 8.13);
    strawColors.push(
      0.38,
      0.43,
      0.39,
      0.47,
      0.52,
      0.42,
      0.77 + 0.47 * sunBleach,
      0.95 + 0.19 * sunBleach,
      0.79 + 0.18 * sunBleach,
    );
  }
  tuft.setAttribute("color", new T.Float32BufferAttribute(strawColors, 3));
  tuft.computeVertexNormals();
  const straw = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    color: 0x958761,
    vertexColors: true,
  });
  let shrubCount = 0;
  if (spray)
    for (const [x, y, z] of shrubs) {
      if (onTrail(x, z) || lakeDistance(x, z) < 1.5 || !habitat.clear(x,z,.24)) continue;
      const u = Math.floor(x / 80),
        v = Math.floor(z / 80),
        key = u * 10000 + v;
      if (!scrubTiles.has(key))
        scrubTiles.set(key, { x: u * 80 + 40, z: v * 80 + 40, points: [] });
      scrubTiles.get(key).points.push([x, y, z]);
      shrubCount++;
    }
  // Narrow islands of volunteer grass grow at sheltered edges. These use
  // existing tile draws and a separate seed so battle placements stay stable.
  let edgeCount = 0;
  function fringeTufts(x, z, angle, radius, count) {
    if (x < 70 || x > 515 || z < 0 || z > 370) return;
    for (let j = 0; j < count; j++) {
      const a = angle + j * 1.67;
      const d = radius * (0.76 + 0.27 * Math.sin(j * 3.41 + angle));
      const px = x + d * Math.cos(a),
        pz = z + (d * Math.sin(a)) / scene.scale.z;
      const tile = scrubTiles.get(
        Math.floor(px / 80) * 10000 + Math.floor(pz / 80),
      );
      if (!tile || onTrail(px, pz) || lakeDistance(px, pz) < 1.4) continue;
      const floor = ground.surface(px, pz);
      if (!Number.isFinite(floor)) continue;
      (tile.fringe ??= []).push([
        px,
        floor,
        pz,
        a,
        0.74 + 0.45 * Math.cos(a * 3.43),
      ]);
      edgeCount++;
    }
  }
  // Find the first unpaved strip on each shoulder. Skip driveways and
  // track centres and break the strip into patches with different lengths.
  const vergeRoots = [];
  function growVerge(line) {
    let carry = 0;
    for (let n = 1; n < line.length; n++) {
      const [ax, az] = line[n - 1],
        [bx, bz] = line[n];
      const dx = bx - ax,
        dz = (bz - az) * scene.scale.z;
      const length = Math.hypot(dx, dz);
      if (length < 0.001) continue;
      const tx = dx / length,
        tz = dz / length;
      for (; carry < length; carry += 0.37) {
        const x = ax + carry * tx,
          z = az + (carry * tz) / scene.scale.z;
        if (!nearTrack(x,z,21) && Math.sin(x*.72+z*.45)<.17) continue;
        for (const side of [-1, 1]) {
          const cover =
            0.51 +
            0.29 * Math.sin(x * 0.73 + z * 0.43 + side * 1.6) +
            0.2 * Math.cos(z * 0.29 - x * 0.22);
          if (cover < 0.29) continue;
          const drift = 0.13 * Math.sin(x * 11 + z * 4);
          for (let d = 0.63; d < 3.3; d += 0.31) {
            const px = x + drift * tx - side * tz * d,
              pz = z + (drift * tz + side * tx * d) / scene.scale.z;
            const index =
              4 *
              (Math.floor((px + 40) * 3) + 2048 * Math.floor((pz + 120) * 3));
            if (packed.data[index] > 46 || onTrail(px, pz)) continue;
            if (nearTrack(px, pz, 1.6)) continue;
            if (!openGround(px, pz)) break;
            const floor = ground.surface(px, pz);
            const tile = scrubTiles.get(
              Math.floor(px / 80) * 10000 + Math.floor(pz / 80),
            );
            if (!tile || !Number.isFinite(floor)) break;
            const k =
              0.51 + 0.77 * cover + 0.13 * Math.sin(px * 9.14 + pz * 3.2);
            (tile.fringe ??= []).push([
              px,
              floor,
              pz,
              Math.atan2(-tz, tx) + drift,
              k,
              cover,
            ]);
            vergeRoots.push([px, pz, k]);
            edgeCount++;
            break;
          }
        }
      }
      carry -= length;
    }
  }
  fieldPaths.forEach(growVerge);
  for(const [x,z] of hedgeRoots)fringeTufts(x,z,x*.21,.68,12);
  for(const h of placements)fringeTufts(h.x,h.z,h.yaw,h.size*.72,18);
  for (const [x, z] of lowGrass)
    fringeTufts(x, z, x * 0.9 + z, 0.39 + brushRand() * 0.48, 9);
  for (const [x, , z, , h] of plants)
    fringeTufts(x, z, x * 7 + z * 4, 0.24 + h * 0.135, 3);
  for (const [x, , z, a] of walls) fringeTufts(x, z, a + x * 0.54, 0.34, 2);
  const tone = new T.Color();
  for (const tile of scrubTiles.values()) {
    const n = tile.points.length;
    const scrub = new T.InstancedMesh(scrubGeometry, scrubMaterial, n * 3);
    const grass = new T.InstancedMesh(
      tuft,
      straw,
      n * 4 + (tile.fringe?.length ?? 0),
    );
    grass.count = 0;
    tile.points.forEach(([x, y, z], i) => {
      const silver =
        Math.sin(x * 0.69 + z * 0.39) + 0.52 * Math.cos(z * 0.91) >= 0;
      const width = (silver ? 1.16 : 0.89) * (0.56 + random() * 1.02);
      const rotation = random() * Math.PI * 2;
      for (let k = 0; k < 3; k++) {
        dummy.position.set(x, y - 0.05, z);
        dummy.rotation.set(
          -0.22 - random() * 0.34,
          rotation + 2.094 * k,
          0,
          "YXZ",
        );
        dummy.scale.set(
          width,
          width * ((silver ? 0.43 : 0.78) + random() * 0.22),
          width,
        );
        dummy.updateMatrix();
        scrub.setMatrixAt(3 * i + k, dummy.matrix);
        scrub.setColorAt(
          3 * i + k,
          tone.setRGB(
            0.68 + random() * 0.53,
            0.74 + random() * 0.32,
            0.56 + random() * 0.28,
          ),
        );
      }
      if (x < 70 || x > 510 || z < 0 || z > 380) return;
      for (let k = 0; k < 4; k++) {
        const px = x + random() * 4 - 2,
          pz = z + random() * 4 - 2;
        const floor = ground.surface(px, pz);
        if (
          !Number.isFinite(floor) ||
          onTrail(px, pz) ||
          lakeDistance(px, pz) < 1.5
        )
          continue;
        dummy.position.set(px, floor - 0.02, pz);
        dummy.rotation.set(0, rotation + k, 0);
        dummy.scale.setScalar(1.06 + random() * 1.18);
        dummy.scale.y *= 1.5;
        dummy.updateMatrix();
        grass.setMatrixAt(grass.count++, dummy.matrix);
      }
    });
    for (const [x, y, z, a, k, cover = 0] of tile.fringe ?? []) {
      dummy.position.set(x, y - 0.016, z);
      dummy.rotation.set(0, a, 0);
      dummy.scale.set(
        (1.09 + 0.56 * cover) * k,
        (1.68 + 0.57 * cover) * k * 1.5,
        1.29 * k,
      );
      dummy.updateMatrix();
      grass.setMatrixAt(grass.count++, dummy.matrix);
    }
    tile.scrub = scrub;
    tile.grass = grass;
    scrub.receiveShadow = grass.receiveShadow = true;
    group.add(scrub, grass);
  }
  dummy.rotation.set(0, 0, 0, "XYZ");
  let woodlot;
  const groves = [];
  function showWoodlot(target, camera) {
    if (group.visible && camera) {
      const viewport =
        doc.documentElement.clientHeight || doc.defaultView.innerHeight;
      const view = doc.querySelector("canvas").dataset;
      view.fieldTiles = String(habitat.update(camera, viewport));
      view.fieldObjects = JSON.stringify({...habitat.stats, ...woodland, speciesCount, earthCounts, islandStems, rockSlabs, shedCounts});
      for (const tile of scrubTiles.values()) {
        const d = Math.max(
          1,
          Math.hypot(
            camera.position.x - tile.x,
            camera.position.y,
            camera.position.z - tile.z * scene.scale.z,
          ) - 50,
        );
        const size = projectedSpan(camera, viewport, 1, d);
        tile.scrub.visible = false;
        tile.grass.visible = tile.grass.count > 0 && size > 4.6;
      }
      let active = 0,
        housingChanged = false;
      for (const tile of sectors.values()) {
        const d = Math.hypot(
          camera.position.x - tile.x,
          camera.position.y,
          camera.position.z - tile.z * scene.scale.z,
        );
        // Use distance to the nearest part of a sector, not its centre.
        const size = projectedSpan(camera, viewport, 5, Math.max(1,d-34));
        const previous = tile.near ? (tile.close ? 2 : 1) : 0;
        tile.near = size > (tile.near ? 12 : 18);
        if (tile.near && !tile.detail.length) loadSector(tile);
        if (!tile.near && size < 16 && tile.detail.length)
          tile.detail.length = 0;
        if (tile.near) active++;
        tile.far.visible = !tile.near;
        tile.close = size > (tile.close ? 46 : 62);
        if (previous !== (tile.near ? (tile.close ? 2 : 1) : 0))
          housingChanged = true;
      }
      if (housingChanged) rebuildHousing();
      group.userData.activeSectors = active;
    }
    const on = study.value && group.visible;
    if (!woodlot && on) buildForest();
    if (!woodlot) return;
    woodlot.visible = on;
    if (!on) return;
    let count = 0;
    let ownershipChanged = false;
    // Instance order is layer first, tree second. Each prefix includes every
    // visible tree and samples all crown heights. Hysteresis limits popping.
    const pixels =
      doc.documentElement.clientHeight || doc.defaultView.innerHeight;
    for (const grove of groves) {
      if (!camera) continue;
      const d = Math.max(
        1,
        Math.hypot(
          camera.position.x - grove.center.x,
          camera.position.y,
          camera.position.z - grove.center.y * scene.scale.z,
        ) - 33,
      );
      const span = projectedSpan(camera, pixels, 3.8, d);
      // Screen size, not distance to the orbit pivot, determines the detail tier.
      const near = span > (grove.active ? 7 : 10);
      if (near !== grove.active) {
        grove.active = near;
        grove.mesh.visible = near;
        if (grove.sprays) grove.sprays.visible = near;
        for (const point of grove.points)
          treeState.setX(point[4], near ? 1 : 0);
        ownershipChanged = true;
      }
      if (!near) continue;
      count += grove.mesh.count;
      if (!grove.sprays) continue;
      const previous = grove.layers ?? 21;
      grove.layers =
        span > (previous === 21 ? 35 : 41)
          ? 21
          : span > (previous >= 14 ? 17 : 21)
            ? 14
            : 9;
      grove.sprays.count = grove.layers * grove.points.length;
    }
    if (ownershipChanged) treeState.needsUpdate = true;
    doc.querySelector("canvas").dataset.studyTrees = String(count);
  }
  function buildForest() {
    woodlot = new T.Group();
    group.add(woodlot);
    const lots = Array.from({ length: 4 }, () => new Map());
    for (const [treeIndex, plant] of plants.entries()) {
      if (treeState.getY(treeIndex) < 0) continue;
      const [x, y, z, id, h] = plant;
      const cx = Math.floor(x / 48) * 48 + 24,
        cz = Math.floor(z / 48) * 48 + 24,
        key = cx + "," + cz;
      const tiles = lots[id];
      if (!tiles.has(key))
        tiles.set(key, { center: new T.Vector2(cx, cz), lot: [] });
      tiles.get(key).lot.push([x, y, z, h, treeIndex]);
    }
    let state = 347;
    const rnd = () =>
      (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
    // Mipmapped leaf clusters break up the canopy at close range.
    const leaves = doc.createElement("canvas");
    leaves.width = leaves.height = 512;
    const ctx = leaves.getContext("2d");
    // R carries leaf tone and G records coverage, mipmapped together.
    ctx.fillStyle = "#800080";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1250; i++) {
      const x = rnd() * 512,
        y = rnd() * 512,
        a = rnd() * 6.283;
      for (let j = -3; j <= 3; j++) {
        const angle = a + j * 0.58,
          r = 3 + rnd() * 8;
        const v = Math.round(80 + rnd() * 88 + 14 * Math.cos(angle));
        ctx.fillStyle = "rgba(" + v + ",255," + v + ",.76)";
        ctx.beginPath();
        ctx.ellipse(
          (x + Math.cos(angle) * r + 512) % 512,
          (y + Math.sin(angle) * r + 512) % 512,
          3 + rnd() * 4,
          1.3 + rnd() * 1.7,
          angle,
          0,
          6.283,
        );
        ctx.fill();
      }
    }
    const leafMap = new T.CanvasTexture(leaves);
    leafMap.wrapS = leafMap.wrapT = T.RepeatWrapping;
    leafMap.generateMipmaps = true;
    leafMap.magFilter = T.LinearFilter;
    leafMap.minFilter = T.LinearMipMapLinearFilter;
    leafMap.needsUpdate = true;
    maps.push(leafMap);
    const foliageMaterial = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.93,
      emissive: 0x141a10,
    });
    leafMaterials.push(foliageMaterial);
    foliageMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.leafMap = { value: leafMap };
      shader.vertexShader =
        "attribute float leafSurface; varying vec4 canopy;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncanopy=vec4(position,leafSurface);",
        );
      shader.fragmentShader =
        leafGrade +
        "uniform sampler2D leafMap; varying vec4 canopy;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 // Two projections in tree space prevent a fixed sheet pattern at grazing angles.
 vec2 leafUv=canopy.xy+canopy.z*vec2(.57,-.74);
 vec2 branchUv=canopy.zy+canopy.x*vec2(-.48,.63);
 vec2 leafSample=texture2D(leafMap,leafUv*.71).rg;
 vec2 spraySample=texture2D(leafMap,branchUv*.33).rg;
 float detail=1.-smoothstep(.005,.031,length(fwidth(canopy.xyz)));
 if(canopy.w>.5){
   float cover=max(leafSample.g,spraySample.g*.88);
   // Open only well-resolved gaps. Minified foliage keeps a solid silhouette.
   if(cover<.13*detail) discard;
   float dappling=clamp((leafSample.r-.5)*1.7+(spraySample.r-.5)*.92,-.43,.42);
   float pockets=mix(.59,1.06,smoothstep(.08,.85,cover));
   diffuseColor.rgb=coastalLeaf(diffuseColor.rgb)*mix(.83,pockets*(1.+dappling),detail);
 }
 `,
        );
    };
    const card = new T.PlaneGeometry(1, 1, 2, 2);
    const pos = card.attributes.position;
    for (let n = 0; n < pos.count; n++)
      pos.setZ(n, 0.36 * Math.abs(pos.getX(n)) - 0.48 * pos.getY(n) ** 2);
    card.computeVertexNormals();
    const leafMaterial = new T.MeshLambertMaterial({
      map: spray,
      side: T.DoubleSide,
      alphaTest: 0.41,
      color: 0xb8b093,
      emissive: 0x10140a,
    });
    // Small leaves face many directions within a spray. A soft upward bias
    // prevents whole planes from flashing in unison as the lens turns.
    leafMaterial.onBeforeCompile = (shader) => {
      gradeSpray(shader);
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_begin>",
        `#include <normal_fragment_begin>
        vec3 upLeaf=viewMatrix[1].xyz;
        normal=normalize(normal*faceDirection*.54+upLeaf*.78);`,
      );
    };
    for (const [index, tiles] of lots.entries()) {
      if (!tiles.size) continue;
      const kind = index,
        clusters = [9, 9, 7, 8][kind];
      const crownCard = card;
      const leafMat = kind === 2 ? leafMaterial : leafMaterial.clone();
      leafMaterials.push(leafMat);
      if (kind === 3) {
        leafMat.onBeforeCompile = leafMaterial.onBeforeCompile;
        leafMat.color.setHex(0xb6b89c);
      } else if (kind !== 2) {
        // Full-tree cutouts have straight edges where a branch is cropped.
        // Retain the original individual leaf mask across each folded spray.
        const [x, y, w, h] =
          kind === 0 ? [15, 91, 633, 325] : [751, 7, 488, 266];
        const foliageCard = canvas(512);
        foliageCard.drawImage(spray.image, 0, 0, 512, 512);
        foliageCard.globalCompositeOperation = "source-atop";
        foliageCard.globalAlpha = 0.66;
        foliageCard.drawImage(flora, x, y, w, h, 0, 0, 512, 512);
        const leavesMap = new T.CanvasTexture(foliageCard.canvas);
        leavesMap.colorSpace = T.SRGBColorSpace;
        maps.push(leavesMap);
        leafMat.map = leavesMap;
        leafMat.onBeforeCompile = leafMaterial.onBeforeCompile;
        leafMat.color.setHex(kind === 0 ? 0xd8cfb4 : 0xbdbfb3);
        leafMat.emissive.setHex(kind === 0 ? 0x242216 : 0x1e201a);
      }
      const verts = [],
        normals = [],
        colors = [],
        leafSurface = [];
      function part(shape, scale, center, shade, bark = false) {
        const geo = shape.index ? shape.toNonIndexed() : shape;
        const p = geo.attributes.position,
          n = geo.attributes.normal;
        const v = new T.Vector3(),
          axis = new T.Vector3();
        for (let j = 0; j < p.count; j++) {
          v.fromBufferAttribute(p, j);
          axis.fromBufferAttribute(n, j);
          if (!bark) axis.copy(v);
          const r = bark
            ? 1
            : 1 +
              0.196 *
                Math.sin(7 * v.x + 4 * v.z + kind) *
                Math.cos(6 * v.y - 3 * v.x);
          v.multiplyScalar(r).multiply(scale).add(center);
          axis.divide(scale).normalize();
          const tone = bark
            ? 1
            : (0.63 + 0.67 * v.y) *
              (0.98 + 0.075 * Math.sin(v.x * 43 + v.z * 17 + v.y * 37));
          verts.push(v.x, v.y, v.z);
          normals.push(axis.x, axis.y, axis.z);
          colors.push(shade.r * tone, shade.g * tone, shade.b * tone);
          leafSurface.push(bark ? 0 : 1);
        }
        if (geo !== shape) geo.dispose();
        shape.dispose();
      }
      const vec = (...a) => new T.Vector3(...a);
      part(
        new T.CylinderGeometry(0.016, 0.032, 0.71, 7),
        vec(1, 1, 1),
        vec(0, 0.274, 0),
        new T.Color(0x594131),
        true,
      );
      // One branch skeleton drives both the solid lobes and the open leaf fringe.
      // Broad crown, upright thicket and low forked crown.
      const lobes = [];
      const up = vec(0, 1, 0);
      const limbTint = new T.Color(0x4c3926);
      function limb(from, to, basal, tip) {
        const axis = to.clone().sub(from);
        const shape = new T.CylinderGeometry(
          tip,
          basal,
          axis.length(),
          5,
          1,
          true,
        );
        shape.applyQuaternion(
          new T.Quaternion().setFromUnitVectors(up, axis.normalize()),
        );
        part(shape, vec(1, 1, 1), from.clone().lerp(to, 0.5), limbTint, true);
      }
      for (let j = 0; j < clusters; j++) {
        const level = j / (clusters - 1);
        const a = j * 2.39996 + kind + 0.31 * Math.sin(j * 4.3);
        const w = [0.184, 0.138, 0.131, 0.149][kind] * (1 - 0.23 * level);
        const radius =
          j === clusters - 1
            ? 0
            : w * ([1.27, 1.46, 1.12, 1.21][kind] - 0.79 * level);
        const shade = new T.Color(
          [0x514f39, 0x647264, 0x655e40, 0x4d5147][kind],
        ).multiplyScalar(0.92 + rnd() * 0.16);
        const span = vec(
          w * 0.71,
          [0.081, 0.091, 0.105, 0.077][kind] + rnd() * 0.034,
          w * (0.53 + 0.28 * rnd()),
        );
        const fork =
          kind === 3 ? (j % 2 ? 1 : -1) * (0.058 + 0.062 * level) : 0;
        const tip = vec(
          Math.cos(a) * radius + fork,
          [0.52, 0.44, 0.41, 0.34][kind] +
            level * [0.28, 0.49, 0.45, 0.48][kind] +
            rnd() * 0.047,
          Math.sin(a) * radius,
        );
        const base = vec(0, Math.min(0.59, tip.y * 0.58), 0);
        const joint = base.clone().lerp(tip, 0.53);
        joint.x += 0.035 * Math.sin(a);
        joint.z -= 0.036 * Math.cos(a);
        limb(base, joint, 0.019 - 0.006 * level, 0.011);
        limb(joint, tip, 0.012, 0.004);
        lobes.push({ tip, span, level });
        const mass = new T.IcosahedronGeometry(1, 1);
        mass.rotateY(a).rotateX(0.39 * Math.sin(a));
        part(
          mass,
          span.clone().multiplyScalar(0.86),
          tip,
          shade,
        );
      }
      const g = new T.BufferGeometry();
      for (const [key, array] of Object.entries({
        position: verts,
        normal: normals,
        color: colors,
      }))
        g.setAttribute(key, new T.Float32BufferAttribute(array, 3));
      g.setAttribute(
        "leafSurface",
        new T.Float32BufferAttribute(leafSurface, 1),
      );
      for (const { center, lot } of tiles.values()) {
        const mesh = new T.InstancedMesh(g, foliageMaterial, lot.length);
        mesh.userData.center = center;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        lot.forEach(([x, y, z, h], i) => {
          dummy.position.set(x, y, z);
          dummy.rotation.set(
            0,
            rnd() * 6.283,
            0,
          );
          const k = treeSize(x, z, h);
          dummy.scale.set(
            [1.19, 0.95, 0.9, 1.04][kind] * k * crownBreadth(kind, x, z),
            treeHeightScale * k * heightRatio[kind],
            k * [1.73, 1.35, 1.32, 1.48][kind] * crownBreadth(kind, x, z),
          );
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          mesh.setColorAt(
            i,
            new T.Color().setRGB(
              0.78 + rnd() * 0.31,
              0.84 + rnd() * 0.19,
              0.76 + rnd() * 0.32,
            ),
          );
        });
        mesh.computeBoundingSphere();
        const grove = {
          mesh,
          center,
          points: lot,
        };
        groves.push(grove);
        woodlot.add(mesh);
        if (!spray) continue;
        const sprays = new T.InstancedMesh(crownCard, leafMat, lot.length * 21);
        sprays.receiveShadow = true;
        sprays.userData = { center, leaves: true };
        const local = new T.Matrix4();
        lot.forEach(([x, , z], i) => {
          const fullness =
            1 + 0.13 * Math.sin(x * 12.32 - z * 4.61);
          mesh.getMatrixAt(i, local);
          for (let j = 0; j < 21; j++) {
            // Keep a spray on every branch even at the nine-layer LOD.
            const layer = (j % 3) * 7 + Math.floor(j / 3);
            const { tip, span, level } = lobes[layer % lobes.length];
            const angle =
              Math.atan2(tip.x, tip.z) +
              (rnd() - 0.5) * 1.04 +
              Math.floor(layer / lobes.length) * 2.4;
            const lift = (rnd() - 0.38) * 1.36;
            const r = 0.63 + 0.58 * rnd();
            dummy.position.set(
              tip.x + Math.sin(angle) * span.x * r,
              tip.y + lift * span.y,
              tip.z + Math.cos(angle) * span.z * r,
            );
            dummy.rotation.set(
              -0.28 - rnd() * 0.95,
              angle,
              0.48 * Math.sin(i + j),
              "YXZ",
            );
            const slot = layer * lot.length + i;
            const spread =
              (0.34 + 0.18 * rnd()) * (layer < 9 ? 1.1 : 0.91) * fullness;
            dummy.scale.set(
              spread * [1.21, 0.66, 0.86, 1.04][kind],
              spread * ([0.76, 0.81, 0.81, 0.68][kind] + 0.24 * rnd()),
              spread,
            );
            sprays.setColorAt(
              slot,
              new T.Color().setRGB(
                0.57 + level * 0.44,
                0.59 + level * 0.32,
                0.61 + level * 0.34,
              ),
            );
            dummy.updateMatrix();
            sprays.setMatrixAt(slot, dummy.matrix.premultiply(local));
          }
        });
        sprays.computeBoundingSphere();
        grove.sprays = sprays;
        woodlot.add(sprays);
      }
    }
  }

  const lit = allHomes.filter((_, i) => i % 5 === 1);
  const lamps = new T.BufferGeometry(),
    coords = [];
  lit.forEach(({ x, y, z, yaw, size }) => {
    for (const sign of [-1, 1])
      coords.push(
        x + sign * 0.43 * size * Math.sin(yaw),
        y + 0.32 * size,
        z + sign * 0.43 * size * Math.cos(yaw),
      );
  });
  lamps.setAttribute("position", new T.Float32BufferAttribute(coords, 3));
  const windows = new T.Points(
    lamps,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      uniforms: { night: { value: 0 }, clock: { value: 0 } },
      vertexShader: `uniform float clock;varying float brightness;
 void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.);
 gl_Position=projectionMatrix*mv;
 float phase=dot(position,vec3(4.31,1.23,7.19));
 brightness=.78+.14*sin(clock*5.+phase)+.08*sin(clock*11.+phase*3.);
 gl_PointSize=clamp(1180./max(1.,-mv.z),2.,17.)*brightness;
 }`,
      fragmentShader: `uniform float night;varying float brightness;
 void main(){vec2 uv=gl_PointCoord-.5;uv.x*=1.27;
 float d=length(uv);float glow=1.-smoothstep(.035,.49,d);
 gl_FragColor=vec4(mix(vec3(1.,.42,.09),vec3(1.,.92,.57),glow*glow),night*brightness*glow);}
 `,
    }),
  );
  group.add(windows);
  // RGB = non-directional occlusion, organic litter and worn yard soil.
  // Reuse the existing field sampler. Alpha carries original parcel luminance.
  const groundMask = canvas(2048);
  groundMask.fillStyle = "#000";
  groundMask.fillRect(0, 0, 2048, 2048);
  groundMask.scale(3, 3);
  groundMask.translate(40, 120);
  groundMask.globalCompositeOperation = "screen";
  function stampMap(stops) {
    const disk = canvas(64);
    const grad = disk.createRadialGradient(32, 32, 0, 32, 32, 32);
    for (const [d, tint] of stops) grad.addColorStop(d, tint);
    disk.fillStyle = grad;
    disk.fillRect(0, 0, 64, 64);
    return disk.canvas;
  }
  const rootStamp = stampMap([
    [0, "#f4af00"],
    [0.18, "#9bc800"],
    [0.53, "#345b00"],
    [1, "#000000"],
  ]);
  const bushStamp = stampMap([
    [0, "#abbb00"],
    [0.38, "#3b7200"],
    [1, "#000000"],
  ]);
  // Dust and dry litter follow the actual tufts even after the blades
  // disappear at distance, avoiding a sharp change along the road edge.
  const vergeStamp = stampMap([
    [0, "#395800"],
    [0.51, "#163500"],
    [1, "#000000"],
  ]);
  for (const [x, z, k] of vergeRoots) {
    const r = 0.46 * k;
    groundMask.drawImage(
      vergeStamp,
      x - r,
      z - r / scene.scale.z,
      2 * r,
      (2 * r) / scene.scale.z,
    );
  }
  for (const [x,z,r] of habitat.roots)
    groundMask.drawImage(bushStamp,x-r,z-r/scene.scale.z,2*r,2*r/scene.scale.z);
  for (const [x, , z, , height] of plants) {
    const r = Math.min(4.1, 0.42 + 0.69 * height);
    groundMask.drawImage(rootStamp, x - r, z - 1.28 * r, 2 * r, 2.56 * r);
  }
  for (const tile of scrubTiles.values())
    for (const [x, , z] of tile.points)
      groundMask.drawImage(bushStamp, x - 1.04, z - 1.29, 2.08, 2.58);
  for (const [x, , z, angle] of walls) {
    groundMask.save();
    groundMask.translate(x, z);
    groundMask.scale(1, 1 / scene.scale.z);
    groundMask.rotate(-angle);
    groundMask.drawImage(bushStamp, -0.48, -0.63, 0.96, 1.26);
    groundMask.restore();
  }
  for (const h of allHomes) {
    if (h.x < -48 || h.x > 650 || h.z < -128 || h.z > 570) continue;
    groundMask.save();
    groundMask.translate(h.x, h.z);
    groundMask.scale(1, 1 / scene.scale.z);
    groundMask.rotate(Math.PI / 2 - h.yaw);
    function pad(x, z, w, d, border, color) {
      groundMask.fillStyle = color;
      groundMask.beginPath();
      groundMask.roundRect(
        x - w / 2 - border,
        z - d / 2 - border,
        w + border * 2,
        d + border * 2,
        border + 0.08,
      );
      groundMask.fill();
    }
    const k = h.size;
    pad(0, 0.25, k, k * 0.73, 2.35, "#000024");
    pad(0, 0.25, k, k * 0.73, 1.53, "#000039");
    pad(0, 0.25, k, k * 0.73, 0.77, "#000059");
    pad(0, k * 0.31, k * 0.56, k * 0.48, 0.62, "#000077");
    function foundation(x, z, w, d) {
      for (const [border, c] of [
        [1.12, "#111400"],
        [0.68, "#1d1700"],
        [0.38, "#381700"],
        [0.15, "#731100"],
        [0, "#930000"],
      ])
        pad(k * x, k * z, k * w, k * d, border, c);
    }
    for (const [x, z, w, d] of courtyardPlan(h.type)) foundation(x, z, w, d);
    groundMask.restore();
  }
  // Feather a broken grassy shoulder into the compacted centre of each lane.
  groundMask.save();
  groundMask.lineCap = groundMask.lineJoin = "round";
  for (const entry of approaches) {
    for (const [width, color] of [
      [2.42, "#021006"],
      [1.74, "#031014"],
      [1.18, "#00002e"],
      [0.72, "#000064"],
    ]) {
      groundMask.strokeStyle = color;
      groundMask.lineWidth = width;
      groundMask.stroke(entry);
    }
  }
  groundMask.restore();
  const coverPixels = ctx.getImageData(0, 0, 2048, 2048).data;
  const masks = groundMask.getImageData(0, 0, 2048, 2048).data;
  for (let i = 0; i < masks.length; i += 4)
    masks[i + 3] = Math.round(
      (coverPixels[i] + 2 * coverPixels[i + 1] + coverPixels[i + 2]) * 0.25,
    );
  const map = new T.DataTexture(new Uint8Array(masks.buffer), 2048, 2048);
  map.flipY = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 2;
  maps.push(map);
  map.needsUpdate = true;
  const stats = {
    districts: Object.fromEntries(
      sites.map((name, i) => [
        name,
        placements.filter((h) => h.village === i).length,
      ]),
    ),
    sectors: sectors.size,
    lakeHomes: [0, 1].map(
      (id) => placements.filter((h) => h.village === id).length,
    ),
    stripCount,
    field, strikeFields,
    fieldTrees: beforeRoads - groveStart,
    woodland,
    habitat: habitat.stats,
    laneBrush,
    vergeTufts: vergeRoots.length,
    shrubs: shrubCount,
    edgeCount,
    lit: lit.length,
    roadTrees: roadsideCount,
    treeHeight: plants.reduce((sum,p)=>sum+p[4],0)/plants.length,
    averageHeight,
    yardTrees: bushes.length,
    wallBlocks: walls.length,
    trees: plants.length,
    speciesCount,
    rejected,
    plants: plants.length + shrubCount,
    homes: allHomes.length,
    regionalHomes: regionalHomes.length,
    lieyuHomes: regionalHomes.filter((h) => h.x < 0).length,
    roads: network.roads.length,
    local: obstacles.length,
    blocks: villages.map(
      ([x, z]) =>
        placements.filter((h) => Math.hypot(h.x - x, h.z - z) < 49).length,
    ),
  };
  return {
    anchors,
    buildings,
    showWoodlot,graze,
    surface: ground.surface,
    field, strikeFields,
    group,
    windows,
    bayFields,
    pack:relics.pack,relics,
    wildCover,
    map,
    trailMap,
    regionalMap,
    obstacles,
    walkSpace: walkSpace(allHomes, recipes, trunks, walls, scene.scale.z),
    stats,
    treeMaterial: mat,
    lightGroves,
  };
}
