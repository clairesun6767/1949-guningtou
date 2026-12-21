import * as T from "three";

// Both Tripo infantry meshes are A-poses facing +X. Bind in a common
// 1-unit, feet-at-zero space so the replay can clone independent skeletons.
export function bindInfantry(source, enemy) {
  source.updateMatrixWorld(true);
  let body;
  source.traverse((o) => {
    if (o.isMesh) body = o;
  });
  const geo = body.geometry
    .applyMatrix4(body.matrixWorld)
    .rotateY(-Math.PI / 2);
  geo.computeBoundingBox();
  const box = geo.boundingBox,
    c = box.getCenter(new T.Vector3()),
    h = box.max.y - box.min.y;
  geo.translate(-c.x, -box.min.y, -c.z).scale(1 / h, 1 / h, 1 / h);
  const mat = body.material;
  const uniform = new T.Color(enemy ? 0xd2b48c : 0xcdc9a5).multiplyScalar(0.86);
  mat.color.set(0xffffff);
  mat.emissive.setHex(0);
  mat.emissiveIntensity = 0;
  mat.roughness = 0.93;
  mat.metalness = 0;
  mat.customProgramCacheKey = () => (enemy ? "pla-cloth" : "roc-cloth");
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.fabricTone = { value: uniform };
    shader.fragmentShader =
      "uniform vec3 fabricTone;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\nfloat k=dot(diffuseColor.rgb,vec3(.299,.587,.114));float cloth=smoothstep(.16,.29,vBodyHeight)*(1.-smoothstep(.76,.82,vBodyHeight));diffuseColor.rgb=mix(diffuseColor.rgb,fabricTone*clamp(pow(max(k,.001)/.22,.62),.25,1.24),cloth);",
      );
    shader.vertexShader =
      "varying float vBodyHeight;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvBodyHeight=position.y;",
      );
    shader.fragmentShader =
      "varying float vBodyHeight;\n" + shader.fragmentShader;
  };
  const mesh = new T.SkinnedMesh(geo, mat),
    bones = [];
  function joint(name, parent, x, y, z = 0) {
    const bone = new T.Bone();
    bone.name = name;
    bone.position.set(x, y, z);
    parent.add(bone);
    bones.push(bone);
    return bone;
  }
  const hips = joint("hips", mesh, 0, 0.48),
    chest = joint("chest", hips, 0, 0.08);
  joint("neck", chest, 0, 0.275);
  for (const side of [-1, 1]) {
    const thigh = joint("thigh" + side, hips, side * 0.074, -0.012);
    joint("knee" + side, thigh, 0, -0.228);
    const arm = joint("arm" + side, chest, side * 0.111, 0.218);
    joint("elbow" + side, arm, side * 0.088, -0.135);
  }
  const pos = geo.attributes.position,
    indices = [],
    weights = [];
  const blend = (x, a, b) => T.MathUtils.smoothstep(x, a, b);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      side = x < 0 ? 3 : 7;
    const tip = blend(Math.abs(x), 0.178, 0.222) * (1 - blend(y, 0.49, 0.58));
    if (tip > 0) {
      pos.setX(i, x + (Math.sign(x) * 0.28 - x) * 0.16 * tip);
      pos.setZ(i, pos.getZ(i) * (1 - 0.22 * tip));
    }
    const arms =
      Math.max(
        tip,
        blend(
          Math.abs(x),
          0.115 + (0.78 - y) * 0.17,
          0.155 + (0.78 - y) * 0.17,
        ),
      ) *
      blend(y, 0.31, 0.37) *
      (1 - blend(y, 0.76, 0.833));
    const elbow = 1 - blend(y, 0.605, 0.69);
    if (arms > 0) {
      indices.push(side + 2, side + 3, 1, 0);
      weights.push(arms * (1 - elbow), arms * elbow, 1 - arms, 0);
    } else if (y < 0.51) {
      const leg = 1 - blend(y, 0.41, 0.51),
        knee = 1 - blend(y, 0.196, 0.286);
      indices.push(side, side + 1, 0, 0);
      weights.push(leg * (1 - knee), leg * knee, 1 - leg, 0);
    } else {
      const neck = blend(y, 0.8, 0.86),
        spine = blend(y, 0.51, 0.62);
      indices.push(0, 1, 2, 0);
      weights.push(1 - spine, spine - neck, neck, 0);
    }
  }
  geo.setAttribute("skinIndex", new T.Uint16BufferAttribute(indices, 4));
  geo.setAttribute("skinWeight", new T.Float32BufferAttribute(weights, 4));
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled = false;
  const root = new T.Group();
  root.add(mesh);
  return root;
}

export function pose(unit, t, walk, enemy, index, running) {
  const b = unit.children[0].children[0].skeleton.bones;
  const run = running ? walk : 0;
  const phase = t * (running ? 15.5 : 9.7) + index * 2.23,
    stride = Math.sin(phase) * walk;
  const surrender = enemy && t >= 83;
  b[0].position.y = 0.48 + Math.abs(stride) * (0.024 + 0.044 * run);
  b[1].rotation.set(
    0.1 * walk + 0.19 * run + 0.025 * Math.sin(t * 3 + index),
    stride * 0.115,
    0,
  );
  b[2].rotation.y = 0.105 * Math.sin(t * 1.6 + index);
  for (const side of [-1, 1]) {
    const n = side < 0 ? 3 : 7;
    b[n].rotation.x =
      side * stride * (0.53 + 0.48 * run) - 0.11 * walk - 0.18 * run;
    b[n + 1].rotation.x =
      (0.58 + 0.85 * run) * walk * Math.max(0, side * Math.cos(phase));
    b[n + 2].rotation.set(
      surrender ? -0.35 : -0.72 - side * stride * 0.15,
      0,
      side * (surrender ? 1.78 : -0.53),
    );
    b[n + 3].rotation.set(
      surrender ? -0.12 : -0.88 + 0.12 * walk,
      0,
      surrender ? side * 0.43 : -side * 0.69,
    );
  }
}

