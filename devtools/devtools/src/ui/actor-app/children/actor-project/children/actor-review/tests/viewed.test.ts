import { Effect } from 'effect';
import { describe, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Diff } from '../children/actor-diff/index.js';
import { Tree } from '../children/actor-tree/index.js';

const SOURCE = { _tag: 'PullRequest', number: 214 } as const;
const OPEN = 'src/open.ts';
const OTHER = 'src/other.ts';

const diff = <A>(
  kind: 'file' | 'folder',
  use: (s: Effect.Success<ReturnType<typeof Story.make<typeof Diff>>>) => A,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(
        Story.make(Diff, {
          props: {
            project: 'kestack',
            source: SOURCE,
            at: SOURCE,
            kind,
            path: kind === 'file' ? OPEN : 'src',
            section: kind === 'file' ? null : OPEN,
          },
        }),
        use,
      ),
    ),
  );

const tree = <A>(
  use: (s: Effect.Success<ReturnType<typeof Story.make<typeof Tree>>>) => A,
) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(
        Story.make(Tree, {
          props: {
            project: 'kestack',
            source: SOURCE,
            opened: OPEN,
            active: OPEN,
          },
        }),
        use,
      ),
    ),
  );

describe('marking the open file viewed opens the next', () => {
  it('from the Viewed button in the diff’s header', () =>
    diff('file', (s) => {
      s.send({ _tag: 'Marked', paths: [OPEN], reviewed: true }).emitted({
        _tag: 'Viewed',
        path: OPEN,
      });
    }));

  it('from “Viewed, next” in the footer, and the v key', () =>
    diff('file', (s) => {
      s.send({ _tag: 'ViewedNext' }).emitted({ _tag: 'Viewed', path: OPEN });
    }));

  it('from the check of the open file in a folder’s review', () =>
    diff('folder', (s) => {
      s.send({ _tag: 'Marked', paths: [OPEN], reviewed: true }).emitted({
        _tag: 'Viewed',
        path: OPEN,
      });
      s.send({ _tag: 'ViewedNext' }).emitted({ _tag: 'Viewed', path: OPEN });
    }));

  it('from the tree’s check of the open file', () =>
    tree((s) => {
      s.send({ _tag: 'Marked', path: OPEN, reviewed: true }).emitted({
        _tag: 'Viewed',
        path: OPEN,
      });
    }));

  it('but only marks another file, and never moves on unchecking', () => {
    tree((s) => {
      s.send({ _tag: 'Marked', path: OTHER, reviewed: true });
      s.send({ _tag: 'Marked', path: OPEN, reviewed: false });
    });
    return diff('folder', (s) => {
      s.send({ _tag: 'Marked', paths: [OTHER], reviewed: true });
      s.send({ _tag: 'Marked', paths: [OPEN], reviewed: false });
    });
  });
});
