import type {
  Folder,
  FolderListing,
} from '../../../server/rpc/projects/contract/index.js';

export const HOME = '/Users/ada';

type Kind = Folder['kind'];

const kinds: Readonly<Record<string, Kind>> = {
  [`${HOME}/code/kestack`]: 'monorepo',
  [`${HOME}/code/pocket-notes`]: 'package',
  [`${HOME}/code/old-site`]: 'package',
  [`${HOME}/code/weather-clock`]: 'package',
  [`${HOME}/code/shop-front`]: 'monorepo',
};

const inside: Readonly<Record<string, ReadonlyArray<string>>> = {
  [HOME]: ['code', 'Desktop', 'Documents', 'Downloads', 'Pictures', '.config'],
  [`${HOME}/code`]: [
    'kestack',
    'old-site',
    'pocket-notes',
    'shop-front',
    'sketches',
    'weather-clock',
  ],
  [`${HOME}/code/sketches`]: [],
};

export const kindAt = (path: string): Kind => kinds[path] ?? null;

export const listingAt = (
  asked: string | null,
  query: string,
  hidden: boolean,
): FolderListing => {
  const path = asked ?? HOME;
  return {
    path,
    home: HOME,
    parent: path === HOME ? null : path.slice(0, path.lastIndexOf('/')),
    kind: kindAt(path),
    folders: (inside[path] ?? [])
      .filter((name) => hidden || !name.startsWith('.'))
      .filter((name) => name.toLowerCase().includes(query.toLowerCase()))
      .map((name) => ({
        name,
        path: `${path}/${name}`,
        link: false,
        kind: kindAt(`${path}/${name}`),
      })),
    truncated: false,
  };
};
