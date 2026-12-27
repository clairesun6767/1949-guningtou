// Field use is interpretive. Edges follow the same paths as the cultivation
// shader. Very large open components use a continuous patch pattern instead.
export function fieldCover(onTrail) {
  const n = 512,
    total = n * n,
    mask = new Uint8Array(total),
    seen = new Uint8Array(total),
    list = new Int32Array(total);
  const index = (x, z) => Math.floor(x - 48) + n * Math.floor(z + 64);
  function get(x, z) {
    if (x < 48 || x >= 560 || z < -64 || z >= 448) return 0;
    return mask[index(x, z)] / 255;
  }
  for (let k = 0; k < total; k++) {
    const x = 48.5 + (k % n),
      z = (k >> 9) - 63.5;
    seen[k] = Number(onTrail(x, z));
  }
  for (let k = 0; k < total; k++) {
    if (seen[k]) continue;
    let size = 1,
      border = false;
    list[0] = k;
    seen[k] = 1;
    function add(i) {
      if (!seen[i]) {
        list[size++] = i;
        seen[i] = 1;
      }
    }
    for (let j = 0; j < size; j++) {
      const i = list[j],
        x = i % n,
        z = i >> 9;
      if (x) add(i - 1);
      else border = true;
      if (z) add(i - n);
      else border = true;
      if (x < n - 1) add(i + 1);
      else border = true;
      if (z < n - 1) add(i + n);
      else border = true;
    }
    const pick = (Math.imul(k, 1597334677) >>> 0) / 4294967296;
    const whole = !border && size > 8 && size < 680;
    for (let j = 0; j < size; j++) {
      const i = list[j],
        x = (i % n) + 48.5,
        z = (i >> 9) - 63.5;
      const f =
        Math.sin(x * 0.115 + Math.sin(z * 0.14)) +
        Math.sin(z * 0.092 + x * 0.031) +
        0.63 * Math.cos(x * 0.185 - z * 0.16) +
        0.33 * Math.cos(z * 0.42 + x * 0.32);
      mask[i] = whole
        ? pick < 0.34
          ? 168
          : 0
        : Math.round(Math.min(1, Math.max(0, (f - 0.49) * 1.67)) * 171);
    }
  }
  function grove(x, z, angle, length, width) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    for (let u = Math.floor(x) - 16; u <= x + 16; u++)
      for (let v = Math.floor(z) - 22; v <= z + 22; v++) {
        if (u < 48 || v < -64 || u >= 560 || v >= 448 || onTrail(u, v))
          continue;
        const a = (u - x) * c + (v - z) * 0.67 * s,
          b = (v - z) * 0.67 * c - (u - x) * s;
        const d = Math.hypot(
          a / (length + 2),
          (b - 1.1 * Math.sin(a * 0.63)) / (width + 2),
        );
        const i = index(u, v);
        mask[i] = Math.max(
          mask[i],
          Math.min(255, Math.max(0, (1.2 - d) * 540)),
        );
      }
  }
  return { get, grove, mask };
}
