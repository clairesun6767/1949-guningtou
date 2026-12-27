import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { bindInfantry, pose } from "./homeReplayInfantry.js";

const renderer = new T.WebGLRenderer({
  canvas: document.querySelector("canvas"),
  antialias: true,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(42, 1, 0.3, 1800);
const orbit = new OrbitControls(camera, renderer.domElement);
orbit.maxPolarAngle = 1.49;
orbit.minDistance = 10;
orbit.maxDistance = 520;
scene.background = new T.Color(0xd8dccf);
scene.fog = new T.FogExp2(0xd8dccf, 0.00135);
const sun = new T.DirectionalLight(0xffefce, 2.45);
sun.position.set(-210, 245, 124);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, {
  left: -235,
  right: 235,
  top: 235,
  bottom: -235,
  near: 1,
  far: 750,
});
sun.shadow.normalBias = 0.055;
sun.shadow.bias = -0.00015;
scene.add(sun, new T.HemisphereLight(0xe4efff, 0xb39b78, 1.37));
let seed = 1949;
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
}
const jitter = (amount) => (random() * 2 - 1) * amount;
// Sample locations are expressed in the reference image's 1254-unit grid.
const meter = (p) => ((p - 627) * 500) / 1254;
const relief = (x, z) =>
  3 * Math.sin(x * 0.036 + z * 0.014) +
  2 * Math.cos(z * 0.055) +
  0.28 * Math.sin(x * 0.18 + z * 0.11);
