import { createHash } from 'node:crypto';
import { matchesGlob } from 'node:path/posix';
import type { PrecacheEntry } from '../../index.ts';

const DEFAULT_EXTENSIONS = new Set([
  '.js',
  '.mjs',
  '.css',
  '.woff',
  '.woff2',
  '.ttf',
  '.otf',
  '.eot',
]);

const extensionOf = (path: string): string => {
  const slash = path.lastIndexOf('/');
  const dot = path.lastIndexOf('.');
  return dot > slash ? path.slice(dot).toLowerCase() : '';
};

const isDefaultAsset = (path: string): boolean =>
  DEFAULT_EXTENSIONS.has(extensionOf(path));

const isHtml = (path: string): boolean => extensionOf(path) === '.html';

const isSourceMap = (path: string): boolean => extensionOf(path) === '.map';

const isStartFile = (path: string): boolean =>
  path.startsWith('_data/') ||
  path.startsWith('_kabuki/') ||
  path === 'sitemap.xml' ||
  path === 'robots.txt';

export const revisionOf = (bytes: Uint8Array): string =>
  createHash('sha256').update(bytes).digest('hex').slice(0, 16);

export const normalizeBase = (base: string): string => {
  const withLead = base.startsWith('/') ? base : `/${base}`;
  return withLead.endsWith('/') ? withLead : `${withLead}/`;
};

const urlOf = (path: string, base: string): string =>
  `${normalizeBase(base)}${path}`;

const outputPathOf = (url: string, base: string): string | null => {
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('//')) return null;
  const path = (url.split(/[?#]/)[0] ?? '').replace(/^\.\//, '');
  if (!path.startsWith('/')) return path;
  const prefix = normalizeBase(base);
  return path.startsWith(prefix) ? path.slice(prefix.length) : path.slice(1);
};

export interface OutputFile {
  readonly path: string;
  readonly bytes: Uint8Array;
}

export interface Selection {
  readonly entries: ReadonlyArray<PrecacheEntry>;
  readonly bytes: number;
}

const entryOf = (file: OutputFile, url: string): PrecacheEntry => ({
  url,
  revision: revisionOf(file.bytes),
  bytes: file.bytes.byteLength,
});

const selection = (
  picked: ReadonlyArray<readonly [OutputFile, string]>,
): Selection => ({
  entries: picked.map(([file, url]) => entryOf(file, url)),
  bytes: picked.reduce((sum, [file]) => sum + file.bytes.byteLength, 0),
});

export const selectAssets = (
  files: ReadonlyArray<OutputFile>,
  options: {
    readonly include: ReadonlyArray<string>;
    readonly exclude: ReadonlyArray<string>;
    readonly iconUrls: ReadonlyArray<string>;
    readonly base: string;
  },
): Selection & { readonly missingIcons: ReadonlyArray<string> } => {
  const matches = (globs: ReadonlyArray<string>, path: string) =>
    globs.some((glob) => matchesGlob(path, glob));
  const iconPaths = new Map(
    options.iconUrls.flatMap((url) => {
      const path = outputPathOf(url, options.base);
      return path === null ? [] : [[path, url] as const];
    }),
  );
  const picked = files.filter(
    (file) =>
      !isHtml(file.path) &&
      !isStartFile(file.path) &&
      !matches(options.exclude, file.path) &&
      (matches(options.include, file.path) ||
        iconPaths.has(file.path) ||
        (isDefaultAsset(file.path) && !isSourceMap(file.path))),
  );
  const present = new Set(files.map((file) => file.path));
  return {
    ...selection(picked.map((file) => [file, urlOf(file.path, options.base)])),
    missingIcons: [...iconPaths]
      .filter(([path]) => !present.has(path))
      .map(([, url]) => url),
  };
};
