export const boatHits = [
  44.35, 43.87, 43.2, 42.59, 42.05, 41.9, 41.17, 40.28, 39.42, 38.66, 40.9,
  40.43, 39.75, 39.04, 38.6,
];
// Cache the actual rendered terrain triangles near the final coastal positions.
// The elevation grid alone misses the raised beach where the two meshes meet.
export function shoreSurface(T, base, meshes, cliff, height) {
  const cells = new Map(),
    v = new T.Vector3();
  base.updateMatrixWorld(true);
  const inverse = base.parent.matrixWorld.clone().invert();
  for (const mesh of meshes) {
    const m = inverse.clone().multiply(mesh.matrixWorld);
    const {
      index,
      attributes: { position },
    } = mesh.geometry;
    const points = new Map();
    function read(i) {
      const j = index ? index.getX(i) : i;
      if (!points.has(j))
        points.set(
          j,
          v.fromBufferAttribute(position, j).applyMatrix4(m).clone(),
        );
      return points.get(j);
    }
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const a = read(i),
        b = read(i + 1),
        c = read(i + 2);
      const left = Math.min(a.x, b.x, c.x),
        right = Math.max(a.x, b.x, c.x);
      const near = Math.min(a.z, b.z, c.z),
        far = Math.max(a.z, b.z, c.z);
      if (left > 1550 || right < -640 || near > 1300 || far < -1510) continue;
      const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
      if (Math.abs(det) < 1e-8) continue;
      for (let x = Math.floor(left / 8); x <= Math.floor(right / 8); x++)
        for (let z = Math.floor(near / 8); z <= Math.floor(far / 8); z++) {
          const key = x * 10000 + z;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push({ a, b, c, det });
        }
    }
  }
  function ground(x, z) {
    const bucket = cells.get(Math.floor(x / 8) * 10000 + Math.floor(z / 8));
    let y = -Infinity;
    for (const { a, b, c, det } of bucket || []) {
      const u = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det;
      const w = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
      if (u >= 0 && w >= 0 && u + w <= 1)
        y = Math.max(y, u * a.y + w * b.y + (1 - u - w) * c.y);
    }
    return y;
  }
  const footing = (x, z) =>
    Math.abs(x - cliff[0]) < 78 && Math.abs(z - cliff[1]) < 39
      ? Math.max(0.35, ground(x, z))
      : Math.max(
          0.35,
          height(x, z),
          ground(x, z),
          ground(x - 1, z),
          ground(x + 1, z),
          ground(x, z - 1),
          ground(x, z + 1),
        );
  footing.surface = ground;
  return footing;
}

