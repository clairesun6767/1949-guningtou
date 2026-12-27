import {createSupport,locator} from "./replaySupport.js";
import * as T from "three";

// Non-scale display miniatures. The attachment is a reconstruction, not a verified order of battle.
function miniature(kind) {
  const root = new T.Group();
  const olive = 0x74754c,
    iron = 0x383e35,
    rubber = 0x24251f;
  function part(shape, color, x, y, z) {
    const m = new T.Mesh(
      shape,
      new T.MeshStandardMaterial({ color, roughness: 0.82 }),
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    root.add(m);
    return m;
  }
  const block = (x, y, z, w, h, d, c = olive) =>
    part(new T.BoxGeometry(w, h, d), c, x, y, z);
  const tube = (x, y, z, r, h, c) =>
    part(new T.CylinderGeometry(r, r, h, 16), c, x, y, z);
  const mortar = kind === 60 || kind === 81 || kind === 107;
  if (mortar) {
    const r = kind === 60 ? 0.083 : kind === 81 ? 0.11 : 0.15;
    tube(0.38, 0.06, 0, 0.47, 0.12, iron);
    tube(0.02, 0.94, 0, r, 2, olive).rotation.z = 0.39;
    tube(-0.36, 1.87, 0, r * 1.21, 0.14, iron).rotation.z = 0.39;
    for (const side of [-1, 1]) {
      const leg = tube(-0.46, 0.59, side * 0.32, 0.044, 1.38, olive);
      leg.rotation.set(-side * 0.46, 0, -0.38);
      block(-0.7, 0.04, 0.61 * side, 0.26, 0.08, 0.18, iron);
    }
    block(-0.16, 1.25, 0, 0.29, 0.14, 0.42);
    return root;
  }
  const heavy = kind === 105,
    field = kind === 75;
  for (const side of [-1, 1]) {
    const z = side * 0.84;
    tube(0, 0.56, z, 0.55, 0.24, rubber).rotation.x = Math.PI / 2;
    tube(0, 0.56, z, 0.4, 0.27, olive).rotation.x = Math.PI / 2;
    tube(0, 0.56, z, 0.17, 0.34, iron).rotation.x = Math.PI / 2;
    for (let j = 0; j < 8; j++)
      block(
        Math.cos(j * 0.785) * 0.29,
        0.56 + Math.sin(j * 0.785) * 0.29,
        z * 1.17,
        0.06,
        0.065,
        0.04,
        iron,
      );
    const rail = block(1.17, 0.36, side * 0.56, 2.58, 0.16, 0.17);
    rail.rotation.set(0, -side * 0.26, -0.2);
    block(2.39, 0.13, 0.89 * side, 0.23, 0.26, 0.42, iron);
    block(
      -0.41,
      1.13,
      side * 0.55,
      0.09,
      field ? 0.68 : 1.02,
      0.85,
    ).rotation.z = 0.16;
  }
  block(0, 0.63, 0, 0.5, 0.25, 1.8, iron);
  block(0, 0.94, 0, 0.8, 0.44, 0.62);
  const slope = heavy ? 0.48 : field ? 0.34 : 0.09,
    len = field ? 1.72 : 2.45,
    r = heavy ? 0.14 : 0.09;
  const barrel = tube(
    -len / 2,
    1.23 + (len / 2) * Math.sin(slope),
    0,
    r,
    len + 0.45,
    olive,
  );
  barrel.rotation.z = Math.PI / 2 - slope;
  tube(
    -len / 2 - ((len + 0.45) / 2) * Math.cos(slope),
    1.23 + (len + 0.225) * Math.sin(slope),
    0,
    r * 1.12,
    0.09,
    iron,
  ).rotation.z = barrel.rotation.z;
  block(-0.48, 1.08, 0, 1.6, 0.21, 0.39, iron).rotation.z = -slope;
  block(0.18, 1.31, 0, 0.6, 0.4, 0.46);
  return root;
}

// 民裕輪 silhouette, merchant transport reconstruction, no verified plans.
function transport() {
  const root = new T.Group();
  root.name = "民裕輪（商輪外形示意）";
  function add(geo, c, x, y, z) {
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color: c, roughness: 0.8 }),
    );
    m.position.set(x, y, z);
    root.add(m);
    return m;
  }
  const box = (x, y, z, w, h, d, c) =>
    add(new T.BoxGeometry(w, h, d), c, x, y, z);
  const outline = new T.Shape();
  outline.moveTo(-61, 0);
  outline.bezierCurveTo(-59, -13, -48, -11, -33, -11);
  outline.lineTo(35, -11);
  outline.quadraticCurveTo(53, -8, 65, 0);
  outline.quadraticCurveTo(53, 8, 35, 11);
  outline.lineTo(-33, 11);
  outline.bezierCurveTo(-48, 11, -59, 13, -61, 0);
  for (const [y, depth, c] of [
    [9, 13, 0x353c44],
    [10, 1, 0xad8864],
  ]) {
    add(
      new T.ExtrudeGeometry(outline, { depth, bevelEnabled: false }),
      c,
      0,
      y,
      0,
    ).rotation.x = Math.PI / 2;
  }
  box(-3, 14, 0, 38, 8, 18, 0xe9dfc8);
  box(7, 20, 0, 15, 5, 16, 0xf8efd7);
  for (let i = -2; i <= 2; i++) box(7 + i * 2.7, 21, 0, 1.6, 2, 16.3, 0x243446);
  for (const s of [-1, 1]) {
    box(36 * s, 11, 0, 20, 2, 12, 0x83644b);
    box(35 * s, 23, 0, 1.3, 27, 1.3, 0x574739);
    box(27 * s, 20, 0, 1, 22, 1, 0x9a8267).rotation.z = s * 0.86;
  }
  for (const [y, h, c] of [
    [25, 15, 0xb04e32],
    [33, 4, 0x252529],
  ])
    add(new T.CylinderGeometry(3, 3, h, 16), c, -10, y, 0);
  return root;
}
export function createContextLayer({
  live, moving, outline,
  doc,
  scene,
  starts,
  ground,
  beach,
  fleet,
}) {
  const pad = doc.createElement("canvas"),
    g = pad.getContext("2d");
  pad.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6";
  const host = doc.createElement("div");
  host.attachShadow({ mode: "open" }).append(pad);
  doc.body.append(host);

  const ship = transport();
  ship.position.set(843, 0, 916);
  ship.rotation.y = 0.22;
  scene.add(ship);
  const posts = [
    ["瓊林", 105, 553, 320, 236],
    ["沙美", 105, 832, 32, 224],
    ["料羅方向", 75, 927, 610, 210],
    ["201師", 75, 365, 231, 411],
    ["201師", 57, 389, 230, 411],
    ["湖尾", 81, 303, 249, 289],
    ["安岐", 60, 223, 183, 236],
    ["砲14團", 107, 212, 198, 236],
    ["林厝", 75, 155, 119, 220],
    ["第25軍", 75, 880, 180, 245],
    ["第19軍", 75, 551, 354, 240],
  ].map(([name, type, x, z, tx], i) => {
    const gun = miniature(type),
      tz = beach(tx) - 5;
    gun.name = name + " · " + type;
    gun.scale.set(.54,.54/scene.scale.y,.54/scene.scale.z);
    gun.rotation.y = Math.atan2(tz - z, x - tx);
    scene.add(gun);
    return { name, gun, x, z, tx, tz };
  });
  const compass=live ? locator(doc,scene,outline,posts) : null;
  const hullMaterials = new Set();
  let lastHull = null,
    bright = false;
  function prepare(t) {
    const hull = fleet[0].o.userData.variants?.junk;
    const boost = t >= 10 && t < 16;
    if (hull && hull !== lastHull) {
      lastHull = hull;
      hull.traverse((obj) => {
        if (obj.material?.userData.hullLift) hullMaterials.add(obj.material);
      });
      bright = !boost;
    }
    if (boost !== bright) {
      bright = boost;
      for (const m of hullMaterials) {
        const { base, light, strength } = m.userData.hullLift;
        m.color.copy(base).multiplyScalar(boost ? 2.18 : 1);
        if (boost) m.emissive.setHex(0x483529);
        else m.emissive.copy(light);
        m.emissiveIntensity = boost ? 0.73 : strength;
      }
    }
    ship.visible = t >= 79.8 && t < 96;
    for (const { gun, x, z } of posts)
      gun.position.set(x, ground(x, z) ?? 0, z);
  }
  function draw(t, cam, immersive, flat, boarding) {
    compass?.(cam,t);
    const w = doc.body.clientWidth,
      h = doc.defaultView.innerHeight,
      d = Math.min(2, doc.defaultView.devicePixelRatio);

    if (pad.width !== Math.floor(w * d) || pad.height !== Math.floor(h * d)) {
      pad.width = w * d;
      pad.height = h * d;
    }
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    const gold = "#ffda80";
    function project(x, z, y = 1) {
      const p = new T.Vector3(x, y, z).multiply(scene.scale).project(cam);
      return p.z > 1 || p.z < -1
        ? null
        : [((1 + p.x) * w) / 2, ((1 - p.y) * h) / 2];
    }
    function label(txt, x, y, c = gold) {
      g.save();
      g.font = "600 " + Math.max(12, Math.min(16, w / 90)) + "px sans-serif";
      g.textAlign = "center";
      g.shadowColor = "#111";
      g.shadowBlur = 4;
      g.lineWidth = 3;
      g.strokeStyle = "#111a";
      g.strokeText(txt, x, y);
      g.fillStyle = c;
      g.fillText(txt, x, y);
      g.restore();
    }
    if (t < 15.8) {
      // Sample fixed routes in world space, clipping near the camera without pinning endpoints to the viewport.
      g.save();
      g.strokeStyle = immersive ? "#87bbd4bb" : gold;
      g.lineWidth = 1.8;
      g.shadowColor = "#131311";
      g.shadowBlur = 3;
      g.setLineDash([7, 6]);

      for (const [i, a] of starts.entries()) {
        if (immersive && t < 10 && i !== 1) continue;
        const path = [
          a,
          [
            [170, -215],
            [425, -214],
            [580, -520],
          ][i],
          [490 + i * 35, 114],
          [530, 225],
        ];
        g.beginPath();
        let drawing = false;
        for (let j = 1; j < path.length; j++) {
          for (let k = 0; k <= 150; k++) {
            const [x, z] = path[j - 1].map(
              (v, n) => v + ((path[j][n] - v) * k) / 150,
            );
            const p = project(x, z, 0.35);
            if (!p || p[0] < -w || p[0] > 2 * w || p[1] < -h || p[1] > 2 * h) {
              drawing = false;
              continue;
            }
            if (drawing) g.lineTo(...p);
            else g.moveTo(...p);
            drawing = true;
          }
        }
        g.stroke();
      }
      // Mask only the route ink, before placing labels. Bounds follow each model through camera changes.
      function mask(obj, rx, lo, hi, rz) {
        let left = w,
          top = h,
          right = 0,
          bottom = 0;
        for (const x of [-rx, rx])
          for (const z of [-rz, rz])
            for (const y of [lo, hi]) {
              const p = new T.Vector3(x, y, z)
                .applyMatrix4(obj.matrixWorld)
                .project(cam);
              if (Math.abs(p.z) > 1) continue;
              const sx = ((1 + p.x) * w) / 2,
                sy = ((1 - p.y) * h) / 2;
              left = Math.min(left, sx);
              right = Math.max(right, sx);
              top = Math.min(top, sy);
              bottom = Math.max(bottom, sy);
            }
        if (right > left && bottom > top)
          g.clearRect(left - 3, top - 3, right - left + 6, bottom - top + 6);
      }
      for (const { o } of fleet) if (o.visible) mask(o, 3.6, -2, 18, 7.4);
      for (const { group } of boarding)
        if (group.visible)
          for (const man of group.children)
            if (man.visible) mask(man, 4, -1, 12, 4);
      if (t < 10 || (flat && !immersive)) {
        const p = immersive
          ? project(530, 225, 0.35)
          : project(365, -377, 0.35);
        if (
          p &&
          p[1] > 0 &&
          p[1] < h * 0.8 &&
          (immersive || (p[0] > 65 && p[0] < w - 65))
        ) {
          p[0] = T.MathUtils.clamp(p[0], 85, w - 110);
          const y = immersive ? p[1] + Math.max(35, h * 0.056) : p[1] + 5;
          if (!immersive) g.clearRect(p[0] - 70, y - 18, 140, 24);
          label("原定航道往瓊林", p[0], y);
        }
      }
      if (t >= 5 && t < 10) {
        g.setLineDash([]);
        g.strokeStyle = gold;
        g.translate(w * 0.14, immersive ? h * 0.231 : h * 0.35);
        for (let j = -1; j <= 1; j++) {
          g.beginPath();
          g.moveTo(18 - j * 4, j * 7);
          g.lineTo(-14 + Math.abs(j) * 6, j * 7);
          g.bezierCurveTo(-23, j * 7, -20, j * 7 - 8, -15, j * 7 - 5);
          g.stroke();
        }
        label("東北季風影響偏離航道", 0, 30);
      }
      g.restore();
    }
    const support = (t >= 36 && t < 46) || (t >= 78 && t < 85);
    if (support) {
      const date = doc
        .querySelector(immersive ? "#lens" : "#chapter")
        .getBoundingClientRect();
      const bottom = immersive
        ? date.bottom
        : Math.max(
            date.bottom,
            doc.querySelector("#hour").getBoundingClientRect().bottom,
            doc.querySelector("#tide").getBoundingClientRect().bottom,
          );
      label(
        "瓊林、沙美、料羅砲兵支援",
        immersive
          ? date.left + Math.max(90, Math.min(112, w / 14))
          : date.left + date.width / 2,
        bottom + 25,
      );
    }
    if (live && support) return;
    if (!support && (t < 16 || t >= 36)) return;
    for (const [i, { gun, x, z, tx }] of posts.entries()) {
      if (support ? i > 2 : i < 3 || i > 7) continue;
      const period = support ? 1.65 : 3.6;
      const tick =
        t - (support ? (t >= 78 ? 78 : 36) : 16) - (support ? i : i - 3) * 0.47;
      if (tick < 0) continue;
      const n = Math.floor(tick / period),
        age = tick % period;
      // Two hits per boat before ignition. Other rounds strike the shoreline.
      const hit = !support && (i === 5 || i === 6) && n < 2;
      const boat = fleet[i === 5 ? 8 : 6].o;
      // Lock the map impact to the volley so panning cannot steer an airborne shell.
      const mapShot = support && !immersive;
      const impactTime = mapShot ? 36 + n * period + i * 0.47 + 1.32 : t;
      const px = hit
        ? boat.position.x
        : support
          ? t >= 78
            ? 215 + i * 11
            : Math.round(345 - 14 * (impactTime - 36)) + i * 7
          : tx + Math.sin(n * 7 + i) * 14;
      const pz = hit ? boat.position.z : beach(px) + 3;
      let b = project(
        px,
        pz,
        hit ? boat.position.y + 2 : (ground(px, pz) ?? 0) + 1,
      );
      if (support && immersive) {
        let score = Infinity;
        // Only shells whose impact is visible should end on screen.
        for (let lx = 140; lx < 432; lx += 4) {
          const lz = beach(lx) + 2,
            p = project(lx, lz, (ground(lx, lz) ?? 0) + 1);
          if (
            !p ||
            p[0] < w * 0.14 ||
            p[0] > w * 0.94 ||
            p[1] < h * 0.22 ||
            p[1] > h * 0.79
          )
            continue;
          const rank =
            Math.abs(lx - px) + 0.06 * Math.abs(p[0] - w * (0.48 + 0.15 * i));
          if (rank < score) {
            score = rank;
            b = p;
          }
        }
        if (score === Infinity) b = [w * 1.08, h * (0.48 + i * 0.1)];
      }
      const a =
        support && immersive
          ? [-10, h * (0.24 + i * 0.07)]
          : project(x, z, gun.position.y + 3);
      if (!a || !b) continue;
      const travel = support ? 1.32 : 1.08,
        u = Math.min(1, age / travel);
      // Orthographic views project the actual emplacement and the vertical rise.
      const high = mapShot ? project(x, z, gun.position.y + 43) : null;
      const arc = (v) =>
        mapShot
          ? [0, 1].map(
              (k) =>
                a[k] +
                (b[k] - a[k]) * v +
                4 * v * (1 - v) * ((high ?? a)[k] - a[k]),
            )
          : [
              a[0] + (b[0] - a[0]) * v,
              a[1] + (b[1] - a[1]) * v - 48 * v * (1 - v),
            ];
      g.save();
      if (age < travel || mapShot) {
        // Keep the last part of distant shots legible when the battery is off screen.
        const span = mapShot
          ? Math.min(
              0.64,
              (w * 0.43) / Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1])),
            )
          : 0.28;
        if (mapShot)
          g.globalAlpha = 1 - Math.max(0, age - travel) / (period - travel);
        g.beginPath();
        for (let j = 0; j <= 12; j++)
          g.lineTo(...arc(Math.max(0, u - span + (j * span) / 12)));
        const tail = arc(Math.max(0, u - span)),
          head = arc(u);
        const trail = g.createLinearGradient(...tail, ...head);
        trail.addColorStop(0, "rgba(249,175,78,0)");
        trail.addColorStop(0.45, "rgba(255,189,92,.17)");
        trail.addColorStop(0.85, "rgba(255,218,128,.68)");
        trail.addColorStop(1, "#fff4c9");
        if (mapShot) {
          trail.addColorStop(0.64, "rgba(255,200,96,.66)");
          g.shadowColor = "#4b240c";
          g.shadowBlur = 4;
          g.lineWidth = 4;
          g.strokeStyle = trail;
          g.stroke();
        }
        g.lineWidth = 1.8;
        g.strokeStyle = trail;
        g.shadowColor = "#eb9739";
        g.shadowBlur = 3;
        g.stroke();
        g.globalAlpha = 1;
      }
      const [cx, cy] = arc(u),
        f = Math.max(0, (age - travel) / 1.55),
        r = f ? 9 + f * 27 : 3;
      if (f < 0.36) {
        g.globalAlpha = 1 - f / 0.36;
        const glow = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        glow.addColorStop(0, "#fffde0");
        glow.addColorStop(0.3, "#ffbc3a");
        glow.addColorStop(1, "#fa490000");
        g.fillStyle = glow;
        g.fillRect(cx - r, cy - r, 2 * r, 2 * r);
      }
      if (f && f < 1)
        for (let j = 0; j < 7; j++) {
          const sx = cx + (Math.sin(j * 5) * 18 - 10) * f,
            sy = cy - f * (26 + j * 6),
            size = 6 + f * (12 + j);
          const smoke = g.createRadialGradient(sx, sy, 0, sx, sy, size);
          smoke.addColorStop(0, "#4a4038");
          smoke.addColorStop(1, "#80746700");
          g.globalAlpha = 0.7 * (1 - f);
          g.fillStyle = smoke;
          g.fillRect(sx - size, sy - size, size * 2, size * 2);
        }
      g.restore();
    }
  }
  return {
    support:live?createSupport(scene,posts,moving,ground):null,
    prepare,
    draw,
    dispose() {
      doc.getElementById("locator")?.remove();
      host.remove();
    },
  };
}
