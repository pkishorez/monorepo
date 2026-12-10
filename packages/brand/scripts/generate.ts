import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_DEFINITIONS } from '@kestack/web-platform/ui/foundations';
import sharp from 'sharp';
import { appIconSvg, maskableSvg, radiusOf, tileSvg } from '../src/index.ts';
import type { MarkId, Tone } from '../src/index.ts';

/*
 * `pnpm brand`: draws every app's icons from its mark, into the app.
 *
 * A site gets a favicon for each web-platform theme, in that theme's two
 * colours and corners, `favicon-<theme>.svg`, which the theme runtime
 * swaps in as the theme changes; `favicon.svg` is the light one, for a
 * page before it runs. Then the PNGs a browser, a phone and a PWA ask
 * for, and `favicon.ico`, all light. A Mac app gets its `.icns`.
 */

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

type Target =
  | { readonly mark: MarkId; readonly site: string }
  | { readonly mark: MarkId; readonly mac: string };

const TARGETS: ReadonlyArray<Target> = [
  { mark: 'stack', site: 'apps/docs/public' },
  { mark: 'kabuki', site: 'apps/kabuki-start/public' },
  { mark: 'hybrid', site: 'apps/hybrid/public' },
  { mark: 'slides', mac: 'apps/slides/desktop/build/icon.icns' },
];

const oklch = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/;

/** A theme's `oklch(…)` as `#rrggbb`, which every SVG renderer reads. */
const hex = (color: string): string => {
  const match = oklch.exec(color);
  if (!match) return color;
  const [l, c, h] = match.slice(1).map(Number) as [number, number, number];
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const linear = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
  return `#${linear
    .map((v) => {
      const x = Math.min(1, Math.max(0, v));
      const srgb = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
      return Math.round(srgb * 255)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;
};

const tones = THEME_DEFINITIONS.map((theme) => ({
  name: theme.name,
  tone: {
    tile: hex(theme.values.foreground),
    ink: hex(theme.values.background),
    radius: radiusOf(Number.parseFloat(theme.values.radius)),
  } satisfies Tone,
}));

const light = tones.find((each) => each.name === 'light')!.tone;

const png = (svg: string, size: number, box = 20): Promise<Buffer> =>
  sharp(Buffer.from(svg), { density: (72 * size) / box })
    .resize(size, size)
    .png()
    .toBuffer();

/** PNGs as one `.ico`: its header, an entry per image, then each PNG as it is. */
const ico = (images: ReadonlyArray<{ size: number; data: Buffer }>): Buffer => {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, at) => {
    const entry = 6 + 16 * at;
    head.writeUInt8(size % 256, entry);
    head.writeUInt8(size % 256, entry + 1);
    head.writeUInt16LE(1, entry + 4);
    head.writeUInt16LE(32, entry + 6);
    head.writeUInt32LE(data.length, entry + 8);
    head.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((image) => image.data)]);
};

const written: Array<string> = [];
const write = (path: string, data: string | Buffer): void => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
  written.push(relative(root, path));
};

const site = async (mark: MarkId, folder: string): Promise<void> => {
  const at = (name: string) => join(root, folder, name);
  for (const { name, tone } of tones)
    write(at(`favicon-${name}.svg`), tileSvg(mark, tone));
  const flat = tileSvg(mark, light);
  const full = tileSvg(mark, { ...light, radius: 0 });
  write(at('favicon.svg'), flat);
  write(at('favicon-96x96.png'), await png(flat, 96));
  write(at('apple-touch-icon.png'), await png(full, 180));
  write(at('icon-192.png'), await png(flat, 192));
  write(at('icon-512.png'), await png(flat, 512));
  write(at('icon-maskable-512.png'), await png(maskableSvg(mark, light), 512));
  write(
    at('favicon.ico'),
    ico(
      await Promise.all(
        [16, 32, 48].map(async (size) => ({
          size,
          data: await png(flat, size),
        })),
      ),
    ),
  );
};

const mac = async (mark: MarkId, file: string): Promise<void> => {
  const svg = appIconSvg(mark, light);
  const work = mkdtempSync(join(tmpdir(), 'brand-'));
  const set = join(work, 'icon.iconset');
  mkdirSync(set);
  for (const size of [16, 32, 128, 256, 512]) {
    writeFileSync(
      join(set, `icon_${size}x${size}.png`),
      await png(svg, size, 1024),
    );
    writeFileSync(
      join(set, `icon_${size}x${size}@2x.png`),
      await png(svg, size * 2, 1024),
    );
  }
  mkdirSync(dirname(join(root, file)), { recursive: true });
  execFileSync('iconutil', ['-c', 'icns', set, '-o', join(root, file)]);
  rmSync(work, { recursive: true });
  written.push(file);
};

for (const target of TARGETS) {
  if ('site' in target) await site(target.mark, target.site);
  else await mac(target.mark, target.mac);
}

console.log(`brand: wrote ${written.length} files\n  ${written.join('\n  ')}`);
