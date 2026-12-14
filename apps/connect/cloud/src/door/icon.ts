type Point = readonly [number, number];
type Stroke = ReadonlyArray<Point>;

const HEIGHT = 6;

const STROKE = 0.8;

const TILE = '#0a0a0a';

const INK = '#fafafa';

const INK_RGB = [0xfa, 0xfa, 0xfa] as const;

const TILE_RGB = [0x0a, 0x0a, 0x0a] as const;

const arc = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
): Array<Point> => {
  const steps = Math.max(2, Math.ceil((Math.abs(to - from) / 360) * 48));
  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = ((from + ((to - from) * step) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)] as const;
  });
};

interface Glyph {
  readonly width: number;
  readonly strokes: ReadonlyArray<Stroke>;
}

const glyph = (width: number, ...strokes: ReadonlyArray<Stroke>): Glyph => ({
  width,
  strokes,
});

const GLYPHS: Readonly<Record<string, Glyph>> = {
  a: glyph(
    4,
    [
      [0, 6],
      [2, 0],
      [4, 6],
    ],
    [
      [0.7, 4],
      [3.3, 4],
    ],
  ),
  b: glyph(
    4,
    [
      [0, 0],
      [0, 6],
    ],
    [[0, 0], [2.5, 0], ...arc(2.5, 1.5, 1.5, 1.5, -90, 90), [0, 3]],
    [[0, 3], [2.5, 3], ...arc(2.5, 4.5, 1.5, 1.5, -90, 90), [0, 6]],
  ),
  c: glyph(4, arc(2.2, 3, 2.2, 3, -45, -315)),
  d: glyph(
    4,
    [
      [0, 0],
      [0, 6],
    ],
    [[0, 0], [1.5, 0], ...arc(1.5, 3, 2.5, 3, -90, 90), [0, 6]],
  ),
  e: glyph(
    4,
    [
      [4, 0],
      [0, 0],
      [0, 6],
      [4, 6],
    ],
    [
      [0, 3],
      [3, 3],
    ],
  ),
  f: glyph(
    4,
    [
      [4, 0],
      [0, 0],
      [0, 6],
    ],
    [
      [0, 3],
      [3, 3],
    ],
  ),
  g: glyph(4, [...arc(2.2, 3, 2.2, 3, -45, -360), [2.4, 3]]),
  h: glyph(
    4,
    [
      [0, 0],
      [0, 6],
    ],
    [
      [4, 0],
      [4, 6],
    ],
    [
      [0, 3],
      [4, 3],
    ],
  ),
  i: glyph(
    2,
    [
      [0, 0],
      [2, 0],
    ],
    [
      [1, 0],
      [1, 6],
    ],
    [
      [0, 6],
      [2, 6],
    ],
  ),
  j: glyph(4, [[4, 0], [4, 4], ...arc(2, 4, 2, 2, 0, 180)]),
  k: glyph(
    4,
    [
      [0, 0],
      [0, 6],
    ],
    [
      [4, 0],
      [0, 4],
    ],
    [
      [1.5, 2.5],
      [4, 6],
    ],
  ),
  l: glyph(4, [
    [0, 0],
    [0, 6],
    [4, 6],
  ]),
  m: glyph(5, [
    [0, 6],
    [0, 0],
    [2.5, 4],
    [5, 0],
    [5, 6],
  ]),
  n: glyph(4, [
    [0, 6],
    [0, 0],
    [4, 6],
    [4, 0],
  ]),
  o: glyph(4, arc(2, 3, 2, 3, 0, 360)),
  p: glyph(4, [
    [0, 6],
    [0, 0],
    [2.25, 0],
    ...arc(2.25, 1.75, 1.75, 1.75, -90, 90),
    [0, 3.5],
  ]),
  q: glyph(4, arc(2, 3, 2, 3, 0, 360), [
    [2.6, 4.2],
    [4.2, 6.2],
  ]),
  r: glyph(
    4,
    [
      [0, 6],
      [0, 0],
      [2.25, 0],
      ...arc(2.25, 1.75, 1.75, 1.75, -90, 90),
      [0, 3.5],
    ],
    [
      [2, 3.5],
      [4, 6],
    ],
  ),
  s: glyph(4, [
    ...arc(2, 1.5, 1.9, 1.5, -30, -270),
    ...arc(2, 4.5, 2, 1.5, -90, 150),
  ]),
  t: glyph(
    4,
    [
      [0, 0],
      [4, 0],
    ],
    [
      [2, 0],
      [2, 6],
    ],
  ),
  u: glyph(4, [[0, 0], [0, 4], ...arc(2, 4, 2, 2, 180, 0), [4, 0]]),
  v: glyph(4, [
    [0, 0],
    [2, 6],
    [4, 0],
  ]),
  w: glyph(5, [
    [0, 0],
    [1.25, 6],
    [2.5, 2],
    [3.75, 6],
    [5, 0],
  ]),
  x: glyph(
    4,
    [
      [0, 0],
      [4, 6],
    ],
    [
      [4, 0],
      [0, 6],
    ],
  ),
  y: glyph(
    4,
    [
      [0, 0],
      [2, 3],
      [4, 0],
    ],
    [
      [2, 3],
      [2, 6],
    ],
  ),
  z: glyph(4, [
    [0, 0],
    [4, 0],
    [0, 6],
    [4, 6],
  ]),
  '0': glyph(3.5, arc(1.75, 3, 1.75, 3, 0, 360)),
  '1': glyph(
    3.5,
    [
      [0.5, 1.2],
      [2, 0],
      [2, 6],
    ],
    [
      [0.5, 6],
      [3.5, 6],
    ],
  ),
  '2': glyph(3.5, [...arc(1.75, 1.75, 1.75, 1.75, 180, 380), [0, 6], [3.5, 6]]),
  '3': glyph(3.5, [
    ...arc(1.75, 1.5, 1.75, 1.5, 200, 450),
    ...arc(1.75, 4.5, 1.75, 1.5, -90, 160),
  ]),
  '4': glyph(4, [
    [3, 6],
    [3, 0],
    [0, 4.2],
    [4, 4.2],
  ]),
  '5': glyph(3.5, [
    [3.5, 0],
    [0.3, 0],
    [0.1, 2.9],
    ...arc(1.75, 4.1, 1.75, 1.9, -140, 150),
  ]),
  '6': glyph(
    3.5,
    arc(1.75, 4.25, 1.75, 1.75, 0, 360),
    arc(3.5, 4.25, 3.5, 4.25, 180, 245),
  ),
  '7': glyph(3.5, [
    [0, 0],
    [3.5, 0],
    [1.2, 6],
  ]),
  '8': glyph(
    3.5,
    arc(1.75, 1.5, 1.5, 1.5, 0, 360),
    arc(1.75, 4.4, 1.75, 1.6, 0, 360),
  ),
  '9': glyph(
    3.5,
    arc(1.75, 1.75, 1.75, 1.75, 0, 360),
    arc(0, 1.75, 3.5, 4.25, 0, 65),
  ),
};

