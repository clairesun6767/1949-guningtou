import * as T from "three";
export function unitBadge(el, name) {
  const faction = name.match(/^([國共])\s+(.+)$/);
  el.textContent = name;
  if (!faction) return;
  const tile = el.ownerDocument.createElement("strong");
  tile.textContent = faction[1];
  el.dataset.side = faction[1];
  el.replaceChildren(tile, " " + faction[2]);
}

// Flight paths are sampled by both the airframe and released bombs, including when seeking.
export function createSorties(scene, air, hits, beach, height, smooth) {
  // One straight pass per aircraft. The two impact coordinates determine
  // ground speed and heading. Remaining coastal impacts are naval fire.
  const passes = [false, true].map((late) => {
    // The 26 October pass indicates air support only. The lone open-field impact is illustrative.
    const targets = late
      ? [
          [71.6, 262, 116],
          [71.4, 252, 103],
          [74, 156, 67],
          [75.1, 126, 46],
          hits.at(-1)[0] > 70 ? hits.at(-1) : [74, 157, 8],
          [77.6, 149, 32],
        ]
      : hits.filter(([at]) => at > 38 && at < 45);
    return air.map((_, i) => {
      const [a, b] = [targets[i], targets[i + 3]].map(
        ([at, x, z = beach(x) + 10]) => ({ at, x, z }),
      );
      const vx = (b.x - a.x) / (b.at - a.at),
        vz = (b.z - a.z) / (b.at - a.at);
      const duration = late ? (i === 1 ? 2 / 3 : 0.66) : 0.72;
      const low = (late && i === 0 ? 76 : 40) + i * 9;
      function pos(t) {
        const u = t - a.at;
        const y =
          low +
          26 * smooth((-duration - u) / 2.6) +
          38 * smooth((t - b.at + duration) / 2.8);
        return new T.Vector3(a.x + vx * u, y, a.z + vz * u);
      }
      return { pos, targets: [a, b], duration };
    });
  });
  const bombs = [
    ...passes[0],
    {
      ...passes[1][1],
      targets: hits
        .slice(-1)
        .filter(([at]) => at > 70)
        .map(([at, x, z]) => ({ at, x, z })),
    },
  ].flatMap(({ pos, targets, duration }) =>
    targets.map(({ at, x, z }) => {
      const start = at - duration - 1e-6,
        origin = pos(start),
        end = new T.Vector3(x, height(x, z) + 2, z);
      origin.y -= 1.5;
      const bomb = new T.Mesh(
        new T.CapsuleGeometry(0.5, 1.9, 4, 8),
        new T.MeshStandardMaterial({ color: 0x403b30 }),
      );
      bomb.visible = false;
      scene.add(bomb);
      return { at, start, origin, end, bomb };
    }),
  );
  return (s, day, night, late) => {
    air.forEach((o, i) => {
      o.visible = (day || night || late) && (!night || !i);
      if (!o.visible) return;
      const pos = night
        ? (t) => new T.Vector3(270 - (t - 63) * 27, 68, -6 + (t - 63) * 3)
        : passes[Number(late)][i].pos;
      o.position.copy(pos(s));
      const direction = pos(s + 0.05).sub(pos(s - 0.05));
      o.rotation.set(
        Math.atan2(direction.y, Math.hypot(direction.x, direction.z)),
        Math.atan2(-direction.x, -direction.z),
        0,
        "YXZ",
      );
      o.userData.prop.rotation.z = s * 27;
      o.scale.setScalar(0.8 * (night ? 0.92 : 0.78));
    });
    for (const { at, start, origin, end, bomb } of bombs) {
      bomb.visible = s >= start && s < at;
      if (!bomb.visible) continue;
      const t = (s - start) / (at - start);
      bomb.position.lerpVectors(origin, end, t);
      bomb.position.y = origin.y + (end.y - origin.y) * t * t;
      const velocity = end.clone().sub(origin);
      velocity.y *= 2 * t;
      bomb.quaternion.setFromUnitVectors(
        new T.Vector3(0, -1, 0),
        velocity.normalize(),
      );
    }
  };
}
