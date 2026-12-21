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

export function createContextLayer({
  doc,
  scene,
  camera,
  renderer,
  starts,
  ring,
  ground,
  units,
  beach,
}) {
  const pad = doc.createElement("canvas"),
    g = pad.getContext("2d");
  pad.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:6";
  const host = doc.createElement("div");
  host.attachShadow({ mode: "open" }).append(pad);
  doc.body.append(host);
  const kinds = [105, 75, 57, 81, 60, 107];
  const guns = kinds.map(miniature);
  const entries = [];
  function assign(kind, name, x, z, size, unit = null) {
    const obj = guns[kinds.indexOf(kind)].clone();
    obj.name = name + " · " + kind;
    obj.scale.setScalar(size);
    obj.rotation.y = -1.1;
    scene.add(obj);
    entries.push({ obj, x, z, unit });
  }
  for (const [name, x, z] of [
    ["瓊林", 553, 320],
    ["沙美", 832, 32],
  ])
    assign(105, name + "（假設）", x, z, 3);
  assign(107, "砲14團／配屬201師", 212, 198, 1.8);
  assign(75, "第25軍", 880, 180, 1.8);
  assign(75, "第19軍", 551, 354, 1.7);
  for (const u of units) {
    const name = u.tag.el.textContent;
    if (u.enemy || !/(201師|118師|14師)/.test(name)) continue;
    assign(name.includes("201") ? 75 : 81, name, 14, 10, 1.45, u);
    assign(name.includes("14師") ? 60 : 57, name, -14, 11, 1.18, u);
  }
  // Reuse the scene renderer once to photograph each model for the map key.
  const portraits = [];
  const studio = new T.Scene(),
    lens = new T.OrthographicCamera(-3.4, 3.4, 2, -2, 0.1, 50);
  const key = new T.DirectionalLight(0xffedcd, 3);
  key.position.set(-4, 8, 5);
  studio.add(key, new T.HemisphereLight(0xffffff, 0xc5a881, 1.6));
  studio.background = new T.Color(0x102429);
  lens.position.set(-3, 3, 8);
  lens.lookAt(0, 1, 0);
  const old = renderer.getSize(new T.Vector2());
  renderer.setSize(300, 176, false);
  for (const gun of guns) {
    studio.add(gun);
    renderer.render(studio, lens);
    const pic = doc.createElement("canvas");
    pic.width = 300;
    pic.height = 176;
    pic.getContext("2d").drawImage(renderer.domElement, 0, 0, 300, 176);
    portraits.push(pic);
    studio.remove(gun);
  }
  renderer.setSize(old.x, old.y, false);
  const gold = "#ffdc95",
    blue = "#88d9ff",
    white = "#fff6dc";
  function line(points, c, dash = []) {
    g.beginPath();
    for (const [x, y] of points) g.lineTo(x, y);
    g.strokeStyle = c;
    g.lineWidth = 2;
    g.setLineDash(dash);
    g.stroke();
    g.setLineDash([]);
  }
  function dot(x, y, r, c) {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = c;
    g.fill();
  }
  function label(title, x, y, c = white, size = 16) {
    g.font = "600 " + size + "px system-ui";
    g.fillStyle = c;
    g.fillText(title, x, y);
  }
  function panel(w, h) {
    g.fillStyle = "rgba(8,24,29,.93)";
    g.fillRect(0, 0, w, h);
    g.fillStyle = gold;
    g.fillRect(0, 0, 3, h);
  }
  function map() {
    g.beginPath();
    for (const [lon, lat] of ring)
      g.lineTo(...xy((lon - 118.289) / 0.000149, (24.4841 - lat) / 0.0000912));
    g.fillStyle = "#53604b";
    g.fill();
    g.strokeStyle = "#bfba8d";
    g.lineWidth = 1;
    g.stroke();
  }
  const xy = (x, z) => [15 + (x + 80) * 0.226, 94 + z * 0.132];
  return {
    update(t, immersive, overview) {
      const w = pad.clientWidth,
        h = pad.clientHeight;
      if (pad.width !== w || pad.height !== h) {
        pad.width = w;
        pad.height = h;
      }
      g.clearRect(0, 0, w, h);
      const demo = t >= 37 && t < 47;
      for (const { obj, x, z, unit } of entries) {
        const a = x + (unit?.group.position.x || 0),
          b = z + (unit?.group.position.z || 0);
        obj.visible = unit
          ? unit.group.visible
          : obj.name.includes("假設")
            ? demo
            : t > 16 && t < 87;
        if (obj.visible) {
          const y = ground(a, b);
          if (!Number.isFinite(y)) obj.visible = false;
          else obj.position.set(a, y, b);
        }
      }
      const k = Math.min(1.3, w / 1120, h / 620);
      g.save();
      if (t < 15) {
        if (!immersive && (t < 8 || overview)) {
          const project = ([x, z]) => {
            const p = new T.Vector3(x, 2, z)
              .multiply(scene.scale)
              .project(camera);
            return [((1 + p.x) * w) / 2, ((1 - p.y) * h) / 2];
          };
          const target = [530, 225];
          for (const [i, a] of starts.entries()) {
            const bend = [
              [170, -215],
              [425, -214],
              [580, -520],
            ][i];
            line(
              [a, bend, [490 + i * 35, 114], target].map(project),
              gold,
              [7, 6],
            );
          }
          const [x, y] = project(target);
          dot(x, y, 4, gold);
          g.fillStyle = "#091820e8";
          g.fillRect(x + 6, y - 22, 127, 27);
          label("瓊林方向・假設", x + 12, y - 3, gold, 15);
        }
        g.translate(18 * k, h * 0.59);
        g.scale(k, k);
        panel(356, 85);
        label("東北風  ↙  西南", 14, 24, blue, 17);
        label("史載三路分區登陸，東路預定往瓊口、后沙。", 14, 49, white, 14);
        label("三路同赴瓊林為假設，地圖以金色虛線示意。", 14, 71, gold, 14);
      } else if (demo || (t >= 79 && t < 86)) {
        g.translate(16 * k, h * 0.255);
        g.scale(k, k);
        panel(336, 277);
        map();
        if (demo) {
          label("假設推演  /  105 公厘榴彈砲", 14, 25, gold);
          label("沙美、瓊林向灘頭船隻射擊，尚待查證。", 14, 48, white, 14);
          g.drawImage(
            portraits[0],
            12 + 4 * Math.exp(-((t - 37) % 1.5) * 8),
            166,
            156,
            92,
          );
          label("附件所列配屬", 177, 195, gold, 14);
          label("砲兵第14團", 177, 219);
          label("第18軍砲兵營", 177, 243);
          for (const [i, [name, x, z]] of [
            ["瓊林", 553, 320],
            ["沙美", 832, 32],
          ].entries()) {
            const [a, b] = xy(x, z),
              [c, d] = xy(245 + i * 145, beach(245 + i * 145) - 8);
            const phase = ((t - 37 + i * 1.24) % 3) / 3;
            dot(a, b, 4, blue);
            label(name, a + 6, b + 6, white, 14);
            const path = (u) => [
              a + (c - a) * u,
              b + (d - b) * u - 24 * Math.sin(u * Math.PI),
            ];
            line(
              Array.from({ length: 25 }, (_, j) => path(j / 24)),
              gold,
              [3, 5],
            );
            if (phase < 0.8) dot(...path(phase / 0.8), 3, gold);
            else dot(c, d, 3 + (phase - 0.8) * 28, "#ffad4c");
          }
          label("北岸船群", 16, 83, gold, 14);
        } else {
          label("10月25日黃昏  /  第十二兵團", 14, 26, gold);
          const [x, y] = xy(902, 875);
          dot(x, y, 5, blue);
          label("料羅灣", x - 66, y + 3);
          label("胡璉乘民裕輪抵灣，因風浪滯留海上。", 13, 246, white, 14);
          label("26 日清晨轉往水頭登岸。", 13, 265, white, 14);
        }
      } else {
        const info =
          t >= 17 && t < 23
            ? [2, "201 師／第18軍　57 公厘戰防砲"]
            : t >= 26 && t < 33
              ? [1, "201 師／第25、19軍　75 公厘山砲"]
              : t >= 61 && t < 67
                ? [5, "砲14團配屬201師　4.2 吋重迫擊砲"]
                : t >= 67 && t < 72
                  ? [3, "118 師　81 公厘迫擊砲"]
                  : t >= 72 && t < 77
                    ? [4, "14 師　60 公厘迫擊砲"]
                    : null;
        if (info) {
          g.translate(14 * k, h * 0.61);
          g.scale(k, k);
          panel(436, 92);
          g.drawImage(portraits[info[0]], 5, 3, 143, 84);
          label(info[1], 148, 37, white, 14);
          label(
            info[0] === 5
              ? "參戰者回憶・西埔頭煙幕支援"
              : "依附件配置・型式示意",
            148,
            65,
            gold,
            14,
          );
        }
      }
      g.restore();
    },
    dispose() {
      host.remove();
    },
  };
}
