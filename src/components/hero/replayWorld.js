// Geographic anchors are measured from the replay origin, east/up/south.
// Display models use a separate cartographic scale; never apply it to routes.
export const displayMetre = 0.5;

export function replayGrid(dx, dz) {
  if (!(dx > 0 && dz > 0)) throw new RangeError("Invalid terrain grid");
  return Object.freeze({
    toMetres: ({ x, y, z }) => ({ east: x * dx, up: y * 12, south: z * dz }),
    fromMetres: ({ east, up, south }) => ({
      x: east / dx,
      y: up / 12,
      z: south / dz,
    }),
    toLonLat: ({ x, z }) => [118.289 + x * 0.000149, 24.4841 - z * 0.0000912],
    fromLonLat: ([lon, lat]) => ({
      x: (lon - 118.289) / 0.000149,
      z: (24.4841 - lat) / 0.0000912,
    }),
  });
}

export function correctBasis(matrix, scale) {
  const e = matrix.elements;
  for (const i of [0, 4, 8]) {
    e[i + 1] /= scale.y;
    e[i + 2] /= scale.z;
  }
  return matrix;
}

// Projected diameter in CSS pixels. Orthographic zoom is in the projection matrix.
export function projectedSpan(camera, height, diameter, distance) {
  const depth = camera.isPerspectiveCamera
    ? Math.max(camera.near, distance)
    : 1;
  return (
    (Math.abs(camera.projectionMatrix.elements[5]) * height * 0.5 * diameter) /
    depth
  );
}
