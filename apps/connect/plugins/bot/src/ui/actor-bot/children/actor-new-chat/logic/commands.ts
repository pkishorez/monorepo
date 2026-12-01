import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { clientOf } from '@kestack/connect/plugin';
import { Replica } from '@kestack/std-toolkit/replica';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import {
  BotReplica,
  encodeChat,
  failedOf,
  instanceAt,
} from '../../../logic/shared/index.ts';
import { CreateArgs } from './shared/index.ts';

const Create = Replica.mutation('CreateChat', {
  uses: [BotReplica],
  into: ({ key }: typeof CreateArgs.Type) => [BotReplica.at(key)],
  run: ({ key, id, mcps, web }) =>
    Effect.gen(function* () {
      const bot = yield* clientOf(BotPlugin, instanceAt(key));
      const made = yield* bot
        .Create({ id, mcps, web })
        .pipe(
          Effect.mapError(
            () =>
              new Error(
                'Couldn’t start the chat. Check that its Computer is online, then try again.',
              ),
          ),
        );
      return [yield* encodeChat(made)];
    }).pipe(Effect.scoped),
});

export const create = Command.make('create', {
  args: CreateArgs,
  run: (args) =>
    Effect.map(Effect.exit(Create(args)), (exit) => ({
      _tag: 'Created' as const,
      args,
      failed: failedOf(exit),
    })),
});
