import * as T from "three";
import { displayMetre } from "./replayWorld.js";

// Measure from the rendered terrain directly under the lens, in display metres.
// A perspective flyover and an orthographic map zoom have different triggers.
export function lowCamera(camera, scale, surface, previous) {
  if (!camera.isPerspectiveCamera) return { low: false, height: null };
  const p = camera.position;
  const floor = surface(p.x, p.z / scale.z);
  if (!Number.isFinite(floor)) return { low: false, height: null };
  const height = Math.max(0, (p.y - floor * scale.y) / displayMetre);
  return { height, low: height <= (previous ? 24 : 18) };
}

// Hand tools at the edge of the plot, storage jars and wood in the forecourt.
export function implementsMesh(kind, solid, box) {
  const beam = (a, b, r, color) => {
    const from = new T.Vector3(...a),
      to = new T.Vector3(...b),
      delta = to.clone().sub(from);
    const rod = new T.CylinderGeometry(r * 0.86, r, delta.length(), 7);
    rod.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        delta.normalize(),
      ),
    );
    solid(rod, color, ...from.lerp(to, 0.5).toArray(), 1, 1, 1);
  };
  const vessel = (x, z, k, jar) => {
    const profile = jar
      ? [
          [0.09, 0],
          [0.145, 0.09],
          [0.174, 0.26],
          [0.148, 0.34],
          [0.092, 0.38],
          [0.102, 0.409],
          [0.078, 0.409],
          [0.07, 0.33],
          [0, 0.29],
        ]
      : [
          [0.106, 0],
          [0.185, 0.16],
          [0.19, 0.195],
          [0.165, 0.195],
          [0.092, 0.035],
          [0, 0.035],
        ];
    const shape = new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      16,
    );
    const points=shape.attributes.position;
    for(let i=0;i<points.count;i++){
      const u=points.getX(i),v=points.getZ(i),a=Math.atan2(v,u);
      const edge=points.getY(i)>(jar?.399:.18);
      const chip=edge?Math.pow(Math.max(0,Math.sin(3*a+.27)),12):0;
      points.setY(i,points.getY(i)-.014*chip);
    }
    shape.computeVertexNormals();
    solid(shape, jar ? (k>1?0x73675b:0x625f55) : 0x897e6b, x, 0, z, k, k, k);
    for (const [r, h] of jar
      ? [
          [0.1, 0.405],
          [0.161, 0.31],
        ]
      : [
          [0.19, 0.185],
          [0.156, 0.11],
          [0.126, 0.05],
        ]) {
      const hoop = new T.TorusGeometry(r, 0.009, 4, 16).rotateX(Math.PI / 2);
      if(jar && h>.39){
        const p=hoop.attributes.position;
        for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-.014*Math.pow(Math.max(0,Math.sin(3*Math.atan2(p.getZ(i),p.getX(i))+.27)),12));
      }
      solid(hoop, jar ? (h>.39?0x968977:0x514b42) : 0x59564c, x, h * k, z, k, k, k);
    }
    if (!jar)
      for (const side of [-1, 1])
        beam(
          [x + side * 0.17 * k, 0.17 * k, z],
          [x + side * 0.054 * k, 0.35 * k, z],
          0.01,
          0x686050,
        );
  };
  if (kind === "yard") {
    vessel(0.26, 0.02, 1.22, true);
    vessel(0.53, 0.19, 0.76, true);
    for (let i = 0; i < 8; i++) {
      const x = -0.52 + (i % 3) * 0.113,
        y = 0.065 + Math.floor(i / 3) * 0.104;
      beam(
        [x, y, -0.17],
        [x + 0.026, y, 0.19 + 0.06 * Math.sin(i)],
        0.057,
        i % 2 ? 0x655e52 : 0x847b6c,
      );
    }
    box(0x928979, -0.05, 0.15, 0.25, 0.4, 0.05, 0.14);
    for (const x of [-0.21, 0.11])
      box(0x686053, x, 0.07, 0.25, 0.044, 0.15, 0.1);
  } else {
    vessel(0.33, 0.12, 1.06, false);
    vessel(-0.35, 0.07, 0.9, false);
    beam([-0.55, 0.02, -0.14], [0.07, 0.81, 0], 0.022, 0x726959);
    beam([0.43, 0.02, -0.17], [-0.07, 0.8, 0.03], 0.021, 0x877d70);
    beam([0.08, 0.02, 0.32], [-0.02, 0.72, -0.05], 0.018, 0x625a4c);
    box(0x584d3d, -0.56, 0.054, -0.072, 0.15, 0.028, 0.18, -0.23);
    box(0x706860, 0.43, 0.047, -0.19, 0.27, 0.035, 0.045);
    for (let i = 0; i < 6; i++)
      box(0x584434, 0.315 + i * 0.045, 0.026, -0.23, 0.012, 0.042, 0.106);
    beam([-0.1, 0.66, -0.02], [0.1, 0.66, 0], 0.019, 0x918574);
  }
}

