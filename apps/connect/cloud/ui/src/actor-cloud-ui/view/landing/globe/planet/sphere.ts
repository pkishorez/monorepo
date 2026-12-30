export type Point = readonly [x: number, y: number, z: number];

export type Camera = {
  readonly lon: number;
  readonly lat: number;
  readonly centerX: number;
  readonly centerY: number;
  readonly radius: number;
};

export type Seen = {
  readonly x: number;
  readonly y: number;
  readonly depth: number;
  readonly scale: number;
};

export const RADIANS = Math.PI / 180;

export const EYE = 3.6;

export const RIM = (EYE - 1) / Math.sqrt(EYE * EYE - 1);

export const HORIZON = 1 / EYE;

export const between = (least: number, value: number, most: number) =>
  Math.min(most, Math.max(least, value));

export const smooth = (from: number, to: number, value: number) => {
  const far = between(0, (value - from) / (to - from), 1);
  return far * far * (3 - 2 * far);
};

export const onSphere = (lon: number, lat: number): Point => {
  const ring = Math.cos(lat * RADIANS);
  return [
    ring * Math.sin(lon * RADIANS),
    Math.sin(lat * RADIANS),
    ring * Math.cos(lon * RADIANS),
  ];
};

export const seenFrom = (camera: Camera, [x, y, z]: Point): Seen => {
  const lon = camera.lon * RADIANS;
  const lat = camera.lat * RADIANS;
  const across = x * Math.cos(lon) - z * Math.sin(lon);
  const toward = x * Math.sin(lon) + z * Math.cos(lon);
  const up = y * Math.cos(lat) - toward * Math.sin(lat);
  const depth = y * Math.sin(lat) + toward * Math.cos(lat);
  const scale = (EYE - 1) / (EYE - depth);
  return {
    x: camera.centerX + across * scale * camera.radius,
    y: camera.centerY - up * scale * camera.radius,
    depth,
    scale,
  };
};

const ROUNDS = 14;

export const placeUnder = (
  camera: Camera,
  x: number,
  y: number,
): { readonly lon: number; readonly lat: number } | null => {
  let depth = 1;
  let across = 0;
  let up = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const size = ((EYE - 1) / (EYE - depth)) * camera.radius;
    across = (x - camera.centerX) / size;
    up = (camera.centerY - y) / size;
    const left = 1 - across * across - up * up;
    if (left < 0 && round === ROUNDS - 1) return null;
    depth = Math.sqrt(Math.max(0, left));
  }
  const lat = camera.lat * RADIANS;
  const north = up * Math.cos(lat) + depth * Math.sin(lat);
  const toward = depth * Math.cos(lat) - up * Math.sin(lat);
  return {
    lon: Math.atan2(across, toward) / RADIANS + camera.lon,
    lat: Math.asin(between(-1, north, 1)) / RADIANS,
  };
};
