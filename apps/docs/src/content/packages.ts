import type { Contents } from './contents.ts';
import { DUNE_CONTENTS } from './dune.ts';
import { KABUKI_CONTENTS } from './kabuki.ts';
import { STD_TOOLKIT_CONTENTS } from './std-toolkit.ts';
import { WEB_PLATFORM_CONTENTS } from './web-platform.ts';

export type Shelf = 'library' | 'app';

export const SHELVES: ReadonlyArray<{
  readonly id: Shelf;
  readonly title: string;
}> = [
  { id: 'library', title: 'Libraries' },
  { id: 'app', title: 'Apps' },
];

export type Package = {
  readonly id: 'kabuki' | 'std-toolkit' | 'web-platform' | 'dune';
  readonly shelf: Shelf;
  readonly name: string;
  readonly kind: string;
  readonly pitch: string;
  readonly code: string;
  readonly contents: Contents;
};

export const PACKAGES: ReadonlyArray<Package> = [
  {
    id: 'kabuki',
    shelf: 'library',
    name: 'kabuki',
    kind: 'framework',
    pitch: 'Logic, composed as a tree of Actors.',
    code: 'foundation/kabuki',
    contents: KABUKI_CONTENTS,
  },
  {
    id: 'std-toolkit',
    shelf: 'library',
    name: 'std-toolkit',
    kind: 'data',
    pitch: 'Sync engine built for single-table design.',
    code: 'foundation/toolkits/std-toolkit',
    contents: STD_TOOLKIT_CONTENTS,
  },
  {
    id: 'web-platform',
    shelf: 'library',
    name: 'web-platform',
    kind: 'ui',
    pitch: 'Every screen, built from a few primitives.',
    code: 'platform/web-platform',
    contents: WEB_PLATFORM_CONTENTS,
  },
  {
    id: 'dune',
    shelf: 'library',
    name: 'dune',
    kind: 'graphics',
    pitch: 'Real, interactive HTML, lit by shaders.',
    code: 'foundation/web/dune',
    contents: DUNE_CONTENTS,
  },
];

export const packageOf = (id: Package['id']): Package =>
  PACKAGES.find((entry) => entry.id === id)!;

export const shelved = (): ReadonlyArray<{
  readonly id: Shelf;
  readonly title: string;
  readonly packages: ReadonlyArray<Package>;
}> =>
  SHELVES.map((shelf) => ({
    ...shelf,
    packages: PACKAGES.filter((entry) => entry.shelf === shelf.id),
  })).filter((shelf) => shelf.packages.length > 0);