// Cross sections follow the ground triangle under each vertex. No edits to the
// height samples used by the battle, foot placement or tracked vehicle paths.
export function raisedBanks({
  paths,
  scale,
  surface,
  clear,
  openGround,
  nearTrack,
  route,
  wild = () => 0,
  inland = () => true,
  place,
  rows,
}) {
  const bins = new Map();
  function ridge(x, z, angle, length, width, h, tilled) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const key = Math.floor(x / 24) * 1000 + Math.floor((z * scale.z) / 24);
    if (!bins.has(key)) bins.set(key, { x, z, v: [], rgb: [], idx: [] });
    const { v, rgb, idx } = bins.get(key);
    let prev = -1;
    const n = Math.ceil(length / 0.26);
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        along = (t - 0.5) * length,
        u = x + c * along,
        w = z + (s * along) / scale.z;
      if (
        !inland(u, w) ||
        wild(u, w) > 0.12 ||
        !openGround(u, w) ||
        !clear(u, w, 0.22) ||
        nearTrack(u, w, 1.3) ||
        route(u, w)
      ) {
        prev = -1;
        continue;
      }
      const start = v.length / 3,
        fade = Math.min(1, Math.sin(t * Math.PI) * 4);
      const r = width * (0.9 + 0.09 * Math.cos(u * 8 + w * 3));
      for (const side of [-1, -0.47, 0, 0.47, 1]) {
        const a = u - side * s * r,
          b = w + (side * c * r) / scale.z;
        const y = surface(a, b);
        if (!Number.isFinite(y)) {
          v.length = rgb.length = start * 3;
          break;
        }
        const bump =
          (1 - side * side) *
          h *
          fade *
          (0.85 + 0.13 * Math.sin(a * 14 + b * 7));
        v.push(a, y + (bump - 0.013) / scale.y, b);
        const tint = tilled ? [0.21, 0.163, 0.083] : [0.123, 0.129, 0.046];
        const f =
          0.76 + 0.14 * Math.sin(a * 47 + b * 29) + 0.24 * (1 - Math.abs(side));
        rgb.push(...tint.map((q) => q * f));
      }
      if (v.length === start * 3) {
        prev = -1;
        continue;
      }
      if (prev >= 0)
        for (let j = 0; j < 4; j++)
          idx.push(
            prev + j,
            prev + j + 1,
            start + j,
            start + j,
            prev + j + 1,
            start + j + 1,
          );
      prev = start;
    }
  }
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const [x, z] = path[i - 1],
        [u, v] = path[i],
        dx = u - x,
        dz = (v - z) * scale.z,
        a = Math.atan2(dz, dx);
      for (let d = 2; d < Math.hypot(dx, dz); d += 4.6) {
        const side = Math.sin(d * 3 + x) > 0 ? 1 : -1;
        const px = x + d * Math.cos(a) - side * 1.01 * Math.sin(a),
          pz = z + (d * Math.sin(a) + side * 1.01 * Math.cos(a)) / scale.z;
        // Roadsides carry grass and tools only.
        if (Math.cos(d * 7 + z) > 0.21) place(px, pz, a);
      }
    }
  for (const [x, z, a] of rows) {
    for (let j = -3; j <= 3; j++)
      ridge(
        x - j * 0.36 * Math.sin(a),
        z + (j * 0.36 * Math.cos(a)) / scale.z,
        a,
        3.7 + 0.74 * Math.sin(x + j * 4),
        0.108,
        0.074,
        true,
      );
  }
  return [...bins.values()]
    .filter((b) => b.idx.length)
    .map(({ v, rgb, idx }) => {
      const g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      g.computeBoundingSphere();
      return g;
    });
}

