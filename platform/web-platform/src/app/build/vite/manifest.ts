import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PwaWritten } from '@kestack/kabuki/start/types';
import { Schema } from 'effect';
import { nativePluginVersions } from '../../../native/plugins/node/index.ts';
import type { AppConfig } from '../../config/index.ts';
import {
  AppManifest,
  MANIFEST_PATH,
  type ManifestFile,
} from '../../manifest/manifest.ts';

const fileOf = async (pwa: PwaWritten, path: string): Promise<ManifestFile> => {
  const bytes = await readFile(join(pwa.outDir, path.slice(pwa.base.length)));
  return {
    path,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    bytes: bytes.byteLength,
  };
};

const SHELL = '_shell.html';

const entryOf = (pwa: PwaWritten): string => {
  const shell = `${pwa.base}${SHELL}`;
  if (!pwa.precache.some(({ url }) => url === shell))
    throw new Error(`web-platform: the build has no ${shell} to open pages.`);
  return shell;
};

export const manifestOf = async (
  config: AppConfig,
  pwa: PwaWritten,
): Promise<AppManifest> =>
  Schema.decodeUnknownSync(AppManifest)({
    app: config.id,
    version: pwa.buildId,
    builtAt: pwa.builtAt,
    files: await Promise.all(pwa.precache.map(({ url }) => fileOf(pwa, url))),
    entry: entryOf(pwa),
    plugins: nativePluginVersions(pwa.root),
  });

/**
 * Writes `/__manifest.json` when the app at `pwa.root` has an `app.config.ts`:
 * `pwa(options, { written: writeManifest })`, for a site that does not use `app()`.
 */
export const writeManifest = async (pwa: PwaWritten): Promise<void> => {
  const file = join(pwa.root, 'app.config.ts');
  if (!existsSync(file)) return;
  const module = (await import(pathToFileURL(file).href)) as {
    default?: AppConfig;
  };
  if (!module.default) throw new Error('app.config.ts has no default export.');
  const manifest = await manifestOf(module.default, pwa);
  await writeFile(
    join(pwa.outDir, MANIFEST_PATH.slice(1)),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
};