export type IconShape = 'tile' | 'bleed';

const glyphOf = (plugin: string): Glyph | null =>
  GLYPHS[plugin.charAt(0).toLowerCase()] ?? null;

interface Placed {
  readonly strokes: ReadonlyArray<Stroke>;
  readonly width: number;
  readonly radius: number;
}

const placed = (plugin: string, size: number, shape: IconShape): Placed => {
  const found = glyphOf(plugin);
  const scale = (size * (shape === 'tile' ? 0.42 : 0.36)) / HEIGHT;
  if (found === null) return { strokes: [], width: STROKE * scale, radius: 0 };
  const left = (size - found.width * scale) / 2;
  const top = (size - HEIGHT * scale) / 2;
  return {
    strokes: found.strokes.map((stroke) =>
      stroke.map(([x, y]) => [left + x * scale, top + y * scale] as const),
    ),
    width: STROKE * scale,
    radius: shape === 'tile' ? size * 0.22 : 0,
  };
};

const fixed = (value: number) => Number(value.toFixed(2));

export const iconSvg = (plugin: string, size = 512): string => {
  const { strokes, width, radius } = placed(plugin, size, 'tile');
  const lines = strokes
    .map(
      (stroke) =>
        `<polyline points="${stroke.map(([x, y]) => `${fixed(x)},${fixed(y)}`).join(' ')}"/>`,
    )
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><rect width="${size}" height="${size}" rx="${fixed(radius)}" fill="${TILE}"/><g fill="none" stroke="${INK}" stroke-width="${fixed(width)}" stroke-linecap="round" stroke-linejoin="round">${lines}</g></svg>`;
};

const toSegment = (px: number, py: number, a: Point, b: Point) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = dx * dx + dy * dy;
  const t =
    length === 0
      ? 0
      : Math.max(
          0,
          Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / length),
        );
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
};

const outsideRounded = (x: number, y: number, size: number, radius: number) => {
  if (radius === 0) return -Infinity;
  const qx = Math.max(Math.abs(x - size / 2) - (size / 2 - radius), 0);
  const qy = Math.max(Math.abs(y - size / 2) - (size / 2 - radius), 0);
  return Math.hypot(qx, qy) - radius;
};

const coverage = (distance: number) => Math.max(0, Math.min(1, 0.5 - distance));

export const iconPixels = (
  plugin: string,
  size: number,
  shape: IconShape,
): Uint8Array<ArrayBuffer> => {
  const { strokes, width, radius } = placed(plugin, size, shape);
  const half = width / 2;
  const segments = strokes.flatMap((stroke) =>
    stroke.slice(1).map((end, index) => [stroke[index]!, end] as const),
  );
  const xs = segments.flatMap(([a, b]) => [a[0], b[0]]);
  const ys = segments.flatMap(([a, b]) => [a[1], b[1]]);
  const [minX, maxX, minY, maxY] =
    segments.length === 0
      ? [0, -1, 0, -1]
      : [
          Math.min(...xs) - half - 1,
          Math.max(...xs) + half + 1,
          Math.min(...ys) - half - 1,
          Math.max(...ys) + half + 1,
        ];
  const pixels = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const cx = x + 0.5;
      const cy = y + 0.5;
      const tile = coverage(outsideRounded(cx, cy, size, radius));
      let ink = 0;
      if (cx >= minX && cx <= maxX && cy >= minY && cy <= maxY) {
        let nearest = Infinity;
        for (const [a, b] of segments)
          nearest = Math.min(nearest, toSegment(cx, cy, a, b));
        ink = coverage(nearest - half);
      }
      const at = (y * size + x) * 4;
      for (let channel = 0; channel < 3; channel++)
        pixels[at + channel] = Math.round(
          TILE_RGB[channel]! + (INK_RGB[channel]! - TILE_RGB[channel]!) * ink,
        );
      pixels[at + 3] = Math.round(255 * tile);
    }
  return pixels;
};

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

const crc32 = (bytes: Uint8Array) => {
  let c = 0xffffffff;
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

const chunk = (type: string, data: Uint8Array) => {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
};

const deflated = async (bytes: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(
    await new Response(
      new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate')),
    ).arrayBuffer(),
  );

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

export const iconPng = async (
  plugin: string,
  size: number,
  shape: IconShape,
): Promise<Uint8Array<ArrayBuffer>> => {
  const pixels = iconPixels(plugin, size, shape);
  const rows = new Uint8Array(size * (size * 4 + 1));
  for (let y = 0; y < size; y++)
    rows.set(
      pixels.subarray(y * size * 4, (y + 1) * size * 4),
      y * (size * 4 + 1) + 1,
    );
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, size);
  view.setUint32(4, size);
  header.set([8, 6, 0, 0, 0], 8);
  const parts = [
    new Uint8Array(SIGNATURE),
    chunk('IHDR', header),
    chunk('IDAT', await deflated(rows)),
    chunk('IEND', new Uint8Array()),
  ];
  const out = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
};
