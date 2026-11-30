import { Effect, Stream } from 'effect';
import type { InstanceOf, WorkersOf } from '@kestack/kabuki/types';
import { clientOf } from '@kestack/connect/plugin';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import { instanceAt } from '../../../logic/shared/index.ts';
import { chosenOf } from './shared/index.ts';
import type { NewChatShape } from './shared/index.ts';

const listingOn = (data: InstanceOf<typeof NewChatShape>) => {
  const chosen = chosenOf(data);
  return chosen !== null && chosen.reachable && data.model.unlisted === null
    ? [chosen.id]
    : [];
};

export const workers: WorkersOf<typeof NewChatShape> = {
  mcps: {
    each: listingOn,
    run: (self, computer) =>
      Effect.gen(function* () {
        const bot = yield* clientOf(BotPlugin, instanceAt(computer));
        yield* Stream.runForEach(bot.Mcps(), (mcps) =>
          self.send({ _tag: 'McpsListed', mcps }),
        );
      }).pipe(
        Effect.scoped,
        Effect.catch(() =>
          self.send({
            _tag: 'McpsUnlisted',
            reason: 'Couldn’t list the MCPs your Computers offer.',
          }),
        ),
      ),
  },
};
