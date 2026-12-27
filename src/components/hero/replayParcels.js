export function bayParcels(onTrail) {
  // World x=[0,256], z=[-64,192]. Keep the CPU raster in increasing z order.
  const size = 512,
    count = size * size;
  const visited = new Uint8Array(count),
    queue = new Int32Array(count);
  const pixels = new Uint8Array(count * 4);
  for (let i = 0; i < count; i++) {
    const x = ((i % size) + 0.5) / 2,
      z = ((i >> 9) + 0.5) / 2 - 64;
    visited[i] = onTrail(x, z) ? 1 : 0;
  }
  for (let i = 0; i < count; i++) {
    if (visited[i]) continue;
    let n = 1,
      sx = 0,
      sz = 0,
      xx = 0,
      zz = 0,
      xz = 0,
      open = false;
    queue[0] = i;
    visited[i] = 1;
    function add(k) {
      if (!visited[k]) {
        visited[k] = 1;
        queue[n++] = k;
      }
    }
    for (let j = 0; j < n; j++) {
      const k = queue[j],
        x = k % size,
        row = k >> 9,
        z = row * 0.67;
      sx += x;
      sz += z;
      xx += x * x;
      zz += z * z;
      xz += x * z;
      if (x) add(k - 1);
      else open = true;
      if (x < size - 1) add(k + 1);
      else open = true;
      if (row) add(k - size);
      else open = true;
      if (row < size - 1) add(k + size);
      else open = true;
    }
    // The principal axis is measured after the map's vertical compression.
    // Use its normal for the phase of rows. Unbounded ground stays fallow.
    const a = xx - (sx * sx) / n,
      b = zz - (sz * sz) / n,
      c = xz - (sx * sz) / n;
    const theta = 0.5 * Math.atan2(2 * c, a - b);
    const coherent =
      !open &&
      n >= 36 &&
      n < 24000 &&
      Math.hypot(a - b, 2 * c) > 0.12 * (a + b);
    const seed = coherent ? 82 + ((Math.imul(i, 2654435761) >>> 16) % 170) : 58;
    for (let j = 0; j < n; j++) {
      const offset = 4 * queue[j];
      pixels[offset] = Math.round(127.5 * (1 - Math.sin(theta)));
      pixels[offset + 1] = Math.round(127.5 * (1 + Math.cos(theta)));
      pixels[offset + 2] = seed;
      pixels[offset + 3] = 255;
    }
  }
  // Alpha stores distance from a road in displayed units (64 steps per unit).
  // Two chamfer sweeps keep shoulders continuous through diagonal junctions.
  for (const step of [1, -1]) {
    for (let i = step > 0 ? 0 : count - 1; i >= 0 && i < count; i += step) {
      const k = 4 * i + 3;
      if (!pixels[k]) continue;
      const x = i % size,
        prev = k - 4 * size * step;
      const left = x > 0,
        right = x < size - 1;
      let d = pixels[k];
      if (step > 0 ? left : right) d = Math.min(d, pixels[k - 4 * step] + 32);
      if (prev >= 0 && prev < pixels.length) {
        d = Math.min(d, pixels[prev] + 21);
        if (left) d = Math.min(d, pixels[prev - 4] + 38);
        if (right) d = Math.min(d, pixels[prev + 4] + 38);
      }
      pixels[k] = d;
    }
  }
  return pixels;
}
