import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { Schema } from 'effect';
import { AppManifest, MANIFEST_PATH } from '../../manifest/index.ts';

const copy = (from: string, to: string) => {
  mkdirSync(dirname(to), { recursive: true });
  copyFileSync(from, to);
};

/**
 * Copies the website built in `dist` into `into`, for a native app to carry.
 *
 * Only what its `/__manifest.json` lists goes, with the manifest itself, and
 * its `entry` again as `index.html`, which a native app opens every page
 * with. It answers the manifest, and fails when there is none, or when the
 * website is not built for `/`.
 */
export const copyWebsite = (dist: string, into: string): AppManifest => {
  const file = join(dist, MANIFEST_PATH);
  if (!existsSync(file))
    throw new Error(`${file} is missing: build the website first.`);
  const manifest = Schema.decodeUnknownSync(AppManifest)(
    JSON.parse(readFileSync(file, 'utf8')),
  );
  if (manifest.entry.lastIndexOf('/') !== 0)
    throw new Error(
      `the website opens at ${manifest.entry}: a native app needs it built for /.`,
    );
  rmSync(into, { recursive: true, force: true });
  for (const { path } of manifest.files)
    copy(join(dist, path), join(into, path));
  copy(file, join(into, MANIFEST_PATH));
  copy(join(dist, manifest.entry), join(into, 'index.html'));
  return manifest;
};
