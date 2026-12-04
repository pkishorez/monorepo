import { Clock, Effect, Layer } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { type BotTable, botTable } from '../../../../db/index.ts';
import type { BotShape } from '../../../logic/shared/index.ts';
import { Chats, type Ending, type ReplyKey } from '../contract/index.ts';

export const chatsOver = (self: SelfOf<typeof BotShape>) =>
  Layer.effect(
    Chats,
    Effect.gen(function* () {
      const table = yield* Effect.context<BotTable>();
      const told = <A, E>(effect: Effect.Effect<A, E, BotTable>) =>
        effect.pipe(
          Effect.provideContext(table),
          Effect.orDie,
          Effect.andThen(self.send({ _tag: 'Wrote' })),
        );
      return Chats.of({
        write: ({ chat, answer }: ReplyKey, parts) =>
          told(botTable.messages.getAndUpdate({ chat, id: answer }, { parts })),
        finish: ({ chat, answer }: ReplyKey, { state, problem }: Ending) =>
          told(
            Effect.gen(function* () {
              const now = yield* Clock.currentTimeMillis;
              yield* botTable.messages.getAndUpdate(
                { chat, id: answer },
                { state },
              );
              yield* botTable.chats.getAndUpdate(
                { id: chat },
                {
                  state: state === 'failed' ? 'failed' : 'idle',
                  problem,
                  lastActivity: now,
                },
              );
            }),
          ).pipe(Effect.uninterruptible),
      });
    }),
  );
