import { cp, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

const BUILT = join(import.meta.dirname, '../../../dist');

const ONLINE = join(BUILT, 'online');

export const VERSIONS = ['first', 'second', 'third'] as const;

export type Version = (typeof VERSIONS)[number];

export const folderFor = (version: Version) => join(BUILT, version);

export const scriptNames = (version: Version) =>
  `assets/index-${version}-[hash].js`;

export const versionInScript = (address: string) =>
  VERSIONS.find((version) => address.includes(`/assets/index-${version}-`)) ??
  null;

export const publish = async (version: Version) => {
  await rm(ONLINE, { recursive: true, force: true });
  await cp(folderFor(version), ONLINE, { recursive: true });
};

export const publishWithoutScript = async (version: Version) => {
  await publish(version);
  const files = await readdir(join(ONLINE, 'assets'));
  const script = files.find(
    (file) => versionInScript(`/assets/${file}`) === version,
  );
  if (script === undefined) throw new Error(`${version} has no script.`);
  await rm(join(ONLINE, 'assets', script));
};