function height(x, z) {
  const edge = Math.max(Math.abs(x - 3) - 24, Math.abs(z + 7) - 24);
  return T.MathUtils.lerp(
    1.6,
    relief(x, z),
    T.MathUtils.smoothstep(edge, 0, 28),
  );
}
function point(u, v) {
  const x = meter(u),
    z = meter(v);
  return new T.Vector3(x, height(x, z), z);
}
function texture(size, draw) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d"));
  return new T.CanvasTexture(canvas);
}
const base = import.meta.env.BASE_URL.replace(/\/$/, "") + "/map-data/hero/";
async function build() {
  const farm = await new T.TextureLoader().loadAsync(base + "field-study.png");
  const [soils, spray] = await Promise.all(
    ["field-soils.png", "field-branch.png"].map((file) =>
      new T.TextureLoader().loadAsync(base + file),
    ),
  );
  soils.colorSpace = spray.colorSpace = farm.colorSpace = T.SRGBColorSpace;
  spray.anisotropy = 4;
  farm.anisotropy = 8;
  farm.wrapS = farm.wrapT = T.MirroredRepeatWrapping;
  // The lane leaves the east shoulder perpendicular to the mapped road.
  const north = point(553, 590),
    south = point(546, 634);
  const junction = north.clone().lerp(south, 0.42);
  const along = south.clone().sub(north).setY(0).normalize();
  const east = new T.Vector3(along.z, 0, -along.x);
  function lane(distance, offset) {
    const p = junction
      .clone()
      .addScaledVector(east, distance)
      .addScaledVector(along, offset);
    p.y = height(p.x, p.z);
    return p;
  }
  const lots = {
    home0: { at: 16, side: 1 },
    home1: { at: 35, side: -1 },
    home2: { at: 15, side: -1 },
  };
  const models = import.meta.glob(
    "./replayModels/{roc,home0,home1,home2}.glb",
    { query: "?url", import: "default", eager: true },
  );
  const loader = new GLTFLoader();
  const houses = await Promise.all(
    Object.keys(lots).map((id) =>
      loader.loadAsync(models["./replayModels/" + id + ".glb"]),
    ),
  );
  houses.forEach(({ scene: model }, i) => {
    const lot = Object.values(lots)[i];
    const size = new T.Box3().setFromObject(model).getSize(new T.Vector3());
    lot.model = model;
    lot.depth = (16 * size.z) / Math.max(size.x, size.z);
    lot.offset = lot.side * (5 + lot.depth / 2);
  });
  // Red is compacted soil, green is the travelled surface, blue anchors walls.
  const yard = texture(1024, (c) => {
    c.fillStyle = "black";
    c.fillRect(0, 0, 1024, 1024);
    c.translate(512, 512);
    c.scale(8, 8);
    c.translate(junction.x, junction.z);
    c.rotate(Math.atan2(east.z, east.x));
    c.filter = "blur(6px)";
    c.fillStyle = "#ff0000";
    for (const { at, offset, side, depth } of Object.values(lots)) {
      c.fillRect(at - 10, offset - depth / 2 - 2, 20, depth + 4);
      c.fillRect(at - 7, side < 0 ? -6 : 0, 14, 6);
    }
    c.fillStyle = "#ffef00";
    c.beginPath();
    c.roundRect(0, -1.95, 42, 3.9, 1.9);
    c.fill();
    for (const { at, offset, side, depth } of Object.values(lots)) {
      c.fillRect(at - 1.4, side < 0 ? -6 : 0, 2.8, 6);
      c.fillStyle = "#ff00ff";
      c.fillRect(at - 7.8, offset - depth / 2, 15.6, depth);
      c.fillStyle = "#ffef00";
    }
  });
  yard.flipY = false;
  const grit = texture(512, (c) => {
    for (let i = 0; i < 512 * 512; i++) {
      c.fillStyle = "hsl(0 0% " + (69 + jitter(29)) + "%)";
      c.fillRect(i % 512, i >> 9, 1, 1);
    }
  });
  grit.wrapS = grit.wrapT = T.RepeatWrapping;
  grit.repeat.set(120, 120);
  grit.anisotropy = 8;
  const rows = [
    [
      [103, 397],
      [232, 466],
      [530, 478],
      [735, 481],
      [1007, 534],
    ],
    [
      [300, 571],
      [371, 668],
      [499, 693],
    ],
    [
      [539, 656],
      [675, 678],
      [939, 681],
      [1079, 698],
    ],
    [
      [893, 290],
      [787, 408],
      [699, 547],
      [569, 810],
      [559, 901],
    ],
    [
      [249, 842],
      [477, 884],
      [513, 878],
    ],
    [
      [577, 921],
      [835, 944],
      [1000, 893],
    ],
    [
      [89, 185],
      [283, 266],
      [545, 320],
    ],
    [
      [635, 218],
      [789, 169],
      [1080, 110],
    ],
    [
      [1129, 12],
      [1051, 302],
      [1027, 479],
    ],
    [
      [558, 1042],
      [742, 1084],
      [1192, 1137],
    ],
  ];
  // The detail mask stores wheel wear, field banks and blast scars in metres.
  const marks = texture(2048, (c) => {
    c.fillStyle = "black";
    c.fillRect(0, 0, 2048, 2048);
    c.translate(1024, 1024);
    c.scale(8, 8);
    c.globalCompositeOperation = "lighter";
    c.lineCap = "round";
    c.lineJoin = "round";
    for (const row of rows) {
      c.beginPath();
      for (const [u, v] of row) c.lineTo(meter(u), meter(v));
      c.strokeStyle = "#005000";
      for (const w of [1.7, 1.1, 0.62]) {
        c.lineWidth = w;
        c.stroke();
      }
    }
    // Break the field banks wherever the main cart track crosses them.
    const road = [
      [583, 307],
      [549, 401],
      [530, 495],
      [533, 531],
      [552, 600],
      [548, 644],
      [519, 723],
      [514, 837],
      [560, 996],
    ];
    for (const offset of [0, -0.89, 0.89]) {
      c.beginPath();
      for (const [u, v] of road) c.lineTo(meter(u) + offset, meter(v));
      c.globalCompositeOperation = "source-over";
      c.strokeStyle = offset ? "#8d0000" : "black";
      c.lineWidth = offset ? 0.32 : 5;
      c.stroke();
    }
    c.save();
    c.translate(junction.x, junction.z);
    c.rotate(Math.atan2(east.z, east.x));
    for (const side of [-1, 1]) {
      c.fillStyle = "#760000";
      c.fillRect(0, side * 0.81 - 0.14, 38, 0.28);
    }
    c.restore();
    for (const [u, v, r] of [
      [497, 592, 2],
      [486, 603, 1.5],
      [573, 550, 2.5],
      [688, 648, 2],
    ]) {
      const x = meter(u),
        z = meter(v);
      const grad = c.createRadialGradient(x, z, 0, x, z, 1.4 * r);
      grad.addColorStop(0, "#0000ff");
      grad.addColorStop(0.55, "#000098");
      grad.addColorStop(1, "#000000");
      c.fillStyle = grad;
      c.fillRect(x - 1.4 * r, z - 1.4 * r, r * 2.8, r * 2.8);
    }
  });
  marks.flipY = false;
  const pixels = marks.image
    .getContext("2d")
    .getImageData(0, 0, 2048, 2048).data;
  const ground = new T.PlaneGeometry(1, 1, 640, 640).rotateX(-Math.PI / 2);
  const { position, uv } = ground.attributes;
  // Concentrate vertices around the village without tessellating the horizon.
  function spacing(t) {
    const d = Math.abs(t);
    return Math.sign(t) * (d * 152 + Math.pow(d, 5) * 598);
  }
  for (let i = 0; i < position.count; i++) {
    const x = spacing(2 * position.getX(i)),
      z = spacing(2 * position.getZ(i));
    let y = height(x, z);
    if (Math.max(Math.abs(x), Math.abs(z)) < 128) {
      const n =
        4 * (Math.floor(x * 8 + 1024) + 2048 * Math.floor(z * 8 + 1024));
      const scar = pixels[n + 2] / 255;
      const bank = pixels[n + 1] / 255;
      if (Math.abs(x) > 27 || Math.abs(z + 7) > 25) y += 0.27 * bank;
      y +=
        0.25 * Math.exp(-100 * (scar - 0.39) ** 2) -
        0.85 * scar ** 2 -
        (0.05 * pixels[n]) / 255;
    }
    position.setXYZ(i, x, y, z);
    uv.setXY(i, 0.5 + x / 500, 0.5 - z / 500);
  }
  ground.computeVertexNormals();
  const land = new T.Mesh(
    ground,
    new T.MeshStandardMaterial({
      map: farm,
      bumpMap: grit,
      bumpScale: 0.075,
      roughness: 1,
    }),
  );
  land.material.onBeforeCompile = (shader) => {
    shader.uniforms.contactMap = { value: contact };
    shader.uniforms.marks = { value: marks };
    shader.uniforms.soils = { value: soils };
    shader.uniforms.yardMap = { value: yard };
    shader.fragmentShader =
      "uniform sampler2D contactMap; uniform sampler2D marks; uniform sampler2D soils; uniform sampler2D yardMap;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      #include <map_fragment>
      float sand = texture2D(bumpMap, vBumpMapUv).r;
      float flecks = texture2D(bumpMap, vBumpMapUv * .235).r;
      float soil = texture2D(bumpMap, vBumpMapUv * .057).r;
      vec2 local=(vMapUv-.5)*vec2(500.,-500.);
      vec3 masks=texture2D(yardMap,.5+(local+vec2(soil-.69,flecks-.69)*.95)/128.).rgb;
      vec3 earth=mix(vec3(.37,.235,.122),vec3(.56,.396,.225),masks.g);
      earth*=1.-.62*masks.b;
      diffuseColor.rgb=mix(diffuseColor.rgb,earth,masks.r);
      // Mirrored cells keep the sample footprint inside each atlas quadrant.
      vec2 tile=local*.39+vec2(sin(local.y*1.23),cos(local.x*1.37))*.045;
      vec2 cell=.035+.43*abs(fract(tile*.5)*2.-1.);
      vec2 dx=dFdx(tile)*.43,dy=dFdy(tile)*.43;
      vec3 meadow=textureGrad(soils,cell+vec2(0.,.5),dx,dy).rgb;
      vec3 straw=textureGrad(soils,cell+vec2(.5),dx,dy).rgb;
      vec3 loam=textureGrad(soils,cell,dx,dy).rgb;
      vec3 gravel=textureGrad(soils,cell+vec2(.5,0.),dx,dy).rgb;
      vec3 baseTone=diffuseColor.rgb;
      float green=smoothstep(.72,1.02,baseTone.g/max(.01,baseTone.r));
      float dry=smoothstep(.19,.39,baseTone.r);
      float lane=max(masks.r,smoothstep(.13,.29,baseTone.b));
      vec3 detail=mix(mix(mix(loam,straw,dry),meadow,green),gravel,lane);
      vec3 wear=texture2D(marks,.5+local/256.).rgb*step(max(abs(local.x),abs(local.y)),127.5);
      float bank=wear.g*(1.-masks.r);
      detail=mix(detail,meadow,bank*.68);
      float nearWeight=1.-smoothstep(24.,145.,length(vViewPosition));
      diffuseColor.rgb=mix(baseTone,mix(baseTone,detail,.67),nearWeight);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.118,.039),bank*.33);
      diffuseColor.rgb*=1.-wear.r*(.32+.45*flecks);
      float charred=smoothstep(.08,.81,wear.b*(.75+.44*soil));
      diffuseColor.rgb=mix(diffuseColor.rgb,loam*.17,charred);
      diffuseColor.rgb*=texture2D(contactMap,.5+local/512.).r;
      diffuseColor.rgb *= 1.0 + dot(vec3(sand,flecks,soil)-.69,vec3(.48,.42,.32));
    `,
      );
  };
  land.receiveShadow = true;
  scene.add(land);

  // Branch clusters are fixed in world space, with upward and lateral sprays.
  const contact = texture(1024, (c) => {
    c.fillStyle = "white";
    c.fillRect(0, 0, 1024, 1024);
    c.translate(512, 512);
    c.scale(2, 2);
  });
  contact.flipY = false;
  function shadeGround(p, r) {
    const c = contact.image.getContext("2d");
    const g = c.createRadialGradient(p.x, p.z, 0, p.x, p.z, r);
    g.addColorStop(0, "#000000ab");
    g.addColorStop(0.34, "#00000054");
    g.addColorStop(1, "#00000000");
    c.fillStyle = g;
    c.fillRect(p.x - r, p.z - r, r * 2, r * 2);
  }
  const stems = [],
    leaves = [];
  const up = new T.Vector3(0, 1, 0);
  function limb(start, end, width) {
    const obj = new T.Object3D(),
      dir = end.clone().sub(start);
    obj.position.lerpVectors(start, end, 0.5);
    obj.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    obj.scale.set(width, dir.length(), width);
    obj.updateMatrix();
    stems.push([obj.matrix]);
  }
  function tree(u, v, h, shrub = false) {
    const root = point(u, v);
    const local = root.clone().sub(junction);
    if (
      !shrub &&
      (onLane(root) ||
        Object.values(lots).some(
          ({ at, offset, depth }) =>
            Math.abs(local.dot(east) - at) < 9 + h * 0.45 &&
            Math.abs(local.dot(along) - offset) < depth / 2 + 1 + h * 0.45,
        ))
    )
      return;
    shadeGround(root, h * 0.55);
    root.y -= shrub ? h * 0.29 : 0.13;
    const habit = shrub ? 0 : Math.floor(random() * 3);
    const radius = h * ([0.36, 0.24, 0.31][habit] + jitter(0.035));
    const shade = new T.Color(
      [0xe6ddba, 0xc9d9c7, 0xffe3a2, 0xb9c9b4][Math.floor(random() * 4)],
    );
    const bend = new T.Vector3(jitter(0.08) * h, 0, jitter(0.06) * h);
    const fork = root
      .clone()
      .addScaledVector(up, h * (shrub ? 0.24 : 0.34))
      .addScaledVector(bend, 0.35);
    const tip = root
      .clone()
      .addScaledVector(up, h * 0.79)
      .add(bend);
    limb(root, fork, h * 0.029);
    limb(fork, tip, h * 0.019);
    const count = shrub ? 7 : 12;
    const phase = random() * Math.PI * 2;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const a = phase + i * 2.4 + jitter(0.26);
      const outward = new T.Vector3(Math.cos(a), 0, Math.sin(a));
      const start = fork.clone().lerp(tip, t * 0.92);
      const reach =
        radius *
        (habit === 1 ? 1 - 0.77 * t : Math.sqrt(1 - 0.93 * t * t)) *
        (0.62 + jitter(0.14));
      const elbow = start
        .clone()
        .addScaledVector(outward, reach * 0.55)
        .addScaledVector(up, h * (0.06 + jitter(0.038)));
      limb(start, elbow, 0.012 * h);
      for (const side of [-1, 1]) {
        const axis = outward
          .clone()
          .applyAxisAngle(up, side * (0.44 + jitter(0.2)));
        const twig = elbow
          .clone()
          .addScaledVector(axis, reach * 0.5)
          .addScaledVector(up, h * (0.046 + random() * 0.057));
        limb(elbow, twig, 0.0065 * h);
        for (const tilt of [0.19, 1.08]) {
          const o = new T.Object3D();
          o.position.copy(twig);
          const dir = axis.clone().applyAxisAngle(up, jitter(0.5));
          dir.y = tilt + t * 0.55 + jitter(0.18);
          o.quaternion.setFromUnitVectors(up, dir.normalize());
          o.rotateY(jitter(1.25));
          const span = radius * (0.73 + random() * 0.37);
          o.scale.set(span, span * (0.72 + random() * 0.33), span);
          o.updateMatrix();
          leaves.push([
            o.matrix,
            shade.clone().multiplyScalar(0.48 + t * 0.51 + random() * 0.22),
          ]);
        }
      }
    }
  }
  for (const row of rows)
    for (let i = 1; i < row.length; i++) {
      const [x, y] = row[i - 1],
        [u, v] = row[i];
      for (
        let d = 0;
        d < 1;
        d += (6 + random() * 9) / Math.hypot(u - x, v - y)
      ) {
        const a = x + (u - x) * d,
          b = y + (v - y) * d;
        if (a > 504 && a < 568) continue;
        tree(
          a + jitter(5),
          b + jitter(5),
          random() < 0.43 ? 0.7 + random() * 1.4 : 4 + random() * 6,
        );
      }
    }
  for (const [x, y, n, r] of [
    [845, 585, 135, 109],
    [203, 367, 90, 99],
    [306, 900, 67, 74],
    [730, 229, 58, 75],
    [435, 525, 23, 47],
    [975, 984, 66, 90],
    [391, 743, 18, 37],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = random() * 6.28,
        d = Math.sqrt(random()) * r;
      tree(x + d * Math.cos(a), y + d * 0.7 * Math.sin(a), 3 + random() * 9);
    }
  }
  function onLane(p) {
    const delta = p.clone().sub(junction);
    return (
      delta.dot(east) > 0 &&
      delta.dot(east) < 45 &&
      Math.abs(delta.dot(along)) < 3.4
    );
  }
  for (const { at, offset, depth, side } of Object.values(lots)) {
    for (const sign of [-1, 1]) {
      for (let i = 0; i < 7; i++) {
        const p =
          i < 4
            ? lane(at + sign * (4.9 + i * 0.9), side * (5 - jitter(0.45) - 0.6))
            : lane(
                at + sign * (8.2 + jitter(0.32)),
                offset + jitter(depth * 0.45),
              );
        tree(
          (p.x * 1254) / 500 + 627,
          (p.z * 1254) / 500 + 627,
          1.1 + random() * 1.35,
          true,
        );
      }
    }
  }
  function instances(geo, mat, items) {
    const mesh = new T.InstancedMesh(geo, mat, items.length);
    items.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      if (color) mesh.setColorAt(i, color);
    });
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
  const bark = texture(512, (c) => {
    c.fillStyle = "#80674e";
    c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) {
      const x = random() * 512,
        y = random() * 512;
      c.strokeStyle = random() < 0.58 ? "#30271cc0" : "#bdab85a0";
      c.lineWidth = 0.4 + random() * 3;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 1; k <= 5; k++) c.lineTo(x + jitter(2), y - k * 5);
      c.stroke();
    }
  });
  bark.colorSpace = T.SRGBColorSpace;
  bark.wrapS = bark.wrapT = T.MirroredRepeatWrapping;
  bark.repeat.set(1, 3);
  instances(
    new T.CylinderGeometry(0.25, 1, 1, 5),
    new T.MeshStandardMaterial({
      map: bark,
      bumpMap: bark,
      bumpScale: 0.024,
      roughness: 1,
    }),
    stems,
  );
  // Anchor the twig at its base and bend the two sides away from the midrib.
  const cards = new T.PlaneGeometry(1, 1, 2, 2).translate(0, 0.5, 0);
  const vertices = cards.attributes.position;
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i);
    vertices.setZ(i, 0.22 * Math.abs(x) - 0.16 * y * y);
  }
  cards.computeVertexNormals();

  instances(
    cards,
    new T.MeshLambertMaterial({
      map: spray,
      alphaTest: 0.37,
      side: T.DoubleSide,
    }),
    leaves,
  );
  const blades = [],
    colors = [];
  for (let i = 0; i < 2300; i++) {
    const v = 555 + random() * 115;
    const u =
      551 -
      Math.abs(v - 604) * 0.23 +
      (i % 2 ? 1 : -1) * (9 + random() ** 2 * 48);
    if (u > 582 || (v > 585 && v < 611 && u < 508)) continue;
    const p = point(u, v);
    if (onLane(p) || Math.abs(u - (551 - Math.abs(v - 604) * 0.23)) < 11)
      continue;
    const tone = new T.Color(random() < 0.55 ? 0x80813e : 0xb7a465);
    for (let j = 0; j < 15; j++) {
      const x = p.x + jitter(0.45),
        z = p.z + jitter(0.45),
        y = height(x, z) - 0.05;
      blades.push(
        x - 0.024,
        y,
        z,
        x + 0.024,
        y,
        z,
        x + jitter(0.18),
        y + 0.13 + random() * 0.29,
        z + jitter(0.15),
      );
      for (const k of [0.38, 0.38, 1.25])
        colors.push(tone.r * k, tone.g * k, tone.b * k);
    }
  }
  const grass = new T.BufferGeometry();
  grass.setAttribute("position", new T.Float32BufferAttribute(blades, 3));
  grass.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  scene.add(
    new T.Mesh(
      grass,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }),
    ),
  );
  await Promise.all(
    [...Object.keys(lots), "m5a1", "roc"].map(async (id) => {
      const lot = lots[id];
      const model =
        lot?.model ??
        (
          await loader.loadAsync(
            id === "m5a1"
              ? base + "units/m5a1.glb"
              : models["./replayModels/roc.glb"],
          )
        ).scene;
      const unit = new T.Group();
      unit.add(id === "roc" ? bindInfantry(model, false) : model);
      if (id === "roc") pose(unit, 0, 0, false, 0, false);
      const box = new T.Box3().setFromObject(unit),
        size = box.getSize(new T.Vector3()),
        center = box.getCenter(new T.Vector3());
      const factor =
        id === "roc"
          ? 1.7 / size.y
          : (id === "m5a1" ? 4.8 : 16) / Math.max(size.x, size.z);
      unit.children[0].position.sub(
        new T.Vector3(center.x, box.min.y, center.z),
      );
      unit.scale.setScalar(factor);
      unit.traverse((o) => {
        if (o.isMesh) o.castShadow = o.receiveShadow = true;
      });
      if (lot) {
        unit.rotation.y =
          Math.atan2(along.x, along.z) + (lot.side > 0 ? Math.PI : 0);
        unit.position.copy(lane(lot.at, lot.offset));
        unit.position.y -= 0.12;
      } else {
        unit.rotation.y = id === "m5a1" ? -0.12 : 0;
        unit.position.copy(id === "m5a1" ? point(551, 610) : point(543, 617));
      }
      scene.add(unit);
    }),
  );
  // Dry-stacked granite borders stop short of each entrance.
  const stones = [],
    pebbles = [];
  function stone(list, p, scale, yaw) {
    const obj = new T.Object3D();
    obj.position.copy(p);
    obj.rotation.set(jitter(0.07), yaw + jitter(0.09), jitter(0.06));
    obj.scale.copy(scale);
    obj.updateMatrix();
    const color = new T.Color(
      [0x958974, 0xb1a58c, 0x786f60, 0xc7b699][Math.floor(random() * 4)],
    );
    list.push([obj.matrix, color]);
  }
  for (const { at, side } of Object.values(lots)) {
    for (const end of [-1, 1]) {
      for (let layer = 0; layer < 3; layer++) {
        let d = 2.3 + (layer % 2) * 0.33;
        while (d < 6.9) {
          const length = 0.62 + jitter(0.19);
          const p = lane(at + end * (d + length * 0.5), side * 3.15);
          if (!layer) shadeGround(p, 0.78);
          p.y += 0.105 + layer * 0.213;
          stone(
            stones,
            p,
            new T.Vector3(length, 0.24 + jitter(0.03), 0.38 + jitter(0.05)),
            Math.atan2(along.x, along.z),
          );
          d += length + 0.018;
        }
      }
    }
  }
  const block = new T.BoxGeometry(1, 1, 1, 3, 2, 2);
  const verts = block.attributes.position;
  for (let i = 0; i < verts.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(verts, i);
    const inset = p.clone().clampScalar(-0.37, 0.37);
    p.sub(inset).normalize().multiplyScalar(0.13).add(inset);
    verts.setXYZ(i, p.x, p.y, p.z);
  }
  block.computeVertexNormals();
  const rockMaterial = new T.MeshStandardMaterial({
    bumpMap: grit,
    bumpScale: 0.025,
    roughness: 1,
  });
  instances(block, rockMaterial, stones);
  for (let i = 0; i < 1200; i++) {
    const p = lane(
      random() * 40,
      (random() < 0.5 ? -1 : 1) * (1.5 + random() * 0.9),
    );
    const r = 0.018 + 0.095 * random() ** 3;
    stone(pebbles, p, new T.Vector3(r, r * 0.54, r * 0.73), random() * 6);
  }
  instances(new T.IcosahedronGeometry(1, 0), rockMaterial, pebbles);
  shadeGround(point(551, 610), 2.6);
  contact.needsUpdate = true;
  renderer.shadowMap.needsUpdate = true;
  document.body.dataset.ready = "true";
  select(1);
}
function draw() {
  renderer.render(scene, camera);
}
const buttons = document.querySelectorAll("button");
function select(i) {
  const [x, y, z] = [
    [12, 360, 160],
    [46, 98, 98],
    [-19, 7, 14],
  ][i];
  orbit.target.copy(point(i === 2 ? 551 : 575, 610));
  camera.position.copy(orbit.target).add(new T.Vector3(x, y, z));
  scene.fog.density = [0.00083, 0.00145, 0.0034][i];
  buttons.forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
  orbit.update();
  draw();
}
buttons.forEach((b, i) => (b.onclick = () => select(i)));
orbit.addEventListener("change", draw);
function resize() {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  draw();
}
window.addEventListener("resize", resize);
resize();
build().catch((error) => {
  console.error(error);
  document.querySelector("footer").textContent = "素材載入失敗，請重新整理";
});
