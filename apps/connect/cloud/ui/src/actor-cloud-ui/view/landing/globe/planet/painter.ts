import { COLUMNS, STEP, dotRows } from './grid.ts';
import {
  EYE,
  HORIZON,
  RADIANS,
  RIM,
  between,
  onSphere,
  smooth,
} from './sphere.ts';
import type { Camera, Point, Seen } from './sphere.ts';

export type Ink = { readonly color: string; readonly isLight: boolean };

export type Line = {
  readonly from: Seen;
  readonly to: { readonly x: number; readonly y: number };
  readonly drawn: number;
  readonly strength: number;
  readonly beat: number;
};

export type Glow = { readonly at: Point; readonly strength: number };

const SHADES = 20;

const FULL = Math.PI * 2;

const SUN = { across: -0.46, up: 0.6, toward: 0.65 } as const;

const GLOW_WITHIN = 0.9;

const LINE_POINTS = 40;

const rows = dotRows();

const shades: ReadonlyArray<number[]> = Array.from(
  { length: SHADES },
  () => [],
);

export const readInk = (element: Element): Ink => {
  const pixel = document.createElement('canvas').getContext('2d');
  if (pixel === null) return { color: 'rgb(255 255 255', isLight: true };
  pixel.fillStyle = getComputedStyle(element).color;
  pixel.fillRect(0, 0, 1, 1);
  const [red = 255, green = 255, blue = 255] = pixel.getImageData(
    0,
    0,
    1,
    1,
  ).data;
  return {
    color: `rgb(${red} ${green} ${blue}`,
    isLight: red + green + blue > 382,
  };
};

const paintAir = (
  brush: CanvasRenderingContext2D,
  { centerX, centerY, radius }: Camera,
  { color, isLight }: Ink,
) => {
  const rim = radius * RIM;
  const air = brush.createRadialGradient(
    centerX,
    centerY,
    rim * 0.99,
    centerX - rim * 0.08,
    centerY - rim * 0.1,
    rim * 1.45,
  );
  air.addColorStop(0, `${color} / ${isLight ? 0.24 : 0.13})`);
  air.addColorStop(0.16, `${color} / ${isLight ? 0.1 : 0.06})`);
  air.addColorStop(0.5, `${color} / ${isLight ? 0.03 : 0.02})`);
  air.addColorStop(1, `${color} / 0)`);
  brush.fillStyle = air;
  brush.beginPath();
  brush.arc(centerX, centerY, rim * 1.6, 0, FULL);
  brush.arc(centerX, centerY, rim, 0, FULL, true);
  brush.fill();

  const day = brush.createRadialGradient(
    centerX - rim * 0.45,
    centerY - rim * 0.6,
    0,
    centerX - rim * 0.2,
    centerY - rim * 0.25,
    rim * 1.35,
  );
  day.addColorStop(0, `${color} / ${isLight ? 0.13 : 0})`);
  day.addColorStop(0.55, `${color} / ${isLight ? 0.035 : 0.015})`);
  day.addColorStop(1, `${color} / ${isLight ? 0 : 0.12})`);
  brush.fillStyle = day;
  brush.beginPath();
  brush.arc(centerX, centerY, rim, 0, FULL);
  brush.fill();

  const edge = brush.createLinearGradient(
    centerX - rim * 0.7,
    centerY - rim * 0.8,
    centerX + rim * 0.3,
    centerY + rim * 0.4,
  );
  edge.addColorStop(0, `${color} / ${isLight ? 0.7 : 0.22})`);
  edge.addColorStop(1, `${color} / 0)`);
  brush.strokeStyle = edge;
  brush.lineWidth = 1;
  brush.stroke();
};

