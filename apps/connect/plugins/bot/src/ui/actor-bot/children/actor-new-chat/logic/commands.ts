import { Effect, Schema } from 'effect';
import { clientOf } from '@kestack/connect/plugin';
import type { Entity } from '@kestack/std-toolkit/core';
import { Action } from '@kestack/std-toolkit/replica';
import { BotPlugin } from '../../../../../server/rpc/contract/index.ts';
import { Session } from '../../../../../server/rpc/bot/contract/index.ts';
import { BotReplica } from '../../../logic/shared/index.ts';
import { CreateArgs } from './shared/index.ts';

const encodeSession = Schema.encodeEffect(Session.entity);

export const create = Action.make('Created', {
  args: CreateArgs,
  run: ({ computer, id, mcps }) =>
    Effect.gen(function* () {
      const bot = yield* BotReplica.get(computer);
      const client = yield* clientOf(BotPlugin, computer);
      const made = yield* client
        .Create({ id, mcps })
        .pipe(
          Effect.mapError(
            () =>
              new Error(
                'Couldn’t start the chat. Check that the Computer is online, then try again.',
              ),
          ),
        );
      const stored = yield* encodeSession(made);
      yield* bot.confirm([stored as Entity<unknown>]);
    }),
});