// Approximate northern drainage corridors interpreted from the Sentinel mosaic.
// Neither these centre lines nor their widths are a 1949 hydrological survey.
export function drainage({
  scale,
  land,
  surface,
  group,
  onTrail,
  homes,
  nearTrack,
  add,
}) {
  const channels = [
    [
      [294, 236],
      [298, 209],
      [290, 190],
      [302, 170],
      [299, 158],
      [314, 148],
      [321, 142],
    ],
    [
      [344, 238],
      [341, 218],
      [351, 204],
      [350, 188],
      [357, 179],
      [360, 171],
    ],
    [
      [378, 250],
      [387, 234],
      [385, 215],
      [391, 207],
      [389, 196],
      [396, 189],
    ],
  ];
  const occupied = new Set(),
    mouths = [];
  const code = (x, z) => Math.round(x) * 4096 + Math.round(z * scale.z);
  const mask = (x, z) => occupied.has(code(x, z));
  const material = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
  });
  material.onBeforeCompile = fieldGrain;
  material.transparent = true;
  material.depthWrite = false;
  material.forceSinglePass = true;
  for (const points of channels) {
    const x = points.at(-1)[0];
    let shore = Infinity;
    for (let i = 1; i < land.length; i++) {
      const [u, v] = land[i - 1],
        [a, b] = land[i];
      if (u <= x !== a <= x)
        shore = Math.min(shore, v + ((x - u) * (b - v)) / (a - u));
    }
    if (!Number.isFinite(shore)) continue;
    while (points.length > 1 && points.at(-1)[1] < shore + 4) points.pop();
    points.push([x, shore]);
    const guide = new T.CatmullRomCurve3(
      points.map(([x, z]) => new T.Vector3(x, 0, z * scale.z)),
    );
    // Adjust the interpreted corridor toward low ground and around house sites.
    // Lock both ends so a tributary still meets the digitised coastline.
    const knots = guide.getSpacedPoints(Math.ceil(guide.getLength() / 3.7));
    const deflection = knots.map((p, i) => {
      if (!i || i === knots.length - 1) return 0;
      const tangent = guide.getTangentAt(i / (knots.length - 1));
      let best = Infinity,
        offset = 0;
      for (let j = -16; j <= 16; j++) {
        const d = j * 0.55,
          px = p.x - d * tangent.z,
          pz = (p.z + d * tangent.x) / scale.z;
        const y = surface(px, pz);
        if (!Number.isFinite(y)) continue;
        let cost = y + 0.027 * d * d + (onTrail(px, pz) ? 0.32 : 0);
        for (const home of homes) {
          const gap = Math.hypot(home.x - px, (home.z - pz) * scale.z) - home.r;
          if (gap < 2) cost += 3 * (2 - gap);
        }
        if (cost < best) {
          best = cost;
          offset = d;
        }
      }
      return offset;
    });
    for (let i = 1; i < knots.length - 1; i++) {
      const dir = guide.getTangentAt(i / (knots.length - 1));
      const d =
        (deflection[i - 1] + 2 * deflection[i] + deflection[i + 1]) * 0.25;
      knots[i].x -= dir.z * d;
      knots[i].z += dir.x * d;
    }
    const path = new T.CatmullRomCurve3(knots);
    const n = Math.ceil(path.getLength() / 0.24),
      v = [],
      rgb = [],
      idx = [];
    const sides = [
      -1, -0.76, -0.63, -0.49, -0.29, -0.15, 0, 0.15, 0.29, 0.49, 0.63, 0.76, 1,
    ];
    let prev = -1;
    for (let i = 0; i <= n; i++) {
      const t = i / n,
        p = path.getPointAt(t),
        dir = path.getTangentAt(t);
      const jitter =
        (0.12 * Math.sin(i * 0.17) + 0.27 * Math.sin(i * 0.066)) *
        Math.sin(t * Math.PI);
      const a = p.x - dir.z * jitter,
        b = (p.z + dir.x * jitter) / scale.z;
      const road = onTrail(a, b),
        track = nearTrack(a, b, 2);
      if (
        !Number.isFinite(surface(a, b)) ||
        homes.some((h) => Math.hypot(a - h.x, (b - h.z) * scale.z) < h.r + 0.28)
      ) {
        prev = -1;
        continue;
      }
      const mouth = T.MathUtils.smoothstep(t, 0.84, 1),
        width =
          (0.41 + 0.33 * t + 0.105 * Math.sin(i * 0.13) + 0.21 * mouth) *
          (0.12 + 0.88 * T.MathUtils.smoothstep(t, 0, 0.18));
      const wet =
        0.45 + 0.31 * Math.sin(i * 0.057) + 0.18 * Math.cos(i * 0.12) + mouth;
      const start = v.length / 3;
      for (const side of sides) {
        const u = a - dir.z * side * width,
          w = b + (dir.x * side * width) / scale.z;
        const floor = surface(u, w);
        if (!Number.isFinite(floor)) {
          v.length = start * 3;
          rgb.length = start * 4;
          break;
        }
        const d = Math.abs(side);
        const bank =
          (road || track ? 0.023 : 0.142) *
          T.MathUtils.smoothstep(t, 0, 0.18) *
          (1 - mouth * 0.85) *
          Math.exp(-((d - 0.63) ** 2) / 0.04);
        v.push(
          u,
          floor +
            (0.023 + bank + 0.005 * Math.sin(i + side * 7) - 0.011 * d ** 8) /
              scale.y,
          w,
        );
        const tint = road
          ? [0.212, 0.153, 0.091]
          : d < 0.23 && wet > 0.42
            ? [0.083, 0.121, 0.096]
            : d < 0.4
              ? [0.146, 0.107, 0.062]
              : d < 0.72
                ? [0.206, 0.138, 0.073]
                : [0.18, 0.164, 0.076];
        // Feather into existing sand instead of cutting the triangles off at the coast.
        const opacity =
          (1 - T.MathUtils.smoothstep(d, 0.43 - 0.24 * mouth, 1)) *
          (1 - T.MathUtils.smoothstep(t, 0.954 - 0.044 * d, 1)) *
          T.MathUtils.smoothstep(t, 0, 0.064);
        rgb.push(
          ...tint.map(
            (l) =>
              l *
              (0.88 +
                0.14 * Math.sin(i * 5 + d * 11) +
                0.09 * Math.sin(u * 1.8 + w * 3)),
          ),
          opacity,
        );
      }
      if (start === v.length / 3) {
        prev = -1;
        continue;
      }
      for (const side of [-1, 0, 1])
        occupied.add(
          code(a - dir.z * side * width, b + (dir.x * side * width) / scale.z),
        );
      if (!road && !track && mouth < 0.42 && i % 3 === 0) {
        const side = i % 2 ? 1 : -1;
        add(
          i % 4 ? "reed" : "grass",
          a - dir.z * width * side,
          b + (dir.x * width * side) / scale.z,
          0.74 + 0.28 * Math.sin(i * 2),
          i,
        );
      }
      if (prev >= 0)
        for (let j = 0; j < sides.length - 1; j++)
          idx.push(
            prev + j,
            prev + j + 1,
            start + j,
            start + j,
            prev + j + 1,
            start + j + 1,
          );
      prev = start;
    }
    if (!idx.length) continue;
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(v, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 4));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new T.Mesh(g, material);
    m.receiveShadow = true;
    group.add(m);
    const end = v.length - 3 * Math.ceil(sides.length / 2);
    mouths.push([v[end], v[end + 2]]);
  }
  return { mask, mouths };
}

