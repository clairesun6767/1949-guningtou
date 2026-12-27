export function whiteFlag(T, pole, maps) {
  const fabric = new T.PlaneGeometry(17, 10, 44, 22);
  const weave = new Uint8Array(64 * 64 * 4);
  for (let i = 0; i < 4096; i++) {
    const value =
      202 +
      (((i % 64) + Math.floor(i / 64)) % 2) * 34 +
      Math.floor(17 * Math.sin(i * 381));
    weave.set([value, value, value, 255], i * 4);
  }
  const thread = new T.DataTexture(weave, 64, 64);
  maps.push(thread);
  thread.wrapS = thread.wrapT = T.RepeatWrapping;
  thread.repeat.set(3, 2);
  thread.magFilter = T.LinearFilter;
  thread.minFilter = T.LinearMipmapLinearFilter;
  thread.generateMipmaps = true;
  thread.needsUpdate = true;
  const cloth = new T.Mesh(
    fabric,
    new T.MeshPhysicalMaterial({
      map: thread,
      bumpMap: thread,
      bumpScale: 0.022,
      color: 0xfffbef,
      roughness: 0.95,
      sheen: 0.65,
      sheenColor: 0xffffff,
      emissive: 0x6d6b64,
      side: T.DoubleSide,
    }),
  );
  pole.add(cloth);
  cloth.frustumCulled = false;
  const { position: p, uv } = fabric.attributes;
  return (time) => {
    const t = time * 4.6;
    for (let i = 0; i < p.count; i++) {
      const u = uv.getX(i),
        v = uv.getY(i),
        phase = 8 * u - t + v * 0.83;
      const fold =
        Math.sin(phase) + 0.37 * Math.sin(2.37 * phase + v * 2 + t * 0.45);
      const slack = u * (1.65 + 0.65 * Math.cos(t * 0.48));
      p.setXYZ(
        i,
        0.38 + u * (15.8 + 0.5 * Math.cos(phase)),
        20 +
          10 * v -
          slack +
          u * (0.52 * Math.sin(phase + 1) + 0.19 * Math.cos(19 * u - 2 * t)),
        u * (2.25 * fold + 0.68 * Math.sin(3 * v + u * 22 - t * 1.4)) +
          0.23 * Math.sin(11 * v),
      );
    }
    p.needsUpdate = true;
    fabric.computeVertexNormals();
  };
}

// Ballistic droplets, in boat-local coordinates. Use a single instanced draw.
export function bowSpray(T, scene) {
  const spray = new T.InstancedMesh(
    new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({
      color: 0xe0faff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    }),
    16 * 128,
  );
  scene.add(spray);
  spray.frustumCulled = false;
  const dot = new T.Object3D();
  return {
    reset() {
      spray.count = 0;
    },
    emit(o, k, length, t, seed) {
      const a = o.rotation.y,
        c = Math.cos(a),
        s = Math.sin(a);
      for (let j = 0; j < 128; j++) {
        const side = j % 2 ? 1 : -1;
        const rand = (n) => {
          const x = Math.sin(j * 178.81 + n * 19.14 + seed * 487.2) * 43613.14;
          return x - Math.floor(x);
        };
        const r = rand(1);
        const age = (t * (1.55 + r * 0.95) + rand(2)) % 1;
        const forward =
          length * (1.02 - 0.45 * rand(3)) - age * (5 + rand(4) * 6);
        const lateral =
          side *
          (length * (0.14 + 0.19 * rand(5)) + (1.25 + 3 * rand(6)) * age);
        const arc = 4 * age * (1 - age) * (0.15 + 0.9 * r * r);
        dot.position.set(
          o.position.x + k * (forward * s + lateral * c),
          (o.userData.waterY || 0) + 0.42 + (arc * k) / scene.scale.y,
          o.position.z + k * (forward * c - lateral * s),
        );
        const size = k * (0.042 + 0.078 * rand(7)) * (1 - age * 0.78);
        dot.scale.set(
          size,
          (size * (1 + Math.abs(age - 0.5) * 2)) / scene.scale.y,
          size,
        );
        dot.rotation.set(0, a, side * (age - 0.5) * 2);
        dot.updateMatrix();
        spray.setMatrixAt(spray.count++, dot.matrix);
      }
    },
    finish() {
      spray.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      spray.dispose();
    },
  };
}

