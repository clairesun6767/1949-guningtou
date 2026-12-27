import * as T from "three";

// Refine only the regional visual mesh. Original surveyed elevations, coast
// mask and omitted local triangles survive. Distances in asset.heights are metres.
export function refineRidges(geometry, asset) {
  const { width: w, height: h } = asset.grid,
    source = geometry.index.array;
  const { position, uv, color } = geometry.attributes;
  if (position.count !== w * h) throw Error("Unexpected regional DEM layout");
  const xyz = Array.from(position.array),
    st = Array.from(uv.array),
    rgb = Array.from(color.array);
  const indices = [],
    edges = new Map();
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  const y = (x, z) =>
    position.getY(clamp(z, 0, h - 1) * w + clamp(x, 0, w - 1));
  // Bounded cubic midpoints round the shoulders without introducing taller summits.
  function half(a, b, c, d) {
    return clamp((9 * (b + c) - a - d) / 16, Math.min(b, c), Math.max(b, c));
  }
  function midpoint(a, b) {
    if (a > b) [a, b] = [b, a];
    if (
      Math.max(asset.heights[a], asset.heights[b]) < 32 ||
      !asset.land[a] ||
      !asset.land[b]
    )
      return -1;
    const key = a * position.count + b;
    if (edges.has(key)) return edges.get(key);
    const x = Math.min(a % w, b % w),
      z = Math.floor(a / w);
    const row = (j) => half(y(x - 1, j), y(x, j), y(x + 1, j), y(x + 2, j));
    const mid =
      b - a === 1
        ? row(z)
        : b - a === w
          ? half(y(x, z - 1), y(x, z), y(x, z + 1), y(x, z + 2))
          : half(row(z - 1), row(z), row(z + 1), row(z + 2));
    const id = xyz.length / 3;
    edges.set(key, id);
    xyz.push(
      (position.getX(a) + position.getX(b)) / 2,
      mid,
      (position.getZ(a) + position.getZ(b)) / 2,
    );
    for (const [data, n] of [
      [st, 2],
      [rgb, 3],
    ])
      for (let i = 0; i < n; i++)
        data.push((data[a * n + i] + data[b * n + i]) / 2);
    return id;
  }
  // Split existing triangles in place by edge mask. Shared midpoint indices
  // avoid T-junctions where a high ridge meets the unchanged lowland grid.
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i],
      b = source[i + 1],
      c = source[i + 2];
    const u = midpoint(a, b),
      v = midpoint(b, c),
      q = midpoint(c, a);
    switch ((u >= 0 ? 1 : 0) + (v >= 0 ? 2 : 0) + (q >= 0 ? 4 : 0)) {
      case 0:
        indices.push(a, b, c);
        break;
      case 1:
        indices.push(a, u, c, u, b, c);
        break;
      case 2:
        indices.push(b, v, a, v, c, a);
        break;
      case 4:
        indices.push(c, q, b, q, a, b);
        break;
      case 3:
        indices.push(u, b, v, a, u, v, a, v, c);
        break;
      case 5:
        indices.push(q, a, u, c, q, u, c, u, b);
        break;
      case 6:
        indices.push(v, c, q, b, v, q, b, q, a);
        break;
      case 7:
        indices.push(a, u, q, u, b, v, q, v, c, u, v, q);
    }
  }
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(st, 2));
  geometry.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
  geometry.setIndex(indices);
  geometry.deleteAttribute("normal");
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return edges.size;
}