// World-space grit continues across the individual field, yard and bank meshes.
export function fieldGrain(shader) {
  shader.vertexShader =
    "varying vec3 farmPosition;\n" +
    shader.vertexShader.replace(
      "#include <project_vertex>",
      `
 #include <project_vertex>
 vec4 pointFarm=vec4(transformed,1.);
 #ifdef USE_INSTANCING
 pointFarm=instanceMatrix*pointFarm;
 #endif
 farmPosition=(modelMatrix*pointFarm).xyz;
 `,
    );
  shader.fragmentShader =
    "varying vec3 farmPosition;\n" +
    shader.fragmentShader.replace(
      "#include <color_fragment>",
      `
 #include <color_fragment>
 vec3 grainCell=floor((farmPosition+vec3(.0,.0,.003))*29.);
 vec3 f=fract(grainCell*vec3(.123,.178,.196));
 f+=dot(f,f.yzx+34.6);
 float flake=fract((f.x+f.y)*f.z);
 float fleckWeight=1.-smoothstep(.025,.135,length(fwidth(farmPosition)));
 float vein=sin(12.*farmPosition.x+24.*farmPosition.y+3.*sin(farmPosition.z*7.));
 diffuseColor.rgb*=1.+(.58*(flake-.5)+.082*vein)*fleckWeight;
 `,
    );
}
