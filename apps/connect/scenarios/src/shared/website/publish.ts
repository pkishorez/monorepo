import { cp, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { folderFor, onlineFolder, versionInScript } from './websites.ts';
import type { Version, Website } from './websites.ts';

export const publish = async <W extends Website>(
  website: W,
  version: Version<W>,
) => {
  const online = onlineFolder(website);
  await rm(online, { recursive: true, force: true });
  await cp(folderFor(website, version), online, { recursive: true });
};

export const publishWithoutScript = async <W extends Website>(
  website: W,
  version: Version<W>,
) => {
  await publish(website, version);
  const assets = join(onlineFolder(website), 'assets');
  const script = (await readdir(assets)).find(
    (file) => versionInScript(`/assets/${file}`) === version,
  );
  if (script === undefined) throw new Error(`${version} has no script.`);
  await rm(join(assets, script));
};
