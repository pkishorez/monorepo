import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { boardTable } from '../../db/index.ts';
import { type BoardShape, cardOf, inOrder, SHELF } from './shared/index.ts';

type Stored = Parameters<typeof cardOf>[0];

const everyCard = Effect.gen(function* () {
  const found: Array<Stored> = [];
  let after: Stored | undefined;
  while (true) {
    const { items, hasMore } = yield* boardTable.cards.query(
      'primary',
      { pk: { shelf: SHELF }, '>=': null },
      after === undefined ? {} : { after },
    );
    found.push(...items);
    after = items.at(-1);
    if (!hasMore || after === undefined) break;
  }
  return inOrder(found.filter(({ meta }) => meta._d !== true).map(cardOf));
});

export const reading: WorkersOf<typeof BoardShape, 'Opening'> = {
  read: {
    run: (self) =>
      Effect.flatMap(everyCard, (cards) =>
        self.send({ _tag: 'Opened', cards }),
      ).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'OpenFailed', why: Cause.pretty(cause) }),
        ),
      ),
  },
};
