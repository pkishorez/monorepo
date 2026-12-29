import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { THEME_DEFINITIONS } from '@kestack/web-platform/ui/foundations';
import sharp from 'sharp';
import {
  MARKS,
  POWERED_BY_SIZE,
  appIconSvg,
  maskableSvg,
  poweredByBody,
  radiusOf,
  tileSvg,
} from '../src/index.ts';
import type { MarkId, Tone } from '../src/index.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');

type Look = 'production' | 'staging';

type Target =
  | { readonly mark: MarkId; readonly site: string }
  | { readonly mark: MarkId; readonly mac: string }
  | { readonly mark: MarkId; readonly pwa: string; readonly look: Look }
  | { readonly mark: MarkId; readonly ios: string }
  | { readonly mark: MarkId; readonly android: string };

const TARGETS: ReadonlyArray<Target> = [
  { mark: 'stack', site: 'apps/docs/public' },
  { mark: 'hybrid', site: 'apps/hybrid/public' },
  { mark: 'slides', mac: 'apps/slides/desktop/build/icon.icns' },
  {
    mark: 'connect',
    pwa: 'apps/connect/cloud/ui/icons/production',
    look: 'production',
  },
  {
    mark: 'connect',
    pwa: 'apps/connect/cloud/ui/icons/staging',
    look: 'staging',
  },
  { mark: 'connect', ios: 'apps/connect/cloud/ui/ios/App/App' },
  {
    mark: 'connect',
    android: 'apps/connect/cloud/ui/android/app/src',
  },
];

const oklch = /^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)$/;

const oklchToHex = (color: string): string => {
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
    tile: oklchToHex(theme.values.foreground),
    ink: oklchToHex(theme.values.background),
    radius: radiusOf(Number.parseFloat(theme.values.radius)),
  } satisfies Tone,
}));

const light = tones.find((each) => each.name === 'light')!.tone;

const LOOKS: Record<Look, Tone> = {
  production: { tile: '#0a0a0a', ink: '#fafafa', radius: light.radius },
  staging: {
    tile: oklchToHex('oklch(0.94 0.015 80)'),
    ink: oklchToHex('oklch(0.25 0.02 60)'),
    radius: light.radius,
  },
};

const png = (svg: string, size: number, box = 20): Promise<Buffer> =>
  sharp(Buffer.from(svg), { density: (72 * size) / box })
    .resize(size, size)
    .png()
    .toBuffer();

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

const pwa = async (mark: MarkId, folder: string, look: Look): Promise<void> => {
  const at = (name: string) => join(root, folder, name);
  const tone = LOOKS[look];
  const flat = tileSvg(mark, tone);
  write(
    at('apple-touch-icon.png'),
    await png(tileSvg(mark, { ...tone, radius: 0 }), 180),
  );
  write(at('icon-192.png'), await png(flat, 192));
  write(at('icon-512.png'), await png(flat, 512));
  write(at('icon-maskable-512.png'), await png(maskableSvg(mark, tone), 512));
};

const SCHEMES = {
  light: { page: '#ffffff', ink: '#0a0a0a' },
  dark: { page: '#0a0a0a', ink: '#fafafa' },
} as const;

type Scheme = (typeof SCHEMES)[keyof typeof SCHEMES];

const SPLASH_MARK = 88;

const PAIR_ON_TILE = 12.8 * 1.0625;

const splashMark = (mark: MarkId, { ink }: Scheme): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${SPLASH_MARK}" height="${SPLASH_MARK}" viewBox="${(20 - PAIR_ON_TILE) / 2} ${(20 - PAIR_ON_TILE) / 2} ${PAIR_ON_TILE} ${PAIR_ON_TILE}">${MARKS[mark].body.replaceAll('currentColor', ink)}</svg>`;

