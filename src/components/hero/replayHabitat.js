import { provisionBank } from "./replaySupply.js";
import { fieldGrain } from "./replayFarmDetail.js";
import {
  implementsMesh,
  lowCamera,
  raisedBanks,
  drainage,
} from "./replayFarmDetail.js";
import * as T from "three";
import { projectedSpan } from "./replayWorld.js";

// Interpretive field furniture, not surveyed graves or water bodies.
// Local geometry uses the displayed metre scale. Z points towards the forecourt.
export function fieldTier(wasNear, span) {
  return span > (wasNear ? 7 : 10);
}

function prototype(kind, close) {
  const vertices = [],
    colors = [];
  let state = 1729 + kind.length;
  const rand = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  function triangle(a, b, c, tint) {
    vertices.push(...a, ...b, ...c);
    const worn=kind==="yard"||kind==="tools";
    for (const v of [a, b, c]){
      const [x,y,z]=v;
      const stain=.5+.5*Math.sin(x*53+z*31+Math.sin(y*7)*.72);
      const pigment=worn?tint.clone().lerp(new T.Color(0x998c76),.28*Math.max(0,1-y*9)+.17*stain)
        .multiplyScalar(.97-.24*stain**5+.09*Math.sin(137*y+11*x)):tint;
      colors.push(
        ...pigment
          .clone()
          .multiplyScalar(0.7 + 0.3 * Math.min(1, Math.max(0, v[1] * 2)))
          .toArray(),
      );
  }
  }
  function solid(geometry, color, x, y, z, w, h, d, yaw = 0) {
    geometry.scale(w, h, d).rotateY(yaw).translate(x, y, z);
    const p = geometry.attributes.position,
      idx = geometry.index;
    const point = (i) =>
      new T.Vector3().fromBufferAttribute(p, idx ? idx.getX(i) : i).toArray();
    for (let i = 0; i < (idx?.count ?? p.count); i += 3)
      triangle(
        point(i),
        point(i + 1),
        point(i + 2),
        new T.Color(color).multiplyScalar(0.86 + 0.24 * rand()),
      );
    geometry.dispose();
  }
  const box = (...args) => solid(new T.BoxGeometry(), ...args);
  const mound = (...args) =>
    solid(new T.IcosahedronGeometry(1, close ? 1 : 0), ...args);
  if (kind === "yard" || kind === "tools") implementsMesh(kind, solid, box);
  else if (kind === "tomb") {
    mound(0x837557, 0, 0.01, -0.32, 0.84, 0.48, 0.83);
    mound(0x827e46, 0, 0.15, -0.34, 0.77, 0.37, 0.75);
    mound(0xa58767, 0, -0.04, 0.65, 1.04, 0.09, 0.88);
    box(0x847b69, 0, 0.24, 0.17, 1.1, 0.47, 0.17);
    box(0xc0b39b, 0, 0.34, 0.26, 0.46, 0.67, 0.12);
    if (close) {
      box(0x776c5c, 0, 0.35, 0.328, 0.31, 0.48, 0.017);
      box(0xb5a993, 0, 0.69, 0.25, 0.54, 0.065, 0.2);
      box(0x958673, 0, 0.12, 0.54, 0.55, 0.24, 0.21);
      box(0xbeb19c, 0, 0.26, 0.54, 0.66, 0.06, 0.27);
    }
    for (const side of [-1, 1]) {
      const n = close ? 12 : 4;
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n,
          angle = t * 1.52,
          h = 0.43 - 0.25 * t;
        box(
          i % 2 ? 0x9c907c : 0xa49986,
          side * (0.39 + 0.64 * Math.sin(angle)),
          h * 0.5,
          0.17 + 0.99 * (1 - Math.cos(angle)),
          1.6 / n,
          h,
          0.14,
          -side * angle,
        );
      }
      box(0xb0a38c, side * 1.03, 0.16, 1.15, 0.19, 0.32, 0.19);
    }
  } else if (kind === "rock") {
    for (let i = 0; i < (close ? 5 : 2); i++) {
      const r = i ? 0.32 + rand() * 0.35 : 1;
      const geo = new T.IcosahedronGeometry(1, close ? 2 : 0),
        p = geo.attributes.position;
      for (let j = 0; j < p.count; j++) {
        const x = p.getX(j),
          y = p.getY(j),
          z = p.getZ(j);
        p.setXYZ(
          j,
          x + 0.09 * Math.sin(z * 5 + y),
          Math.min(0.8, y) + 0.08 * Math.cos(x * 6 - z),
          z + 0.12 * x,
        );
      }
      solid(
        geo,
        i % 2 ? 0x796e5f : 0x897e6b,
        i ? Math.sin(i) * 0.94 : 0,
        0.14 * r,
        i ? Math.cos(i) * 0.73 : 0,
        r,
        0.91 * r,
        0.83 * r,
        i,
      );
    }
  } else if (kind.startsWith("brush")) {
    const green = kind === "brush";
    // Branching shoots all originate below the litter, without a solid crown.
    for(let i=0;i<(close?36:13);i++){
      const a=i*2.4+rand()*.55, r=.09+.54*Math.sqrt(rand());
      const h=(.36+rand()*.47)*(1-.64*r);
      const stem=t=>[r*Math.cos(a)*(.32+.68*t),h*t-.04,r*Math.sin(a)*(.32+.68*t)];
      const base=stem(0),top=stem(1);
      triangle(base,[base[0]+.022,base[1],base[2]+.012],top,new T.Color(0x574a37));
      for(let j=0;j<(close?13:6);j++){
        const u=a+2.4*j, y=.24+.74*rand(), p=stem(y);
        const l=(close?.09:.16)+rand()*.12, w=l*(.18+.11*rand());
        const dx=l*Math.cos(u),dz=l*Math.sin(u);
        const q=[p[0]+dx*.52,p[1]+l*.39,p[2]+dz*.52];
        const tip=[p[0]+dx,p[1]+l*(.24+rand()*.49),p[2]+dz];
        const c=new T.Color(green?0x717749:0x8e784b).multiplyScalar(.39+.45*y+.36*rand());
        for(const side of [-1,1]){
          const edge=[q[0]+w*Math.sin(u)*side,q[1]-.017,q[2]-w*Math.cos(u)*side];
          triangle(p,q,edge,c); triangle(q,tip,edge,c);
        }
      }
    }
  } else {
    const reed = kind === "reed",
      dry = kind === "straw";
    for (let i = 0; i < (reed ? 19 : 28); i++) {
      const a = i * 2.4,
        r = 0.16 * rand(),
        x = r * Math.cos(a),
        z = r * Math.sin(a),
        h = (0.44 + rand() * 0.56) * (reed ? 0.645 : dry ? 0.42 : 0.3);
      const w = reed ? 0.006 : dry ? 0.009 : 0.014,
        dx = w * Math.cos(a),
        dz = w * Math.sin(a);
      const tip = [
        x + 0.07 + h * 0.43 * Math.sin(a),
        h,
        z - h * 0.43 * Math.cos(a),
      ];
      const c = new T.Color(
        reed ? 0x969346 : dry ? 0xc09a54 : 0x858931,
      ).multiplyScalar(0.66 + rand() * 0.55);
      const left = [x - dx, 0, z - dz],
        right = [x + dx, 0, z + dz],
        mx = x + (tip[0] - x) * 0.31,
        mz = z + (tip[2] - z) * 0.31,
        l = [mx - dx * 0.68, h * 0.62, mz - dz * 0.68],
        midRight = [mx + dx * 0.68, h * 0.62, mz + dz * 0.68];
      triangle(left, right, l, c);
      triangle(l, right, midRight, c);
      triangle(l, midRight, tip, c);
      if (reed && i % 3 === 0)
        triangle(
          tip,
          [tip[0] + 0.035, h + 0.07, tip[2] + 0.02],
          [tip[0] + 0.05, h + 0.15, tip[2]],
          new T.Color(0xe2bf7f),
        );
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return g;
}

// Shortest displayed distance to an edge, including the closing segment.
export function shoreDistance(x,z,land,sz) {
  let best = Infinity;
  for(let i=0;i<land.length;i++){
    const [u,v]=land[i], [a,b]=land[(i+1)%land.length];
    const dx=a-u,dz=(b-v)*sz;
    const t=Math.max(0,Math.min(1,((x-u)*dx+(z-v)*sz*dz)/(dx*dx+dz*dz||1)));
    best=Math.min(best,(x-u-t*dx)**2+((z-v)*sz-t*dz)**2);
  }
  return Math.sqrt(best);
}

export function fieldHabitat({
  relics,
  group,
  scale,
  ground,
  openGround,
  nearTrack,
  route,
  onTrail,
  plants,
  lanes,
  margin,
  wild = () => 0,
  inland = () => true,
  shoreBuffer = () => true,
  land = [],
  homes = [],
  paths = [],
  axis = () => null,
}) {
  const tiles = new Map(),
    cache = new Map(),
    sites = [],
    roots = [];
  const stats = { pond: 0, rock: 0, tomb: 0, brush: 0, grass: 0 };
  let seed = 19491027;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  stats.yard = stats.tools = 0;
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = fieldGrain;
  const surface = (x, z) => ground.surface(x, z);
  function add(kind, x, z, k, yaw, layout) {
    const y = surface(x, z);
    if (!Number.isFinite(y)) return;
    const u = Math.floor(x / 24),
      v = Math.floor((z * scale.z) / 24),
      key = u * 1000 + v;
    if (!tiles.has(key))
      tiles.set(key, {
        x: u * 24 + 12,
        z: v * 24 + 12,
        items: new Map(),
        near: false,
        meshes: [],
      });
    const tile = tiles.get(key);
    if (!tile.items.has(kind)) tile.items.set(kind, []);
    tile.items.get(kind).push([x, y, z, k, yaw,layout]);
    if (kind.startsWith("brush")) stats.brush++;
    else if (kind in stats) stats[kind]++;
    else stats.grass++;
  }
  const channels = drainage({
    scale,
    land,
    surface,
    group,
    onTrail,
    homes,
    nearTrack,
    add,
  });
  stats.mouths = channels.mouths;
  function clear(x, z, r) {
    if (channels.mask(x, z)) return false;
    return !sites.some(
      (s) => Math.hypot(s.x - x, (s.z - z) * scale.z) < s.r + r,
    );
  }
  const safe = (x, z) =>
    !channels.mask(x, z) &&
    openGround(x, z) &&
    !route(x, z) &&
    !nearTrack(x, z, 2.6);
  function pond(x, z, y, r) {
    // Nearly level sites only. The wet rim meets the sampled bank at each spoke.
    const n = 36,
      pos = [x, y + 0.026, z],
      idx = [],
      tone = [0.039, 0.069, 0.053];
    const rings = [0.56, 0.86, 1, 1.13];
    for (const [j, k] of rings.entries())
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n,
          rad =
            r *
            k *
            (0.94 + 0.085 * Math.sin(3 * a + x) + 0.055 * Math.cos(5 * a));
        const px = x + rad * Math.cos(a),
          pz = z + (0.74 * rad * Math.sin(a)) / scale.z;
        pos.push(
          px,
          j < 2 ? y + 0.026 : surface(px, pz) + (j === 2 ? 0.082 : 0.009),
          pz,
        );
        tone.push(
          ...[
            [0.061, 0.091, 0.069],
            [0.111, 0.156, 0.104],
            [0.25, 0.178, 0.105],
            [0.135, 0.133, 0.052],
          ][j],
        );
        const q = 1 + j * n + i,
          next = 1 + j * n + ((i + 1) % n);
        if (!j) idx.push(0, next, q);
        else idx.push(q - n, next - n, q, q, next - n, next);
        if (j === 3 && Math.sin(3*a+x) + .6*Math.cos(5*a) > -.35) add("reed", px, pz, 0.8 + random(), a);
      }
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(tone, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.receiveShadow = true;
    group.add(m);
    stats.pond++;
  }
  const villageHomes = homes.filter(h => h.village != null && h.x>80 && h.x<490 && h.z<360 && shoreBuffer(h.x,h.z) && inland(h.x,h.z));
  stats.pondSiting = [];
  const served = new Set();
  const rockPatches=[];
  // Test the whole footprint against yards, paths, military corridors and slope.
  for (const [kind, limit, radius] of [
    ["pond", homes.length && !villageHomes.length ? 0 : 4, 1.56],
    ["tomb", 10, 1.48],
    ["rock", 78, 1.05],
  ]) {
    for (
      let i = 0;
      i < (kind === "rock" ? 3800 : 28000) && stats[kind] < limit;
      i++
    ) {
      const lane = lanes[Math.floor(random() * lanes.length)];
      let x = i % 3 ? 100 + random() * 350 : lane.x + random() * 36 - 18;
      let z = i % 3 ? 45 + random() * 200 : lane.z + random() * 46 - 23;
      const home = kind === "pond" && villageHomes.length
        ? villageHomes[Math.floor(random() * villageHomes.length)] : null;
      if (home) {
        if (served.has(home.village) && i < 14000) continue;
        const angle = random() * Math.PI * 2;
        const distance = (home.r || 3) + 3 + random() * 16;
        x = home.x + distance * Math.cos(angle);
        z = home.z + distance * Math.sin(angle) / scale.z;
        if (!clear(x,z,24) || !shoreBuffer(x,z) || !inland(x,z)) continue;
        if (!villageHomes.some(other => other!==home && other.village===home.village &&
          Math.hypot(x-other.x,(z-other.z)*scale.z)<21)) continue;
      }
      let parent=null;
      if(kind==="rock" && rockPatches.length && random()<.89){
        parent=rockPatches[Math.floor(random()*rockPatches.length)];
        const a=random()*6.283, d=1.6+random()*4.9;
        x=parent.x+d*Math.cos(a);
        z=parent.z+d*Math.sin(a)/scale.z;
      }
      if(kind==="tomb" && (sites.some(p=>p.kind==="tomb"&&Math.hypot(x-p.x,(z-p.z)*scale.z)<56) ||
        homes.some(h=>Math.hypot(h.x-x,(h.z-z)*scale.z)<12)))continue;
      const coastGap=kind==="pond"?Infinity:shoreDistance(x,z,land,scale.z);
      if(kind==="rock" && (coastGap<10 || !inland(x,z)))continue;
      if(kind==="tomb" && coastGap<26)continue;
      const k = kind==="rock" ? (parent?.23+.52*random():.68+.57*random())*
        Math.min(1,coastGap/50) : .74+.52*random(),
        r = radius * k,
        y = surface(x, z);
      if (
        !Number.isFinite(y) ||
        !safe(x, z) ||
        !clear(x, z, r + (parent ? .28 : 3)) ||
        nearTrack(x, z, r + 3)
      )
        continue;
      if (
        plants.some(
          ([a, , b]) => Math.hypot(a - x, (b - z) * scale.z) < r + 0.4,
        )
      )
        continue;
      let valid = true,
        high = y;
      for (let j = 0; j < 24; j++) {
        const a = (j * Math.PI) / 6,
          d = r * (j < 12 ? 0.61 : 1.18);
        const u = x + d * Math.cos(a),
          v = z + (d * Math.sin(a)) / scale.z,
          h = surface(u, v);
        if (
          !safe(u, v) ||
          !Number.isFinite(h) ||
          Math.abs(h - y) >
            (kind === "pond" ? 0.2 : kind === "tomb" ? 0.125 : 0.55)
        ) {
          valid = false;
          break;
        }
        high = Math.max(high, h);
      }
      if (!valid) continue;
      if (kind==="pond") {
        const gap = shoreDistance(x,z,land,scale.z)-r*1.25;
        if (gap<36 || !inland(x,z) || !shoreBuffer(x,z)) continue;
        stats.pondSiting.push({village:home?.village, gap:Math.floor(gap)});
      }
      const yaw = random() * 6.283;
      if(kind==="rock"&&!parent)rockPatches.push({x,z});
      sites.push({ x, z, r, kind, y, yaw });
      if (kind === "pond") {
        if (home) served.add(home.village);
        pond(x, z, high, r);
      }
      else {
        add(kind, x, z, k, yaw);
        roots.push([x, z, r]);
      }
    }
  }
  stats.rockPatches=rockPatches.length;
  // Use disconnected sections of field banks, plus low understory around tree groups.
  const patch = (x, z, angle, length, woody) => {
    for (let i = 0; i < length; i++) {
      const d = (i - length * 0.5) * 0.48,
        bend = Math.sin(d * 0.95) * 0.39 + random() * 0.65;
      const u = x + d * Math.cos(angle) - bend * Math.sin(angle),
        v = z + (d * Math.sin(angle) + bend * Math.cos(angle)) / scale.z;
      if (!openGround(u, v) || !clear(u, v, 0.42) || nearTrack(u, v, 1.39))
        continue;
      if (woody && random() < 0.62 && !route(u, v) && !nearTrack(u, v, 2.55)) {
        const k = 0.45 + random() * 0.9;
        add(random() < 0.72 ? "brush" : "brushDry", u, v, k, random() * 6.28);
        roots.push([u, v, k * 0.79]);
      }
      for (let j = 0; j < 4; j++) {
        const a = u + random() - 0.5,
          b = v + (random() - 0.5) / scale.z;
        if (!openGround(a, b) || !clear(a, b, 0.04)) continue;
        add(
          j === 0 ? "reed" : j === 1 ? "straw" : "grass",
          a,
          b,
          0.55 + random() * 0.84,
          random() * 6.28,
        );
      }
    }
  };
  for (const [x, , z] of plants)
    if (x > 80 && x < 480 && z > 20 && z < 300 && random() < 0.46)
      patch(x, z, random() * 6.28, 6, true);
  for (let i = 0; i < 2300; i++) {
    const x = 90 + random() * 377,
      z = 30 + random() * 246;
    const m = margin(x, z);
    const dx = Number(onTrail(x + 1, z)) - Number(onTrail(x - 1, z)),
      dz = Number(onTrail(x, z + 1.5)) - Number(onTrail(x, z - 1.5));
    if (!dx && !dz && !(m > 0.4 && m < 1.25)) continue;
    patch(
      x,
      z,
      Math.atan2(dx, -dz),
      6 + Math.floor(random() * 10),
      random() < 0.55,
    );
  }
  for (let i = 0; i < lanes.length; i += 3) {
    const lane = lanes[i],
      a = random() * 6.28,
      d = 1.8 + random() * 18;
    patch(
      lane.x + d * Math.cos(a),
      lane.z + (d * Math.sin(a)) / scale.z,
      a,
      7,
      random() < 0.38,
    );
  }

  // A separate sequence keeps existing features stable as meadow density changes.
  let patchSeed = 3021;
  const scatter = () =>
    (patchSeed = (Math.imul(patchSeed, 1664525) + 1013904223) >>> 0) /
    4294967296;
  const previousSeed = seed;
  stats.meadows = 0;
  for (let i = 0; i < 2900; i++) {
    const x = 94 + scatter() * 366,
      z = 28 + scatter() * 255;
    const use = wild(x, z);
    if (
      use < 0.45 ||
      !openGround(x, z) ||
      !clear(x, z, 1.1) ||
      nearTrack(x, z, 1.7)
    )
      continue;
    stats.meadows++;
    const angle = scatter() * 6.28;
    patch(
      x,
      z,
      angle,
      5 + Math.floor(scatter() * 7),
      use > 0.75 || scatter() < 0.24,
    );
  }
  seed = previousSeed;
  const rows = [];
  stats.furnishings={};
  const yards=[
    [['jar',.38],['bench',-.35]],
    [['mill',-.17,.12],['basket',.52,.17]],
    [['table',-.2,.18],['chair',.5,.23,-1.33]],
    [['stove',-.24,.1],['urn',.41]],
    [['well',-.12,.17],['bucket',.61,.23]],
    [['bench',0,.1],['winnow',.21,.1,0,.31],['basket',-.21,.1,0,.31]],
    [['grind',-.21,.18],['bucket',.33]],
    [['bench',-.29],['lamp',.32],['urn',.67]],
  ];
  const fieldSets=[
    [['plow',0]], [['basket',-.37],['hoe',.24,0,1.36]],
    [['cart',0]], [['rake',0,0,1.57],['winnow',.21,.57]],
    [['barrow',0,0,1.57]], [['grind',0]]
  ];
  let yardIndex=0,fieldIndex=0;
  const crowded = (x, z, r) =>
    plants.some(
      ([u, , v]) =>
        Math.abs(u - x) < r && Math.hypot(u - x, (v - z) * scale.z) < r,
    );
  const overgrown = (x, z) =>
    roots.some(
      ([u, v, r]) =>
        Math.abs(u - x) < 1.5 && Math.hypot(u - x, (v - z) * scale.z) < r + 0.6,
    );

  for (const h of homes) {
    if (h.type>=4 && Math.cos(h.x*1.8+h.z)<.45)continue;
    if (h.x < 85 || h.x > 490 || h.z > 320) continue;
    const a = h.yaw - Math.PI / 2,
      u = h.size * (random() > 0.5 ? 0.31 : -0.31),
      v = h.size * (h.type < 2 ? 0.42 : 0.3) + 0.28;
    const x = h.x + u * Math.cos(a) + v * Math.sin(a),
      z = h.z + (v * Math.cos(a) - u * Math.sin(a)) / scale.z;
    if (
      !clear(x, z, 0.68) ||
      crowded(x, z, 0.76) ||
      overgrown(x, z) ||
      onTrail(x, z) ||
      nearTrack(x, z, 2.3) ||
      route(x, z) ||
      !Number.isFinite(surface(x, z))
    )
      continue;
    if (
      homes.some(
        (o) => o !== h && Math.hypot(x - o.x, (z - o.z) * scale.z) < o.r + 0.4,
      )
    )
      continue;
    const layout=h.type<4?yards[yardIndex++%yards.length]:yards[5];
    add("yard", x, z, Math.min(.76,h.size*.162) * (.96+random()*.08), a,layout);
    sites.push({ kind: "yard", x, z, y: surface(x, z), yaw: a, r: 0.62 });
  }
  function tools(x, z, a) {
    if (
      !safe(x, z) ||
      wild(x, z) > 0.12 ||
      !clear(x, z, 1) ||
      !inland(x, z) ||
      crowded(x, z, 1.15) ||
      overgrown(x, z) ||
      nearTrack(x, z, 3) ||
      !Number.isFinite(surface(x, z))
    )
      return;
    if(relics&&(homes.some(h=>Math.hypot(x-h.x,(z-h.z)*scale.z)<h.size*.69+1.16)||
      sites.some(h=>Math.hypot(x-h.x,(z-h.z)*scale.z)<2.1)||!shoreBuffer(x,z)))return;
    add("tools", x, z, 1, a,fieldSets[fieldIndex++%fieldSets.length]);
    sites.push({ kind: "tools", x, z, y: surface(x, z), yaw: a, r: 0.6 });
  }
  for (let i = 0; i < 1850; i++) {
    const lane = lanes[Math.floor(random() * lanes.length)];
    const x = i % 2 ? lane.x + random() * 50 - 25 : 105 + random() * 340,
      z = i % 2 ? lane.z + random() * 66 - 33 : 32 + random() * 232;
    if (
      !openGround(x, z) ||
      wild(x, z) > 0.12 ||
      !inland(x, z) ||
      crowded(x, z, 2.6) ||
      nearTrack(x, z, 2.1) ||
      !clear(x, z, 1.6) ||
      route(x, z)
    )
      continue;
    if (rows.some(([u, v]) => Math.hypot(u - x, (v - z) * scale.z) < 4.3))
      continue;
    const angle = axis(x, z);
    if (angle === null) continue;
    // Circumscribe all seven rows, including the two outer shoulders.
    if(homes.some(h=>Math.hypot(x-h.x,(z-h.z)*scale.z)<Math.max(h.r||0,h.size*.67)+3.1))continue;
    rows.push([x, z, angle]);
    if (random() < 0.46)
      tools(
        x + 2.4 * Math.cos(angle),
        z + (2.4 * Math.sin(angle)) / scale.z,
        angle,
      );
  }
  // Follow the cultivated plot mask only, never scatter equipment on hilltops.
  if(relics)for(let z=26;z<190&&fieldIndex<24;z+=3.61){
    for(let x=95;x<247&&fieldIndex<24;x+=3.19){
      const angle=axis(x,z);
      if(angle===null||!openGround(x,z)||onTrail(x,z))continue;
      const m=margin(x,z);
      if(m!=null&&m>1.48&&m<2.8)tools(x,z,angle);
    }
  }
  for(const h of homes){
    const a=h.yaw-Math.PI/2;
    for(const side of [-1,1]){
      const phase=Math.sin(h.x*27+h.z*13+side);
      for(let j=0;j<9;j++){
        const u=side*(.47*h.size+.08+.27*Math.sin(j*2.4+phase));
        const v=(h.type<2?.34:.22)*h.size+.32*Math.cos(j*2.4)-.05*j;
        const x=h.x+u*Math.cos(a)+v*Math.sin(a),z=h.z+(v*Math.cos(a)-u*Math.sin(a))/scale.z;
        if(onTrail(x,z)||nearTrack(x,z,.55)||!inland(x,z))continue;
        add(j===0&&phase>.1?'brush':'grass',x,z,j===0?.65:1.18+.36*Math.sin(phase+j),a+j);
      }
    }
  }
  const banks = raisedBanks({
    paths,
    scale,
    surface,
    clear,
    openGround,
    nearTrack,
    route,
    wild,
    inland,
    place: relics?()=>{}:tools,
    rows,
  });
  stats.ridges = rows.length;
  for (const g of banks) {
    const m = new T.Mesh(g, material);
    m.receiveShadow = m.castShadow = true;
    m.visible = false;
    group.add(m);
    const c = g.boundingSphere.center;
    const key = Math.floor(c.x / 24) * 1000 + Math.floor((c.z * scale.z) / 24);
    if (!tiles.has(key))
      tiles.set(key, {
        x: c.x,
        z: c.z * scale.z,
        items: new Map(),
        near: false,
        meshes: [],
      });
    tiles.get(key).meshes.push({ mesh: m, fineOnly: true });
  }
  const dummy = new T.Object3D();
  for (const tile of tiles.values())
    for (const [kind, items] of tile.items) {
      const fineOnly = ["grass", "reed", "straw", "yard", "tools"].includes(
        kind,
      );
      function shape(close) {
        const id = kind + close;
        if (!cache.has(id)) cache.set(id, prototype(kind, close));
        return cache.get(id);
      }
      if(relics && (kind==='yard'||kind==='tools')){
        const sets=new Map();
        for(const [x,y,z,k,a,layout] of items){
          for(const [id,dx,dz=0,turn=0,lift=0] of layout){
            const px=x+k*(dx*Math.cos(a)+dz*Math.sin(a));
            const pz=z+k*(dz*Math.cos(a)-dx*Math.sin(a))/scale.z;
            const floor=lift?surface(x+k*dz*Math.sin(a),z+k*dz*Math.cos(a)/scale.z)+lift*k/scale.y:surface(px,pz);
            if(!Number.isFinite(floor)||Math.abs(floor-y-lift*k/scale.y)*scale.y>.16)continue;
            dummy.position.set(px,floor-.013,pz);
            dummy.rotation.y=a+turn;
            dummy.scale.setScalar(k);
            dummy.updateMatrix();
            dummy.matrix.premultiply(new T.Matrix4().makeScale(1,1/scale.y,1/scale.z)).setPosition(dummy.position);
            if(!sets.has(id))sets.set(id,[]);
            sets.get(id).push(dummy.matrix.clone());
            sites.push({kind:id,x:px,z:pz,y:floor,yaw:a+turn});
            stats.furnishings[id]=(stats.furnishings[id]||0)+1;
          }
        }
        for(const [id,matrices] of sets){
          const part=relics[id];
          const batch=new T.InstancedMesh(part.geometry,part.material,matrices.length);
          batch.visible=false;
          batch.castShadow=batch.receiveShadow=true;
          matrices.forEach((matrix,i)=>batch.setMatrixAt(i,matrix));
          group.add(batch);tile.meshes.push({mesh:batch,fineOnly:true});
        }
        continue;
      }
      const mesh = new T.InstancedMesh(shape(fineOnly), material, items.length);
      mesh.castShadow = !fineOnly || kind === "tools" || kind === "yard";
      mesh.receiveShadow = true;
      mesh.visible = !fineOnly;
      items.forEach(([x, y, z, k, a], i) => {
        dummy.position.set(x, y - 0.025, z);
        dummy.scale.setScalar(k);
        dummy.rotation.y = a;
        dummy.updateMatrix();
        dummy.matrix
          .premultiply(new T.Matrix4().makeScale(1, 1 / scale.y, 1 / scale.z))
          .setPosition(dummy.position);
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 1;
      group.add(mesh);
      tile.meshes.push({ mesh, fineOnly, shape });
    }
  let low = false;
  function update(camera, height) {
    const lens = lowCamera(camera, scale, surface, low);
    low = lens.low;
    stats.height = lens.height;
    stats.low = low;
    let active = 0;
    for (const tile of tiles.values()) {
      const d = Math.max(
        1,
        Math.hypot(
          camera.position.x - tile.x,
          camera.position.y,
          camera.position.z - tile.z,
        ) - 17,
      );
      const near =
        (low && d <= 36) ||
        fieldTier(tile.near, projectedSpan(camera, height, 1, d));
      if (near) active++;
      if (near === tile.near) continue;
      tile.near = near;
      for (const { mesh, fineOnly, shape } of tile.meshes) {
        if (fineOnly) mesh.visible = near;
        else mesh.geometry = shape(near);
      }
    }
    return active;
  }
  return { update, stats, roots, sites, clear };
}

// Staging extras stay ashore. Keep the animated boarding lane open down
// the centre of each column. Distances across the bank use displayed units.
export function departureBank(scene, edge, surface, relics) {
  const group = new T.Group();
  scene.add(group);
  const { y: sy, z: sz } = scene.scale;
  group.scale.set(1, 1 / sy, 1 / sz);
  const lots = { rock: [], brush: [], brushDry: [] };
  const ranks = [];
  let seed = 19491024;
  const rand = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  // Distances inland follow the local waterline. Vary the bend, starting
  // distance and intervals by boat, with soldiers facing the path tangent.
  const trails = [];
  function point(trail, d, lateral) {
    const bend = Math.sin(d * trail.rate + trail.phase) - Math.sin(trail.phase);
    const x = trail.base + d * .31 / sz + trail.swing * bend +
      1.42*Math.sin(.31*d) + lateral*(.76+.22*Math.sin(.39*d+trail.phase));
    return [x, edge(x)-d/sz];
  }
  const passage = [];
  for (let i=0;i<5;i++) {
    const trail = {base:248+i*11, rate:.28+.12*rand(), phase:rand()*6.28, swing:1.6+rand()*.93};
    trails.push(trail);
    const head = 3.35 + rand()*2.7;
    for (let file=0;file<4;file++) {
      let depth = head + rand()*1.6;
      for (let j=0;j<12;j++) {
        const offset = (file-1.5)*1.36 + (rand()-.5)*.82;
        const phase=rand()*6.28;
        if(j<6)ranks.push([trail,offset,depth,phase]);
        for(let n=0;n<=10;n++) passage.push(point(trail,Math.max(1.8,depth-n*.55),offset));
        depth += 1.12 + rand()*.86 + (rand()<.13 ? .6 : 0);
      }
    }
  }
  const occupied = [];
  function scatter(x, z, kind, size, yaw) {
    const depth = (edge(x)-z)*sz;
    const rock = kind === "rock";
    const radius = size*(rock ? 1.4 : .71);
    if(relics && ((x>238-radius&&x<243.2+radius&&depth>4.9-radius&&depth<8+radius)||
      (x>299.8-radius&&x<304.7+radius&&depth>5.8-radius&&depth<9+radius)))return;
    const y = surface(x,z);
    if (!Number.isFinite(depth+y) || depth < radius + .35) return;
    // The lower tidal flat stays bare. Shrub cover needs a raised bank.
    if (!rock && (depth < 10 + 2.3*Math.cos(x*.29) || y < surface(x,edge(x)-1/sz)+.32)) return;
    if (passage.some(([u,v]) => (x-u)**2+((z-v)*sz)**2 < (radius+.45)**2)) return;
    if (trails.some(({base})=>Math.abs(x-depth*.36/sz-base)<radius+.48)) return;
    if (occupied.some(([u,v,r]) => Math.hypot(x-u,(z-v)*sz) < .61*(radius+r))) return;
    occupied.push([x,z,radius]);
    lots[kind].push([x,y*sy,z*sz,size,yaw]);
  }
  // Interpretive outcrops on two flanks. Chips get smaller away from the
  // parent rock; no repeating intervals, vegetation or rocks in the wet sand.
  for (const [x,d,axis,reach] of [[243,6,.52,5],[265,4.1,-.65,3.3],[298,7,.3,6.4]]) {
    const z = edge(x)-d/sz;
    for(let j=0;j<46;j++) {
      const r = Math.sqrt(j/46), a = j*2.4+rand()*.6;
      const u = reach*r*Math.cos(a), v = reach*.45*r*Math.sin(a);
      scatter(x+u*Math.cos(axis)-v*Math.sin(axis), z+(u*Math.sin(axis)+v*Math.cos(axis))/sz,
        "rock",(.16+1.5*(1-r)**2)*(.65+rand()*.64),axis+rand()*.55);
    }
  }
  // Irregular backshore islands with low edge growth and open sand between.
  for (const [x,d,reach] of [[231,23,12],[246,30,14],[268,29,15],[300,26,12],[322,23,14],[246,14,8],[261,21,9],[274,13,5],[291,17,9],[310,15,8]]) {
    for (let j=0;j<176;j++) {
      const a=rand()*Math.PI*2, r=Math.sqrt(rand());
      const u = x+Math.cos(a)*r*reach;
      const v = edge(x)-(d+Math.sin(a)*r*reach*.63+1.35*Math.sin(u*.71))/sz;
      if (r > .73 && Math.cos(3*a+x)<.23) continue;
      scatter(u,v,rand()<.81?"brush":"brushDry",(.36+1.23*(1-r*r))*(.68+.5*rand()),a);
    }
  }
  const material = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  material.onBeforeCompile = fieldGrain;
  const model = new T.Object3D();
  for (const [kind, points] of Object.entries(lots)) {
    const mesh = new T.InstancedMesh(prototype(kind,true),material,points.length);
    points.forEach(([x,y,z,k,a],i)=>{
      model.position.set(x,y,z);
      model.rotation.y=a;
      model.scale.set(k,k*(.48+rand()*.72),k*(.63+rand()*.52));
      model.updateMatrix();
      mesh.setMatrixAt(i,model.matrix);
    });
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  const staging=[];
  if(relics){
    const places=[
      ['fishnet',240,6],['fishpot',241,6.4],['coil',241.9,6],['anchor',242.6,6.7],
      ['sail',239,7.1],['crates',301,7],['canteen',301.42,6.86],['roll',301.8,7.3],
      ['satchel',300.5,6.52],['stretcher',303.4,8],['lamp',300.5,7.35]
    ];
    for(const [id,x,d] of places){
      const z=edge(x)-d/sz,y=surface(x,z);
      if(!Number.isFinite(y)||passage.some(([u,v])=>Math.hypot(x-u,(z-v)*sz)<.85))continue;
      const part=relics[id].clone();
      part.position.set(x,y*sy-.007,z*sz);
      part.rotation.y=id==='stretcher'?.03:Math.sin(d*3)*.57;
      part.castShadow=part.receiveShadow=true;
      group.add(part);staging.push({id,x,y,z});
    }
  }
  provisionBank(group,staging,relics,edge,surface,sy,sz,(x,z)=>
    !passage.some(([u,v])=>Math.hypot(x-u,(z-v)*sz)<1.94)&&
    !occupied.some(([u,v,r])=>Math.hypot(x-u,(z-v)*sz)<1.95+r)&&
    !staging.some(p=>Math.hypot(x-p.x,(z-p.z)*sz)<2.7));
  group.userData.staging=staging;
  function queue(s,draw) {
    for (const [trail,offset,depth,phase] of ranks) {
      const t = Math.min(1,Math.max(0,s/4.2));
      const d = depth - Math.min(depth-1.8,5.5)*t*(2-t);
      const [x,z] = point(trail,d,offset);
      const [u,v] = point(trail,d-.12,offset);
      const y = surface(x,z);
      if (Number.isFinite(y+z))
        draw(x,y,z,Math.atan2(u-x,(v-z)*sz)+.09*Math.sin(phase),.49*(1-t)*Math.sin(s*9+phase));
    }
  }
  return {group,queue};
}