// Rebuild the constraints from the route at every seek. Tanks are fixed
// obstacles, infantry share the correction and retain their squad labels.
const scatter = [
  [-12, -4],
  [-4, -9],
  [5, -12],
  [11, -5],
  [-3, 0],
  [6, 3],
  [-10, 6],
  [-1, 10],
  [10, 12],
];
export function separate(
  moving,
  tanks,
  height,
  houses = [],
  time = 0,
  lakeDistance = () => 100,
) {
  function keepDry(a) {
    for (let i = 0; i < 6; i++) {
      const { x, z } = a,
        d = lakeDistance(x, z);
      if (d >= 3) return;
      const dx = lakeDistance(x + 0.1, z) - lakeDistance(x - 0.1, z),
        dz = lakeDistance(x, z + 0.1) - lakeDistance(x, z - 0.1);
      const length = Math.hypot(dx, dz);
      a.x += (3.2 - d) * (length ? dx / length : 1);
      a.z += (3.2 - d) * (length ? dz / length : 0);
    }
  }
  const list = houses.slice();
  for (const tank of tanks)
    if (tank.visible)
      list.push({ x: tank.position.x, z: tank.position.z, r: 6.63 });
  for (const { group, paths } of moving)
    if (group.visible) {
      const k = group.scale.x;
      group.children.forEach((o, j) => {
        const [a, b] = scatter[j % 9],
          side = j < 9 ? 1 : -1;
        const path = paths.find((p) => p.start <= time && p.end >= time);
        const phase = path ? (time - path.start) / (path.end - path.start) : 0;
        const movingNow = path && path.c.getLength() > 2;
        const flank = movingNow ? Math.sin(Math.PI * phase) : 0;
        const u = T.MathUtils.smoothstep(time, 79, 83);
        const angle = group.userData.heading;
        const onRoad = group.userData.cordon === 1 && time < 63;
        const spread = (13 + a * 0.88 + flank * (onRoad ? 4 : 22)) * side,
          depth = b * 2.58 + 6 * Math.sin(j * 1.71);
        let x =
            group.position.x +
            k * (spread * Math.cos(angle) - depth * Math.sin(angle)),
          z =
            group.position.z +
            k * (spread * Math.sin(angle) + depth * Math.cos(angle));
        if (movingNow && flank > 0.001) {
          const v = path.c.getTangentAt(phase),
            q = flank * flank;
          x = T.MathUtils.lerp(
            x,
            group.position.x + k * (v.z * spread + v.x * depth),
            q,
          );
          z = T.MathUtils.lerp(
            z,
            group.position.z + k * (-v.x * spread + v.z * depth),
            q,
          );
        }
        if (group.userData.cordon) {
          const close = T.MathUtils.smoothstep(time, 83, 85.8),
            theta = (j % 9) * 0.205 - 0.27,
            r = j < 9 ? 12.8 : 16.8;
          x = T.MathUtils.lerp(
            x,
            group.position.x + group.userData.cordon * r * Math.cos(theta),
            close,
          );
          z = T.MathUtils.lerp(
            z,
            group.position.z + r * Math.sin(theta),
            close,
          );
        } else if (u > 0) {
          x = T.MathUtils.lerp(x, group.position.x + side * (4 + 0.35 * a), u);
          z = T.MathUtils.lerp(z, group.position.z + 0.42 * b, u);
        }
        const aMan = { o, group, x, z, r: (4.35 - 0.88 * u) * k };
        if (x < 185 && z < 120) {
          const origin = group.position,
            steps = Math.ceil(Math.hypot(x - origin.x, z - origin.z));
          for (let n = 1; n <= steps; n++) {
            const u = n / steps,
              px = origin.x + (x - origin.x) * u,
              pz = origin.z + (z - origin.z) * u;
            if (lakeDistance(px, pz) < 3) {
              aMan.x = px;
              aMan.z = pz;
              break;
            }
          }
          keepDry(aMan);
        }
        list.push(aMan);
      });
    }
  for (let pass = 0; pass < 24; pass++) {
    let worst = 0;
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.o) continue;
      for (let j = 0; j < i; j++) {
        const b = list[j];
        let dx = a.x - b.x,
          dz = a.z - b.z,
          d = Math.hypot(dx, dz);
        const gap = a.r + b.r - d;
        if (gap <= 0) continue;
        worst = Math.max(gap, worst);
        if (d < 1e-6) {
          dx = 1;
          dz = 0;
          d = 1;
        }
        const step = (gap * (b.o ? 0.5 : 1)) / d;
        a.x += dx * step;
        a.z += dz * step;
        if (b.o) {
          b.x -= dx * step;
          b.z -= dz * step;
        }
      }
    }
    for (const a of list) if (a.o) keepDry(a);
    if (worst < 0.015) break;
  }
  for (const { o, group, x, z } of list)
    if (o) {
      const k = group.scale.x;
      o.position.set(
        (x - group.position.x) / k,
        (height(x, z) + 0.55 - group.position.y) / k,
        (z - group.position.z) / k,
      );
    }
}
