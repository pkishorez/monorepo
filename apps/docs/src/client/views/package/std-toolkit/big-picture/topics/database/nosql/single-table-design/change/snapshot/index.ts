import type { Topic } from '../../../../../../../../../shared/big-picture/index.ts';
import { persistentOrDisposable } from './persistent-or-disposable/index.ts';
import { SnapshotFilm } from './film.tsx';

export const snapshot: Topic = {
  name: 'Snapshot',
  colour: 'ice',
  film: SnapshotFilm,
  inside: [
    'So std-toolkit takes a [snapshot]: a small file that remembers every schema you shipped.',
    'Now someone [changes] a schema in the code.',
    'From the changed code comes a [new snapshot|new].',
    'Before you ship, a test puts the old one and the new one [side by side|compare].',
    'If they are the [same], you can ship.',
    'If not, it asks one question: can the rows that are already saved still be [read]?',
    'Say you added a version. The old rows can still be read, so you [update] the snapshot, and ship.',
    'But say you [edited] an old version, and its rows no longer fit. That is a breaking change, and the test [fails].',
    'The [table] keeps a snapshot too, so this is checked again before your new code uses it.',
  ],
  back: 'And for the really big changes, there is the explicit way: a [migration].',
  nested: [persistentOrDisposable],
};
