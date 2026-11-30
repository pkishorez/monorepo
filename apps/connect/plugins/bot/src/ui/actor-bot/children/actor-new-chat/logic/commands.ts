import { Effect } from 'effect';
import { Command } from '@kestack/kabuki';
import { clientOf } from '@kestack/connect/plugin';
import { Replica } from '@kestack/std-toolkit/replica';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import {
  BotReplica,
  encodeSession,
  failedOf,
  instanceAt,
} from '../../../logic/shared/index.ts';
import { CreateArgs } from './shared/index.ts';

const Create = Replica.mutation('Create', {
  uses: [BotReplica],
  into: ({ computer }: typeof CreateArgs.Type) => [BotReplica.at(computer)],
  run: ({ computer, id, mcps }) =>
    Effect.gen(function* () {
      const client = yield* clientOf(BotPlugin, instanceAt(computer));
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
      return [yield* encodeSession(made)];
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
