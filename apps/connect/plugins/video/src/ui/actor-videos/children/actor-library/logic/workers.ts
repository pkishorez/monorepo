import { Effect } from 'effect';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { sectionsOf, type LibraryShape } from './shared/index.ts';

const firstOf = (data: InstanceOf<typeof LibraryShape>) =>
  sectionsOf(data).flatMap(({ instances }) =>
    instances.flatMap(({ videos }) =>
      videos.map(({ key, id }) => ({ key, id })),
    ),
  )[0] ?? null;

export const workers: WorkersOf<typeof LibraryShape> = {
  openFirst: {
    while: (self) => self.props.current === null && firstOf(self) !== null,
    run: (self) =>
      Effect.flatMap(self.get, (now) => {
        const first = firstOf(now);
        return first === null
          ? Effect.void
          : self.send({ _tag: 'FirstFound', ...first });
      }),
  },
};