const sortDots = (
  camera: Camera,
  height: Float32Array,
  glows: ReadonlyArray<Glow>,
) => {
  const sinLon = Math.sin(camera.lon * RADIANS);
  const cosLon = Math.cos(camera.lon * RADIANS);
  const sinLat = Math.sin(camera.lat * RADIANS);
  const cosLat = Math.cos(camera.lat * RADIANS);
  const gap = STEP * RADIANS * camera.radius;
  for (const shade of shades) shade.length = 0;

  for (const { up, ring, dots } of rows)
    for (const dot of dots) {
      const toward = ring * (dot.cos * cosLon + dot.sin * sinLon);
      const depth = up * sinLat + toward * cosLat;
      if (depth < HORIZON) continue;
      const across = ring * (dot.sin * cosLon - dot.cos * sinLon);
      const above = up * cosLat - toward * sinLat;
      const west = height[dot.cell]!;
      const east = height[dot.nextCell]!;
      const water = west + (east - west) * dot.past;
      const slope =
        east -
        west +
        (height[dot.cell - COLUMNS]! - height[dot.cell + COLUMNS]!) / 2;

      let glow = 0;
      for (const { at, strength } of glows) {
        const near =
          ring * dot.sin * at[0] + up * at[1] + ring * dot.cos * at[2];
        if (near > GLOW_WITHIN)
          glow += strength * ((near - GLOW_WITHIN) / (1 - GLOW_WITHIN)) ** 1.6;
      }
      glow = Math.min(1, glow);

      const day = Math.max(
        0,
        across * SUN.across + above * SUN.up + depth * SUN.toward,
      );
      const shine =
        Math.max(0, water) * 0.14 +
        Math.max(0, slope) * 0.6 -
        Math.max(0, -water) * 0.05;
      const alpha =
        ((dot.isLand ? 0.13 + 0.42 * day + 0.4 * glow : 0.035 + 0.1 * day) +
          shine) *
        smooth(HORIZON, HORIZON + 0.28, depth);
      const shade = Math.round(Math.min(1, alpha) * (SHADES - 1));
      if (shade < 1) continue;

      const scale = ((EYE - 1) / (EYE - depth)) * (1 + water * 0.008);
      const size =
        (dot.isLand ? 0.27 + 0.05 * glow : 0.12) +
        between(-0.05, water * 0.04, 0.14);
      shades[shade]!.push(
        camera.centerX + across * scale * camera.radius,
        camera.centerY - above * scale * camera.radius,
        Math.max(0.3, gap * scale * Math.min(0.46, size)),
      );
    }
};

const paintDots = (brush: CanvasRenderingContext2D, { color }: Ink) => {
  brush.fillStyle = `${color})`;
  shades.forEach((dots, shade) => {
    if (dots.length === 0) return;
    brush.globalAlpha = shade / (SHADES - 1);
    brush.beginPath();
    for (let at = 0; at < dots.length; at += 3) {
      const x = dots[at]!;
      const y = dots[at + 1]!;
      const size = dots[at + 2]!;
      brush.moveTo(x + size, y);
      brush.arc(x, y, size, 0, FULL);
    }
    brush.fill();
  });
};

const paintLine = (
  brush: CanvasRenderingContext2D,
  { from, to, drawn, strength, beat }: Line,
  { color }: Ink,
) => {
  const far = Math.hypot(to.x - from.x, to.y - from.y);
  const bend = {
    x: from.x + (to.x - from.x) * 0.72,
    y: Math.min(from.y, to.y) - far * 0.04 + (to.y - from.y) * 0.12,
  };
  const pointAt = (part: number) => {
    const left = 1 - part;
    return {
      x: left * left * from.x + 2 * left * part * bend.x + part * part * to.x,
      y: left * left * from.y + 2 * left * part * bend.y + part * part * to.y,
    };
  };
  brush.strokeStyle = `${color})`;
  brush.lineCap = 'round';
  for (let at = 0; at < LINE_POINTS * drawn; at++) {
    const part = at / LINE_POINTS;
    const start = pointAt(part);
    const end = pointAt(Math.min(drawn, (at + 1) / LINE_POINTS));
    const light =
      drawn < 1
        ? Math.exp(-(((drawn - part) * 7) ** 2))
        : Math.exp(-(((beat - part) * 9) ** 2));
    brush.globalAlpha = strength * (0.26 + 0.74 * light);
    brush.lineWidth = 1 + light;
    brush.beginPath();
    brush.moveTo(start.x, start.y);
    brush.lineTo(end.x, end.y);
    brush.stroke();
  }
};

export const paint = ({
  brush,
  sharpness,
  width,
  height,
  camera,
  ink,
  water,
  glows,
  lines,
}: {
  readonly brush: CanvasRenderingContext2D;
  readonly sharpness: number;
  readonly width: number;
  readonly height: number;
  readonly camera: Camera;
  readonly ink: Ink;
  readonly water: Float32Array;
  readonly glows: ReadonlyArray<Glow>;
  readonly lines: ReadonlyArray<Line>;
}) => {
  brush.setTransform(sharpness, 0, 0, sharpness, 0, 0);
  brush.clearRect(0, 0, width, height);
  brush.globalAlpha = 1;
  paintAir(brush, camera, ink);
  sortDots(camera, water, glows);
  paintDots(brush, ink);
  for (const line of lines) paintLine(brush, line, ink);
  brush.globalAlpha = 1;
};

export const glowAt = (
  place: { readonly lon: number; readonly lat: number },
  strength: number,
): Glow => ({ at: onSphere(place.lon, place.lat), strength });
