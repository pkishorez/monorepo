import { Effect, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import { clientOf } from '@kestack/connect/plugin';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import { instanceAt } from '../../../logic/shared/index.ts';
import type { ChatShape } from './shared/index.ts';

export const workers: WorkersOf<typeof ChatShape> = {
  mcps: {
    while: ({ model, props }) =>
      props.block === null && model.unlisted === null,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const bot = yield* clientOf(BotPlugin, instanceAt(model.key));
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
