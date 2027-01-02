import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { hear } from '../../../../shared/index.ts';
import type { AsksShape } from './shape.ts';

export const talk = (self: SelfOf<typeof AsksShape>, talkId: string) =>
  Effect.gen(function* () {
    const { chatId, title, computer } = (yield* self.get).props;
    yield* hear(
      { talkId, title, computerId: computer.computerId, chatId },
      {
        until: self.until(({ state }) => state._tag === 'Finishing'),
        tell: (said) =>
          self.send(
            said._tag === 'Written'
              ? { _tag: 'Written', words: said.words }
              : said,
          ),
        notWritten: ({ why, words }) =>
          self.send({ _tag: 'NotWritten', why, words }),
      },
    );
  });