export function navalAction(T, scene, ship, fleet, tracer) {
  const guns = [];
  for (const z of [-19, 18]) {
    const mount = new T.Group();
    mount.position.set(2.2, 5.45, z);
    const shield = new T.Mesh(
      new T.BoxGeometry(3.2, 2.5, 3.4),
      new T.MeshStandardMaterial({ color: 0x657377 }),
    );
    const tube = new T.Mesh(
      new T.CylinderGeometry(0.29, 0.4, 5.6, 10),
      new T.MeshStandardMaterial({ color: 0x303b3f }),
    );
    tube.rotation.x = Math.PI / 2;
    tube.position.z = 2.8;
    mount.add(shield, tube);
    ship.add(mount);
    guns.push(mount);
  }
  const debris = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ color: 0xffffff }),
    fleet.length * 52,
  );
  scene.add(debris);
  debris.frustumCulled = false;
  const piece = new T.Object3D(),
    color = new T.Color();
  const wreck = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }),
    fleet.length * 23,
  );
  wreck.frustumCulled = false;
  scene.add(wreck);
  const times = boatHits;
  const axis = new T.Vector3(0, 0, 1);
  const tmp = new T.Vector3();
  let sounded = -1,
    blasted = -1;
  return {
    draw(t, fx, sound) {
      tracer.visible = false;
      debris.count = 0;
      wreck.count = 0;
      for (let i = 0; i < fleet.length; i++)
        if (t >= times[i] + 0.45) {
          const centre = fleet[i].o.userData.beached;
          if (!centre) continue;
          for (let n = 0; n < 23; n++) {
            const a = n * 2.4 + i * 8,
              d = 1 + (n % 7) * 0.76;
            piece.position.set(
              centre.x + d * Math.cos(a),
              0.52 + 0.27 * Math.sin(n * 12),
              centre.z + 4.2 + d * 0.43 * Math.sin(a),
            );
            piece.rotation.set(
              0.12 * Math.cos(a),
              n < 7 ? 0.37 + i * 0.3 : a,
              n < 7 ? 0.22 : 0.08,
            );
            piece.scale
              .set(0.33 + 0.28 * (n % 3), 0.33, n < 7 ? 5.4 : 1 + (n % 4))
              .multiplyScalar(0.58 * 0.6);
            piece.updateMatrix();
            wreck.setMatrixAt(wreck.count, piece.matrix);
            wreck.setColorAt(
              wreck.count++,
              color.setHex([0x56351f, 0x2b2117, 0x805332][n % 3]),
            );
          }
        }
      wreck.instanceMatrix.needsUpdate = true;
      if (wreck.instanceColor) wreck.instanceColor.needsUpdate = true;
      for (let i = 0; i < fleet.length; i++) {
        const o = fleet[i].o;
        const at = t >= 63 ? 68.35 + i * 0.43 : times[i];
        const age = t - at;
        if (!o.visible || age < 0) continue;
        o.visible = false;
        if (age > 4) continue;
        if (age < 0.26 && blasted !== at) {
          sound(false);
          blasted = at;
        }
        const center = o.position;
        fx.ignite(center, age, t >= 63 ? 0.52 : 0.82, i);
        for (let j = 0; j < 52; j++) {
          const phi = j * 2.39996 + i * 7.43;
          const r = (j * 0.61803 + i * 0.17) % 1;
          const speed = (6 + 16 * r) * (t >= 63 ? 0.3 : 1),
            vy = (9 + ((j * 13) % 26) + r * 12) * (t >= 63 ? 0.42 : 1);
          const flight = vy / 20,
            u = Math.min(age, flight);
          const h = age > flight ? 0.2 : 1 + vy * u - 20 * u * u;
          const d = 2 + speed * u;
          piece.position.set(
            center.x + Math.cos(phi) * d,
            h,
            center.z + Math.sin(phi) * d,
          );
          piece.rotation.set(phi + u * 9, phi * 2 - u * 5, u * 7);
          piece.scale
            .set(0.22 + r * 0.62, 0.16 + r * 0.28, 1.3 + r * 4.8)
            .multiplyScalar(0.11 * (t >= 63 ? 1 : 0.6) * Math.min(1, 4 - age));
          piece.updateMatrix();
          debris.setMatrixAt(debris.count, piece.matrix);
          debris.setColorAt(
            debris.count++,
            color.setHex(
              [0x43210f, 0xa87545, 0x281c12, 0x81402a, 0xd3b984][j % 5],
            ),
          );
          if (j % 5 === 0 && age > flight && age < flight + 0.3)
            fx.puff(
              piece.position.x,
              1,
              piece.position.z,
              3,
              5,
              0xc5e8ee,
              0.72,
            );
        }
      }
      debris.instanceMatrix.needsUpdate = true;
      if (debris.instanceColor) debris.instanceColor.needsUpdate = true;
      if (!ship.visible) return;
      const index = t < 38.9 ? 9 : t < 40.6 ? 7 : 5;
      const dt = t - times[index] + 0.86;
      const end = fleet[index].o.position.clone();
      end.y += 3;
      for (const mount of guns) {
        const local = end
          .clone()
          .sub(ship.position)
          .applyQuaternion(ship.quaternion.clone().invert())
          .divideScalar(ship.scale.x)
          .sub(mount.position);
        local.y += 60;
        mount.quaternion.setFromUnitVectors(axis, local.normalize());
      }
      if (dt < 0 || dt > 0.86) return;
      const gun = guns[index % 2];
      const start = tmp
        .set(0, 0, 5.6)
        .applyQuaternion(gun.quaternion)
        .add(gun.position)
        .multiplyScalar(ship.scale.x)
        .applyQuaternion(ship.quaternion)
        .add(ship.position);
      if (dt < 0.2 && sounded !== index) {
        sound(true);
        sounded = index;
      }
      fx.sparks(start, dt, 1.25);
      if (dt < 0.22)
        fx.puff(
          start.x,
          start.y,
          start.z,
          12,
          9,
          0xffbd63,
          1 - dt / 0.22,
          true,
        );
      fx.puff(
        start.x - 6 * dt,
        start.y + 6 * dt,
        start.z,
        5 + dt * 15,
        5 + dt * 9,
        0xc5c1b9,
        0.78 * (1 - dt),
      );
      const u = dt / 0.86;
      tracer.visible = true;
      tracer.position.lerpVectors(start, end, u);
      tracer.position.y += 60 * u * (1 - u);
      const ray = end.sub(start);
      ray.y += 60 * (1 - 2 * u);
      tracer.quaternion.setFromUnitVectors(axis, ray.normalize());
    },
    dispose() {
      debris.dispose();
    },
  };
}
