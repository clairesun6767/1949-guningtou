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
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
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
        const dx = 9 + random() * 22;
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
  function shadow(x, z, r) {
    const shade = ctx.createRadialGradient(x, z, 0, x, z, r);
    shade.addColorStop(0, "#171606ce");
    shade.addColorStop(1, "#26200e00");
    ctx.fillStyle = shade;
    ctx.fillRect(x - r, z - r, 2 * r, 2 * r);
  }
  const map = new T.CanvasTexture(ctx.canvas);
  map.anisotropy = 8;
  maps.push(map);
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
  const laneside = [];
  for (const f of features) {
    if (
      f.properties.layer !== "roads" ||
      f.geometry.type !== "LineString" ||
      /橋|堤|碼頭|機場/.test(f.properties.name || "")
    )
      continue;
    const line = f.geometry.coordinates.map(project);
    const w = f.properties.category === "road-local" ? 1.12 : 1.95;
    paths.beginPath();
    for (const p of line) paths.lineTo(...p);
    for (const [width, c] of [
      [w + 0.85, "#fff6"],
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
    paths.lineWidth = 1.42;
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
      [1.3, 0.28],
      [0, 0.96],
    ]) {
      regionalYards.lineWidth = w / 10 + extra;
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
        [246, 232, 0.7],
        [238, 223, 0.56],
        [251, 218, -0.78],
      ],
      [
        [188, 201, 0.1],
        [195, 207, -0.12],
      ],
      [
        [424, 234, -0.64],
        [434, 242, 0.94],
        [414, 231, -0.71],
      ],
      [
        [300, 323, 0.55],
        [310, 319, -0.95],
      ],
    ][i] || [[cx, cz, axis]];

    for (const [ox, oz, theta] of blocks)
      for (let a = -16; a <= 16; a++)
        for (let b = -16; b <= 16; b++) {
          const u = a * (i < 2 ? 3.45 : 3.18) + (b % 2) * 0.31,
            v = b * (i < 2 ? 3.65 : 3.345) + Math.trunc(b / 3) * 1.12;
          const x =
            ox + u * Math.cos(theta) + v * Math.sin(theta) + random() * 0.23;
          const z =
            oz + v * Math.cos(theta) - u * Math.sin(theta) + random() * 0.22;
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
            rank: u * u + v * v * 0.83 + coverAt(x, z) * 70 + random() * 22,
          });
        }
    slots.sort((a, b) => a.rank - b.rank);
    for (const { x, z, yaw } of slots) {
      const type =
        i < 2
          ? random() < 0.55
            ? 0
            : 1
          : random() < 0.06
            ? 3
            : Math.floor(random() * 3);
      const size = [10, 11, 14, 11][type] * 0.225 * (0.95 + 0.12 * random()),
        r = size * 0.71;
      if (
        onTrail(x, z) ||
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
      const h = { x, z, r, y, yaw, size, type, village: i };
      placements.push(h);
      if (local) {
        obstacles.push(h);
        shadow(x + 2, z + 2, size);
      }
      if (
        ++count >=
        (i < 2
          ? [56, 54][i]
          : 12 * (local ? [14, 16, 10, 18, 20, 8, 18][i] : 8))
      )
        break;
    }
  }
  // Sparse farmsteads along the open belt inland of the north coast.
  for (let i = 0; i < 320; i++) {
    const x = 212 + random() * 229,
      z = 0.72 * x - 100 + random() * 72;
    if (
      !inside(x, z) ||
      onTrail(x, z) ||
      !solid(x, z, 3) ||
      lakeDistance(x, z) < 6 ||
      lanes.some((p) => Math.hypot(x - p.x, z - p.z) < 9) ||
      placements.some((p) => Math.hypot(x - p.x, z - p.z) < 4)
    )
      continue;
    const y = ground.surface(x, z);
    if (!Number.isFinite(y)) continue;
    if (!route(x, z)) {
      const h = {
        x,
        y,
        z,
        r: 1.8,
        type: i % 3,
        size: 2.484,
        yaw: 0.46 + random() * 0.49,
      };
      placements.push(h);
      obstacles.push(h);
      shadow(x + 1, z + 1, 2.28);
    }
  }
  // Satellite roof patches with street-facing axes, prefiltered to the replay shoreline.
  const regionalHomes = [];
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
    regionalHomes.push({
      x,
      y,
      z,
      yaw: angle / 100,
      size: 2.28 + 0.09 * (i % 4),
      type: i % 4,
      outer: true,
    });
  }
  const allHomes = placements.concat(regionalHomes);
  // Use the model footprint and yaw for each packed-earth courtyard.

  function drawYard(ctx, h, box) {
    const w = (box.max.x - box.min.x) * h.size,
      d = (box.max.z - box.min.z) * h.size;
    ctx.save();
    ctx.translate(h.x, h.z);
    ctx.rotate(Math.PI / 2 - h.yaw);
    ctx.translate(
      (box.min.x + box.max.x) * h.size * 0.5,
      (box.min.z + box.max.z) * h.size * 0.5,
    );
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
        d + 2 * pad,
        pad * 0.88,
      );
      ctx.fill();
    }
    ctx.restore();
  }
  const models = import.meta.glob("./replayModels/home*.glb", {
    eager: true,
    query: "?url",
    import: "default",
  });
  const loader = new GLTFLoader();
  const dummy = new T.Object3D();
  await Promise.all(
    [0, 1, 2, 3].map(async (type) => {
      const { scene: model } = await loader.loadAsync(
        models["./replayModels/home" + type + ".glb"],
      );
      model.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(model);
      const houses = allHomes.filter((p) => p.type === type);
      for (const h of houses)
        drawYard(
          !h.outer && h.x < 635 && h.z < 550 ? paths : regionalYards,
          h,
          box,
        );
      model.traverse((o) => {
        if (!o.isMesh) return;
        const mat = o.material;
        for (const tex of Object.values(mat))
          if (tex?.isTexture) {
            tex.anisotropy = 4;
            maps.push(tex);
          }
        mat.roughness = 0.94;
        mat.metalness = 0;
        const mesh = new T.InstancedMesh(o.geometry, mat, houses.length);
        mesh.castShadow = mesh.receiveShadow = true;
        houses.forEach(({ x, y, z, size, yaw }, i) => {
          dummy.position.set(x, y - box.min.y * size - 0.055, z);
          dummy.rotation.y = yaw - Math.PI / 2;
          dummy.scale.setScalar(size);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix.clone().multiply(o.matrixWorld));
        });
        group.add(mesh);
      });
    }),
  );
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
  for (let i = 0; i < outer.length; i += 4) {
    packed.data[i] = packed.data[i + 3];
    packed.data[i + 1] = outer[i + 3];
    packed.data[i + 2] = rimPixels[i + 3];
    packed.data[i + 3] = 255;
  }
  paths.putImageData(packed, 0, 0);
  paths.restore();
  trailMap.needsUpdate = true;
  // User-provided pine cutouts.
  // A camera-facing quad per plant keeps the whole island in one draw.
  const averageHeight =
    placements.reduce(
      (sum, h) => sum + (h.size / 1.2) * [0.472, 0.599, 0.461, 0.6][h.type],
      0,
    ) / placements.length;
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
    if (near) shadow(x + 0.28, z + 0.23, averageHeight * 0.72);
    const y = ground.surface(x, z);
    if (!Number.isFinite(y)) {
      rejected++;
      return;
    }
    plants.push([x, y, z, id, 1.8 * averageHeight]);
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
  // Cut the four supplied sprites from their original sheets. Key white before mipmap filtering to avoid pale silhouettes.
  const [sheet, pine] = await Promise.all(
    ["replay-pines.png", "replay-pine-single.png"].map((f) =>
      new T.ImageLoader().loadAsync(foliage + f),
    ),
  );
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
  const beforeRoads = plants.length;
  for (const [x, z] of laneside) {
    if (random() < 0.26 || !solid(x, z, 2) || onTrail(x, z) || !inside(x, z))
      continue;
    plant(x, z, Math.floor(random() * 4));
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
  let kept = 0,
    yardCount = 0;
  for (const tree of plants) {
    const [x, z] = tree;
    if (regionalTrail(x, z)) continue;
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
    if (
      yards.has(Math.round(tree[0] / 3) * 10000 + Math.round(tree[2] / 3)) &&
      ++yardCount % 2 === 0
    )
      continue;
    plants[kept++] = tree;
  }
  const roadsideCount = plants.length - beforeRoads;
  plants.length = kept;
  // Keep scattered trees inland. Use the remaining shoreline locations for low shrubs.
  const shrubs = plants.filter(([x, , z], i) => coastal(x, z) || i % 3 === 0);
  function coastal(x, z) {
    return (
      rimPixels[
        4 * (Math.floor((x + 2048) / 2) + 2048 * Math.floor((z + 2048) / 2)) + 3
      ] > 18
    );
  }
  const treeHeightScale = 0.8 * 1.5,
    treeCountScale = 1.2;
  const extras = [];
  let survivors = 0;
  for (const tree of plants) {
    const [x, , z] = tree;
    const draw = Math.sin(x * 31.4 + z * 16.2) * 9357.6;
    const rank = (draw - Math.floor(draw)) / (coastal(x, z) ? 0.012 : 0.104);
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
  const crops = [
    [sheet, 24, 124, 315, 413],
    [sheet, 343, 13, 349, 523],
    [sheet, 693, 93, 287, 444],
    [pine, 1, 10, 370, 520],
  ];
  crops.forEach(([img, x, y, w, h], i) =>
    board.drawImage(
      img,
      x,
      y,
      w,
      h,
      (i % 2) * 512 + 4,
      (i >> 1) * 512 + 4,
      504,
      504,
    ),
  );
  const needles = board.getImageData(0, 0, 1024, 1024);
  const rgba = needles.data;
  for (let n = 0; n < rgba.length; n += 4) {
    const a =
      1 -
      T.MathUtils.smoothstep(
        Math.min(rgba[n], rgba[n + 1], rgba[n + 2]),
        128,
        231,
      );
    rgba[n + 3] *= a;
    for (let i = 0; i < 3; i++)
      rgba[n + i] = Math.max(
        0,
        Math.min(rgba[n + i], (rgba[n + i] - 255 * (1 - a)) / Math.max(0.1, a)),
      );
  }
  board.putImageData(needles, 0, 0);
  const atlas = new T.CanvasTexture(board.canvas);
  atlas.colorSpace = T.SRGBColorSpace;
  maps.push(atlas);
  const geo = new T.PlaneGeometry(),
    offsets = [];
  const mat = new T.MeshBasicMaterial({ map: atlas, alphaTest: 0.23 });
  const forestFocus = new T.Vector2();
  const centres = moving.map(() => new T.Vector3());
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.study = study;
    shader.uniforms.forestFocus = { value: forestFocus };
    shader.uniforms.squads = { value: centres };
    shader.fragmentShader =
      "uniform bool study; varying vec2 foliageUv;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
 #include <color_fragment>
 {
 vec2 q=foliageUv-.5;
 float key=clamp(.5+q.y*.74-q.x*.61,.0,1.);
 vec3 green=mix(vec3(.046,.043,.026),vec3(.234,.191,.104),key*key);
 float leaf=dot(diffuseColor.rgb,vec3(.24,.69,.07));
 float relief=.65+.68*smoothstep(.01,.24,leaf);
 diffuseColor.rgb=mix(green,diffuseColor.rgb*.54,.23)*(.78+.48*key)*relief;
 }
 `,
      );
    shader.vertexShader =
      "uniform vec2 forestFocus; uniform bool study; uniform vec3 squads[" +
      moving.length +
      "]; varying vec2 foliageUv; attribute vec2 tile;\n" +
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
 vec2 pos=instanceMatrix[3].xz;
 if(study && instanceMatrix[2].z>.75 && distance(floor(pos/48.)*48.+24.,forestFocus)<124.){gl_Position=vec4(2.,2.,2.,1.);return;}
 float zone=1.-smoothstep(.72,1.1,length((pos-vec2(402.,227.))/vec2(77.,54.)));
 float seed=fract(sin(dot(pos,vec2(47.6,6.72)))*738.1);
 if(pos.x<500. && pos.y>-100. && pos.y<340.){
 for(int i=0;i<${moving.length};i++){
 float dist=distance(pos,squads[i].xz);
 zone=max(zone,1.-smoothstep(7.,19.,dist));
 }
 }
 if(seed<zone*.91){gl_Position=vec4(2.,2.,2.,1.);return;}
 }
 mvPosition.xy+=vec2(position.x*instanceMatrix[0].x,(position.y+.47)*instanceMatrix[1].y);
 gl_Position=projectionMatrix*mvPosition;`,
        );
  };
  const trees = new T.InstancedMesh(geo, mat, plants.length);
  plants.forEach(([x, y, z, id, h], i) => {
    offsets.push(id % 2, 1 - Math.floor(id / 2));
    dummy.rotation.set(0, 0, 0);
    dummy.position.set(x, y, z);
    dummy.scale.set(
      (0.91 * h * scene.scale.y * crops[id][3]) / crops[id][4],
      treeHeightScale * h * scene.scale.y,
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
  trees.onBeforeRender = () =>
    moving.forEach(({ group: g }, i) => {
      if (g.visible) centres[i].copy(g.position);
      else centres[i].set(9999, 0, 9999);
    });
  group.add(trees);
  // A low, broad crown with no exposed trunk for the undergrowth.
  const brushGeo = geo.clone();
  const brush = new T.InstancedMesh(brushGeo, mat, shrubs.length);
  const tint = new T.Color(0xf2ffab).multiplyScalar(2.05);
  shrubs.forEach(([x, y, z, id, h], i) => {
    const xx = x + 1.46 * Math.cos(i * 2.4),
      zz = z + 1.46 * Math.sin(i * 2.4);
    const floor = ground.surface(xx, zz);
    const valid =
      Number.isFinite(floor) && !onTrail(xx, zz) && lakeDistance(xx, zz) > 1;
    dummy.position.set(
      valid ? xx : x,
      (valid ? floor : y) - 0.16,
      valid ? zz : z,
    );
    dummy.scale.set(1.25 + random(), 0.49 + random() * 0.44, 0.5);
    dummy.updateMatrix();
    brush.setMatrixAt(i, dummy.matrix);
    brush.setColorAt(i, tint);
  });
  brushGeo.setAttribute(
    "tile",
    new T.InstancedBufferAttribute(
      new Float32Array(
        shrubs.flatMap((p) => [p[3] % 2, 1 - Math.floor(p[3] / 2)]),
      ),
      2,
    ),
  );
  group.add(brush);

  // Keep distant forests on the atlas. The same tile centres drive both representations.
  let woodlot;
  function showWoodlot(target) {
    const on = study.value && group.visible;
    if (on) forestFocus.set(target.x / scene.scale.x, target.z / scene.scale.z);
    if (!woodlot && on) buildForest();
    if (!woodlot) return;
    woodlot.visible = on;
    if (!on) return;
    let count = 0;
    for (const mesh of woodlot.children) {
      mesh.visible = forestFocus.distanceTo(mesh.userData.center) < 124;
      if (mesh.visible) count += mesh.count;
    }
    doc.querySelector("canvas").dataset.studyTrees = String(count);
  }
  function buildForest() {
    woodlot = new T.Group();
    group.add(woodlot);
    const lots = Array.from({ length: 3 }, () => new Map());
    const fraction = (v) => v - Math.floor(v);
    for (const [x, y, z, id, h] of plants) {
      const density = T.MathUtils.smoothstep(
        Math.hypot((x - 402) / 77, (z - 227) / 54),
        0.72,
        1.1,
      );
      if (
        fraction(Math.sin(x * 47.6 + z * 6.72) * 738.1) <
        0.91 * (1 - density)
      )
        continue;
      const cx = Math.floor(x / 48) * 48 + 24,
        cz = Math.floor(z / 48) * 48 + 24,
        key = cx + "," + cz;
      const tiles = lots[id % 3];
      if (!tiles.has(key))
        tiles.set(key, { center: new T.Vector2(cx, cz), lot: [] });
      tiles.get(key).lot.push([x, y, z, h]);
    }
    let state = 347;
    const rnd = () =>
      (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
    // Mipmapped leaf clusters break up the canopy at close range.
    const leaves = doc.createElement("canvas");
    leaves.width = leaves.height = 512;
    const ctx = leaves.getContext("2d");
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 1250; i++) {
      const x = rnd() * 512,
        y = rnd() * 512,
        a = rnd() * 6.283;
      for (let j = -3; j <= 3; j++) {
        const angle = a + j * 0.58,
          r = 3 + rnd() * 8;
        const v = Math.round(80 + rnd() * 88 + 14 * Math.cos(angle));
        ctx.fillStyle = "rgba(" + v + "," + v + "," + v + ",.76)";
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
    foliageMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.leafMap = { value: leafMap };
      shader.uniforms.squads = { value: centres };
      shader.vertexShader =
        "uniform vec3 squads[" +
        moving.length +
        "]; varying vec3 canopy;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ncanopy=position;for(int i=0;i<" +
            moving.length +
            ";i++){if(distance(instanceMatrix[3].xz,squads[i].xz)<6.){gl_Position=vec4(2.,2.,2.,1.);return;}}",
        );
      shader.fragmentShader =
        "uniform sampler2D leafMap; varying vec3 canopy;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `
 #include <color_fragment>
 vec2 leafUv=canopy.xy+canopy.z*vec2(.57,-.74);
 float fine=texture2D(leafMap,leafUv*.84).r;
 float twigs=texture2D(leafMap,leafUv*.31).g;
 float dappling=clamp((fine-.5)*.58+(twigs-.5)*.33,-.18,.18);
 float leafLight=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
 diffuseColor.rgb=mix(diffuseColor.rgb,leafLight*vec3(1.21,1.,.62),.61);
 diffuseColor.rgb=diffuseColor.rgb*(1.+dappling)+vec3(.03,.038,.018)*max(0.,dappling);
 `,
        );
    };
    for (const [index, tiles] of lots.entries()) {
      const kind = index,
        clusters = 8;
      const verts = [],
        normals = [],
        colors = [];
      function part(shape, scale, center, shade, bark = false) {
        const geo = shape.index ? shape.toNonIndexed() : shape;
        const p = geo.attributes.position,
          n = geo.attributes.normal;
        const v = new T.Vector3(),
          axis = new T.Vector3();
        for (let j = 0; j < p.count; j++) {
          v.fromBufferAttribute(p, j);
          axis.fromBufferAttribute(n, j);
          const r = bark
            ? 1
            : 1 +
              0.108 *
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
        }
        if (geo !== shape) geo.dispose();
        shape.dispose();
      }
      const vec = (...a) => new T.Vector3(...a);
      part(
        new T.CylinderGeometry(0.023, 0.051, 0.73, 7),
        vec(1, 1, 1),
        vec(0, 0.274, 0),
        new T.Color(0x594131),
        true,
      );
      for (let j = 0; j < clusters; j++) {
        const a = j * 2.39996 + kind,
          level = j / (clusters - 1);
        const w = [0.23, 0.178, 0.21][kind] * (1 - 0.23 * level);
        const radius = j === clusters - 1 ? 0 : w * (1.06 - 0.54 * level);
        const shade = new T.Color(
          [0x6d7b4b, 0x566f4e, 0x848251][kind],
        ).multiplyScalar(0.92 + rnd() * 0.16);
        part(
          new T.IcosahedronGeometry(1, j % 2 === 0 ? 1 : 0),
          vec(w, 0.19 + rnd() * 0.065, w * (0.76 + 0.4 * rnd())),
          vec(
            Math.cos(a) * radius,
            0.42 + level * 0.4 + rnd() * 0.055,
            Math.sin(a) * radius,
          ),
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
      for (const { center, lot } of tiles.values()) {
        const mesh = new T.InstancedMesh(g, foliageMaterial, lot.length);
        mesh.userData.center = center;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        lot.forEach(([x, y, z, h], i) => {
          dummy.position.set(x, y, z);
          dummy.rotation.set(0, rnd() * 6.283, 0);
          const k = h * (0.78 + 0.41 * rnd());
          dummy.scale.set(0.91 * k, treeHeightScale * k, k * 1.29);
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
        woodlot.add(mesh);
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
  map.needsUpdate = true;
  const stats = {
    lakeHomes: [0, 1].map(
      (id) => placements.filter((h) => h.village === id).length,
    ),
    stripCount,
    field,
    fieldTrees: beforeRoads - groveStart,
    shrubs: brush.count,
    lit: lit.length,
    roadTrees: roadsideCount,
    treeHeight: treeHeightScale * 1.8 * averageHeight,
    averageHeight,
    yardTrees: Math.ceil(yardCount / 2),
    yardBefore: yardCount,
    trees: plants.length,
    rejected,
    plants: plants.length + brush.count,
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
    showWoodlot,
    field,
    group,
    windows,
    map,
    trailMap,
    regionalMap,
    obstacles,
    stats,
    treeMaterial: mat,
  };
}
