import { existsSync } from 'node:fs';
import path from 'node:path';
import type { ClientAssets } from '../app/index.ts';

export const ENTRY = 'kabuki-start';

const EXTENSIONS = ['.tsx', '.ts', '.jsx', '.js', '.mts', '.mjs'];

const find = (root: string, name: string): string | undefined => {
  const at = path.resolve(root, name);
  if (path.extname(at) && existsSync(at)) return at;
  return EXTENSIONS.map((extension) => `${at}${extension}`).find((file) =>
    existsSync(file),
  );
};

export interface Files {
  readonly app: string;
  readonly statics: string | undefined;
}

export const findFiles = (
  root: string,
  options: { readonly app?: string; readonly static?: string },
): Files => {
  const app = find(root, options.app ?? 'src/app');
  if (!app)
    throw new Error(
      `[@kestack/kabuki/start] no app at ${path.join(root, options.app ?? 'src/app')}: write it, or name it in start({ app })`,
    );
  const statics = find(root, options.static ?? 'src/static.server');
  if (options.static && !statics)
    throw new Error(
      `[@kestack/kabuki/start] no statics at ${path.join(root, options.static)}`,
    );
  return { app, statics };
};

interface Chunk {
  readonly file: string;
  readonly name?: string;
  readonly isEntry?: boolean;
  readonly isDynamicEntry?: boolean;
  readonly imports?: ReadonlyArray<string>;
  readonly css?: ReadonlyArray<string>;
}

export type Manifest = Readonly<Record<string, Chunk>>;

const assetsOf = (manifest: Manifest, key: string, base: string) => {
  const styles = new Set<string>();
  const preloads = new Set<string>();
  const seen = new Set<string>();
  const walk = (at: string) => {
    if (seen.has(at)) return;
    seen.add(at);
    const chunk = manifest[at];
    if (!chunk) return;
    for (const css of chunk.css ?? []) styles.add(`${base}${css}`);
    for (const imported of chunk.imports ?? []) {
      const file = manifest[imported]?.file;
      if (file) preloads.add(`${base}${file}`);
      walk(imported);
    }
  };
  walk(key);
  return {
    script: `${base}${manifest[key]!.file}`,
    styles: [...styles],
    preloads: [...preloads],
  };
};

export const assetsFrom = (manifest: Manifest, base: string): ClientAssets => {
  const entries = Object.entries(manifest);
  const entry =
    entries.find(([, chunk]) => chunk.isEntry && chunk.name === ENTRY) ??
    entries.find(([, chunk]) => chunk.isEntry);
  if (!entry)
    throw new Error(
      '[@kestack/kabuki/start] the client build has no entry: is another plugin building the client?',
    );
  return {
    base,
    entry: assetsOf(manifest, entry[0], base),
    views: Object.fromEntries(
      entries
        .filter(([, chunk]) => chunk.isDynamicEntry)
        .map(([key]) => [key, assetsOf(manifest, key, base)]),
    ),
  };
};

const LAZY =
  /View\.lazy\(\s*[\w$.]+\s*,\s*\(\)\s*=>\s*import\(\s*(['"`])([^'"`]+)\1\s*\)\s*\)/g;

export const mentionsLazy = (code: string) => code.includes('View.lazy');

export const withIds = async (
  code: string,
  root: string,
  resolve: (specifier: string) => Promise<string | undefined>,
): Promise<string | undefined> => {
  const found = [...code.matchAll(LAZY)];
  if (found.length === 0) return undefined;
  let out = '';
  let at = 0;
  for (const match of found) {
    const resolved = await resolve(match[2]!);
    if (!resolved) continue;
    const id = path
      .relative(root, resolved.split('?')[0]!)
      .split(path.sep)
      .join('/');
    const end = match.index + match[0].length - 1;
    out += `${code.slice(at, end)}, { id: ${JSON.stringify(id)} })`;
    at = end + 1;
  }
  return at === 0 ? undefined : out + code.slice(at);
};
