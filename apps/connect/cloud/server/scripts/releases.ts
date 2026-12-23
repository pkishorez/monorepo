import {
  cpSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import launcher from '../../../launcher/package.json' with { type: 'json' };

const built = new URL('../../../connect/server/dist/', import.meta.url);
const dist = new URL('../dist/', import.meta.url);

const { file, ...release } = JSON.parse(
  readFileSync(new URL('release.json', built), 'utf8'),
) as Record<'file' | 'version' | 'sha256' | 'needsLauncher', string> & {
  readonly provides: Record<string, string>;
};

const folder = `releases/connect/${release.version}/`;
const site = new URL('site/', dist);

rmSync(site, { recursive: true, force: true });
mkdirSync(new URL(folder, site), { recursive: true });
cpSync(new URL(file, built), new URL(`${folder}${file}`, site));
writeFileSync(
  new URL('releases.json', dist),
  JSON.stringify({
    connect: [{ ...release, path: `/${folder}${file}` }],
    launcher: { version: launcher.version },
  }),
);
