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
  const style = doc.createElement("style");
  style.textContent =
    ".island-shot .pin,.island-shot #fieldLabels{display:none!important}";
  doc.head.append(style);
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
    gun.scale.setScalar(i < 3 ? 3 : 1.48);
    gun.rotation.y = Math.atan2(tz - z, x - tx);
    scene.add(gun);
    return { name, gun, x, z, tx, tz };
  });
  function prepare(t) {
    ship.visible = t >= 79.8 && t < 96;
    for (const { gun, x, z } of posts)
      gun.position.set(x, ground(x, z) ?? 0, z);
  }
  function draw(t, cam, immersive, overview, pan) {
    const w = doc.body.clientWidth,
      h = doc.defaultView.innerHeight,
      d = Math.min(2, doc.defaultView.devicePixelRatio);
    const wide = pan > 0.72;
    doc.body.classList.toggle("island-shot", wide);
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
      g.save();
      g.strokeStyle = gold;
      g.lineWidth = 1.8;
      g.shadowColor = "#131311";
      g.shadowBlur = 3;
      g.setLineDash([7, 6]);
      if (immersive) {
        const b = fleet[7].o.position;
        const a = project(b.x, b.z, 2),
          end = project(530, 225);
        const crossing = t >= 10.5;
        const x = crossing
            ? w * 0.68
            : a
              ? T.MathUtils.clamp(a[0], w * 0.23, w * 0.77)
              : w * 0.5,
          y = crossing
            ? h * 0.68
            : a
              ? T.MathUtils.clamp(a[1], h * 0.48, h * 0.8)
              : h * 0.72;
        const ex = crossing
            ? w * 0.92
            : end
              ? T.MathUtils.clamp(end[0], w * 0.07, w * 0.93)
              : w * 0.86,
          ey = crossing
            ? h * 0.4
            : end
              ? T.MathUtils.clamp(end[1], h * 0.26, h * 0.49)
              : h * 0.4;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(ex, ey);
        g.stroke();
        label("原定航道往瓊林", (x + ex) / 2, (y + ey) / 2 - 10);
      } else if (t < 9 || overview) {
        for (const [i, a] of starts.entries()) {
          const points = [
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
          for (const pt of points) {
            const p = project(...pt);
            if (p) g.lineTo(...p);
          }
          g.stroke();
        }
        const p = project(530, 130);
        if (p) label("原定航道往瓊林", p[0] - 50, p[1] - 30);
      }
      g.setLineDash([]);
      g.translate(
        w * (immersive ? (t >= 10.5 ? 0.48 : 0.128) : 0.16),
        h * (immersive ? (t >= 10.5 ? 0.61 : 0.455) : 0.59),
      );
      for (let j = -1; j <= 1; j++) {
        g.beginPath();
        g.moveTo(18 - j * 4, j * 7);
        g.lineTo(-14 + Math.abs(j) * 6, j * 7);
        g.bezierCurveTo(-23, j * 7, -20, j * 7 - 8, -15, j * 7 - 5);
        g.stroke();
      }
      label("東北季風影響偏離航道", 0, 31);
      g.restore();
    }
    if (!wide && (t < 16 || t > 36)) return;
    for (const [i, { gun, x, z, tx, tz, name }] of posts.entries()) {
      if (wide ? i > 2 || (i === 2 && !ship.visible) : i < 3 || i > 7) continue;
      const a = project(x, z, gun.position.y + 3),
        b = project(tx, tz, 2);
      if (!a || !b) continue;
      if (wide) label(name, a[0], a[1] + 17);
      const progress = (t * 0.51 + i * 0.37) % 1,
        u = Math.min(1, progress / 0.71);
      function arc(v) {
        return [
          a[0] + (b[0] - a[0]) * v,
          a[1] + (b[1] - a[1]) * v - (wide ? h * 0.44 : 36) * v * (1 - v),
        ];
      }
      g.save();
      g.beginPath();
      for (let j = 0; j <= 32; j++) g.lineTo(...arc((u * j) / 32));
      g.lineWidth = wide ? 1.7 : 1;
      g.shadowColor = "#81451d";
      g.shadowBlur = 3;
      g.strokeStyle = gold;
      g.globalAlpha = (wide ? 1 : 0.44) * (1 - u * 0.5);
      g.stroke();
      const [px, py] = arc(u);
      const f = Math.max(0, (progress - 0.71) / 0.29),
        r = f ? (wide ? 10 : 5) + f * 21 : 3;
      g.globalAlpha = 1 - f;
      const halo = g.createRadialGradient(px, py, 0, px, py, r);
      halo.addColorStop(0, "#fffde0");
      halo.addColorStop(0.3, "#ffbc3a");
      halo.addColorStop(1, "#fa490000");
      g.fillStyle = halo;
      g.fillRect(px - r, py - r, 2 * r, 2 * r);
      if (f)
        for (let j = 0; j < 6; j++) {
          g.fillStyle = "#433d3966";
          g.beginPath();
          g.arc(
            px + Math.sin(j * 5) * 12 * f,
            py - f * (20 + j * 5),
            f * (6 + j),
            0,
            7,
          );
          g.fill();
        }
      g.restore();
    }
    if (wide) {
      const p = project(221, beach(221));
      if (p) label("古寧頭", p[0] - 42, p[1] - 18, "#fff");
      const s = project(843, 916, 20);
      if (ship.visible && s)
        label("民裕輪 · 第12兵團", s[0] + 105, s[1], "#fff");
    }
  }
  return {
    prepare,
    draw,
    dispose() {
      host.remove();
      style.remove();
      doc.body.classList.remove("island-shot");
    },
  };
}
