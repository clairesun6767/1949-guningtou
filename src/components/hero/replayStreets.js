// Replay coordinates are east/south. Index nearby segments once per scene.
export function streetIndex() {
  const cells = new Map();
  const key = (x, z) => Math.floor(x / 12) * 10000 + Math.floor(z / 12);
  function add(line, width) {
    for (let i = 1; i < line.length; i++) {
      const [x, z] = line[i - 1],
        dx = line[i][0] - x,
        dz = line[i][1] - z;
      const length = Math.hypot(dx, dz);
      if (!length) continue;
      const segment = { x, z, dx, dz, length, width };
      for (
        let a = Math.floor(Math.min(x, x + dx) / 12);
        a <= Math.floor(Math.max(x, x + dx) / 12);
        a++
      )
        for (
          let b = Math.floor(Math.min(z, z + dz) / 12);
          b <= Math.floor(Math.max(z, z + dz) / 12);
          b++
        ) {
          const k = a * 10000 + b;
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push(segment);
        }
    }
  }
  function nearest(x, z) {
    let best = null,
      distance = 12;
    const k = key(x, z);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++)
        for (const s of cells.get(k + a * 10000 + b) ?? []) {
          const { dx, dz, length, width } = s;
          const t = Math.max(
            0,
            Math.min(1, ((x - s.x) * dx + (z - s.z) * dz) / (length * length)),
          );
          const u = s.x + t * dx,
            v = s.z + t * dz,
            d = Math.hypot(x - u, z - v);
          if (d >= distance) continue;
          const side = (u - x) * dz - (v - z) * dx >= 0 ? 1 : -1;
          // Local +Z faces the street. The renderer subtracts a quarter turn.
          best = {
            x: u,
            z: v,
            d,
            width,
            yaw: Math.atan2(side * dz, -side * dx) + Math.PI / 2,
          };
          distance = d;
        }
    return best;
  }
  return { add, nearest };
}