const splashFoot = ({ ink, page }: Scheme): string => {
  const { width, height } = POWERED_BY_SIZE;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${poweredByBody({ ink, page }).replaceAll('currentColor', page)}</svg>`;
};

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

const INFO = { author: 'xcode', version: 1 };

const DARK = [{ appearance: 'luminosity', value: 'dark' }];

const themeOf = (name: 'light' | 'dark') =>
  THEME_DEFINITIONS.find((theme) => theme.name === name)!.values;

const colorset = (light: string, dark: string): string => {
  const color = (hex: string) => ({
    'color-space': 'srgb',
    components: {
      alpha: '1.000',
      red: `0x${hex.slice(1, 3).toUpperCase()}`,
      green: `0x${hex.slice(3, 5).toUpperCase()}`,
      blue: `0x${hex.slice(5, 7).toUpperCase()}`,
    },
  });
  return json({
    colors: [
      { idiom: 'universal', color: color(light) },
      { idiom: 'universal', appearances: DARK, color: color(dark) },
    ],
    info: INFO,
  });
};

const SPLASH_TOPS: Record<Look, readonly [light: string, dark: string]> = {
  production: [SCHEMES.light.page, SCHEMES.dark.page],
  staging: [
    oklchToHex(themeOf('light').staging),
    oklchToHex(themeOf('dark').staging),
  ],
};

const iosLook = async (
  mark: MarkId,
  look: Look,
  folder: string,
): Promise<void> => {
  const at = (name: string) => join(root, folder, `${look}.xcassets`, name);
  const icon = {
    filename: 'icon.png',
    idiom: 'universal',
    platform: 'ios',
    size: '1024x1024',
  };
  write(at('Contents.json'), json({ info: INFO }));
  write(
    at('AppIcon.appiconset/icon.png'),
    await sharp(await png(tileSvg(mark, { ...LOOKS[look], radius: 0 }), 1024))
      .flatten({ background: LOOKS[look].tile })
      .png()
      .toBuffer(),
  );
  write(
    at('AppIcon.appiconset/Contents.json'),
    json({ images: [icon, { ...icon, appearances: DARK }], info: INFO }),
  );
  write(at('SplashTop.colorset/Contents.json'), colorset(...SPLASH_TOPS[look]));
};

const ios = async (mark: MarkId, folder: string): Promise<void> => {
  const at = (name: string) => join(root, folder, 'Assets.xcassets', name);
  for (const look of ['production', 'staging'] as const)
    await iosLook(mark, look, folder);
  for (const [name, draw] of [
    ['SplashMark', (scheme: Scheme) => splashMark(mark, scheme)],
    ['SplashFoot', splashFoot],
  ] as const) {
    write(at(`${name}.imageset/light.svg`), draw(SCHEMES.light));
    write(at(`${name}.imageset/dark.svg`), draw(SCHEMES.dark));
    write(
      at(`${name}.imageset/Contents.json`),
      json({
        images: [
          { idiom: 'universal', filename: 'light.svg' },
          { idiom: 'universal', filename: 'dark.svg', appearances: DARK },
        ],
        info: INFO,
        properties: { 'preserves-vector-representation': true },
      }),
    );
  }
  write(
    at('SplashPage.colorset/Contents.json'),
    colorset(SCHEMES.light.page, SCHEMES.dark.page),
  );
};

const CIRCLE =
  /<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"[^>]*?(?: opacity="([\d.]+)")?\/>/g;

const drawable = (
  mark: MarkId,
  { size, scale, ink }: { size: number; scale: number; ink: string },
): string => {
  const place = (value: string) => (Number(value) - 10) * scale + size / 2;
  const paths = [...MARKS[mark].body.matchAll(CIRCLE)].map(
    ([, x, y, r, opacity = '1']) => {
      const radius = Number(r) * scale;
      const across = 2 * radius;
      const start = `${(place(x!) - radius).toFixed(2)},${place(y!).toFixed(2)}`;
      const arc = `a${radius.toFixed(2)},${radius.toFixed(2)} 0 1,0`;
      return `    <path\n        android:fillAlpha="${opacity}"\n        android:fillColor="${ink}"\n        android:pathData="M${start}${arc} ${across.toFixed(2)},0${arc} ${(-across).toFixed(2)},0z" />`;
    },
  );
  return `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n    android:width="${size}dp"\n    android:height="${size}dp"\n    android:viewportWidth="${size}"\n    android:viewportHeight="${size}">\n${paths.join('\n')}\n</vector>\n`;
};

const colors = (values: Readonly<Record<string, string>>): string =>
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${Object.entries(values)
    .map(([name, hex]) => `    <color name="${name}">${hex}</color>`)
    .join('\n')}\n</resources>\n`;

const LAUNCHER_ICON = { size: 108, scale: 72 / 20 };

const SPLASH_ICON = { size: 288, scale: SPLASH_MARK / PAIR_ON_TILE };

const android = (mark: MarkId, src: string): void => {
  const at = (name: string) => join(root, src, 'main/res', name);
  for (const look of ['production', 'staging'] as const) {
    const { tile, ink } = LOOKS[look];
    write(
      join(root, src, look, 'res/drawable/ic_launcher_foreground.xml'),
      drawable(mark, { ...LAUNCHER_ICON, ink }),
    );
    write(
      join(root, src, look, 'res/values/ic_launcher_background.xml'),
      colors({ ic_launcher_background: tile }),
    );
  }
  write(
    at('drawable/splash_mark.xml'),
    drawable(mark, { ...SPLASH_ICON, ink: '@color/splash_ink' }),
  );
  for (const [folder, { page, ink: splash }] of [
    ['values', SCHEMES.light],
    ['values-night', SCHEMES.dark],
  ] as const)
    write(
      at(`${folder}/splash.xml`),
      colors({ splash_page: page, splash_ink: splash }),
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
  else if ('mac' in target) await mac(target.mark, target.mac);
  else if ('pwa' in target) await pwa(target.mark, target.pwa, target.look);
  else if ('ios' in target) await ios(target.mark, target.ios);
  else android(target.mark, target.android);
}

console.log(`brand: wrote ${written.length} files\n  ${written.join('\n  ')}`);