// Solve two arm segments in the soldier's own coordinate space, including
// the spine animation, so both hands follow the stock during recoil.
export function grip(T, man, rifle, carry = false) {
  const model = man.userData.variants?.[man.userData.model];
  if (!model) return;
  const bones = model.children[0].children[0].skeleton.bones;
  for (const side of [-1, 1]) {
    const arm = bones[side < 0 ? 5 : 9],
      elbow = arm.children[0];
    const rail = carry ? (side < 0 ? 0.6 : -1.65) : side < 0 ? -1.95 : -0.42;
    const goal = new T.Vector3(0, -0.055, rail)
      .applyQuaternion(rifle.quaternion)
      .add(rifle.position)
      .multiplyScalar(1 / 11);
    const chest = bones[1],
      hips = bones[0];
    goal
      .sub(hips.position)
      .sub(chest.position)
      .applyQuaternion(chest.quaternion.clone().invert())
      .sub(arm.position);
    const palm = new T.Vector3(side * 0.09, -0.162, 0.002);
    const a = elbow.position.length(),
      b = palm.length();
    const d = Math.max(0.01, Math.min(a + b - 0.001, goal.length()));
    const along = (a * a - b * b + d * d) / (2 * d);
    const axis = goal.normalize();
    const bend = new T.Vector3(side * 0.48, -1, -0.12);
    bend.addScaledVector(axis, -bend.dot(axis)).normalize();
    const mid = axis
      .clone()
      .multiplyScalar(along)
      .addScaledVector(bend, Math.sqrt(Math.max(0, a * a - along * along)));
    arm.quaternion.setFromUnitVectors(
      elbow.position.clone().normalize(),
      mid.clone().normalize(),
    );
    const hand = axis
      .multiplyScalar(d)
      .sub(mid)
      .applyQuaternion(arm.quaternion.clone().invert());
    elbow.quaternion.setFromUnitVectors(palm.normalize(), hand.normalize());
  }
}

export function rifleFire(T, scene, moving, shoreGuard) {
  return (t, fx, elapsed=t, boarding=[]) => {
    let active = false;
    moving.forEach(({ group, enemy }, i) => {
      let target = null,
        best = Infinity;
      if (group.visible)
        for (const other of moving) {
          if (other.enemy === enemy || !other.group.visible) continue;
          const dist = group.position.distanceTo(other.group.position);
          if (dist < best) {
            best = dist;
            target = other.group;
          }
        }
      const defending = group===shoreGuard && t>=67 && t<70;
      group.children.forEach((man, j) => {
        if (!group.visible) return;
        if (defending) target=boarding[j%3].group;
        const rifle = man.children[7];
        rifle.visible = !enemy || t < 83;
        if (!rifle.visible) return;
        const origin = man.position
          .clone()
          .multiplyScalar(group.scale.x)
          .add(group.position);
        const aim = target?.children[j % target.children.length].position
          .clone()
          .multiplyScalar(target.scale.x)
          .add(target.position);
        if (aim) aim.y += target.scale.x * target.children[0].scale.x * 6.25;
        const range = aim?.distanceTo(origin) || 0;
        const facing = range > 0.01,
          firing = facing && range > (defending ? 2 : 10) && range < 95 && t < 83;
        const age = (elapsed*(defending?1.75:1) + 1.37*i + .47*j) % (1.02 + .087*((i+3*j)%5));
        const kick = firing ? Math.max(0, 1 - age / 0.21) ** 2 : 0;
        const lift = (firing ? 7.85 : 6.83) - (j%3===1 ? 1.12 : j%3===2 && !firing ? .52 : 0);
        const tip = rifle.userData.tip || 3.92;
        rifle.position.set(
          facing ? -0.55 : -0.32,
          lift + 0.09 * Math.sin(t * 5 + j),
          firing ? 3.53 - 0.38 * kick : facing ? 3.17 : 2.02,
        );
        if (facing)
          man.rotation.y = Math.atan2(aim.x - origin.x, aim.z - origin.z);
        const angle = firing
          ? Math.atan2(
              aim.y - origin.y - lift * group.scale.x * man.scale.x,
              range,
            )
          : -0.12;
        rifle.rotation.set(-angle - 0.075 * kick, facing ? 0 : -1.16, 0, "YXZ");
        grip(T, man, rifle, !facing);
        if (!firing || age > 0.56) return;
        const p = new T.Vector3(0, 0.14, tip)
          .applyQuaternion(rifle.quaternion)
          .add(rifle.position)
          .applyQuaternion(man.quaternion)
          .multiplyScalar(group.scale.x * man.scale.x)
          .add(origin);
        active = true;
        if (age < .16) {
          if(defending){
            const tipPos=p.clone().lerp(aim,age/.16);
            fx.puff(tipPos.x,tipPos.y,tipPos.z,.32,.22,0xffda85,.9,true);
          }
          const intensity = 1 - (age/.16)**2;
          fx.puff(
            p.x,
            p.y,
            p.z,
            2.45 * Math.sqrt(intensity),
            1.72 * Math.sqrt(intensity),
            0xffbb49,
            intensity,
            true,
          );
          fx.puff(p.x, p.y, p.z, 1.36, 1.03, 0xfff9df, intensity*1.5, true);
        }
      });
    });
    return active;
  };
}
