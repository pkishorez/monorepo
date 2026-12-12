import { Effect, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import { BotPlugin } from '../../plugin.ts';
import { Rows } from './children/actor-rows/index.ts';
import {
  BotsShape,
  catalogueArgsOf,
  computerKeysOf,
  init,
  messagesArgsOf,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

const bot = Plugin.client(BotPlugin);

export const Bots = BotsShape.build({
  init,
  on: updates,
  workers,
  data: {
    messages: {
      args: messagesArgsOf,
      read: ({ args, set }) =>
        args.session === ''
          ? set(null)
          : !args.reachable
            ? Effect.void
            : Stream.runForEach(
                bot.on(args.computer).messages({ session: args.session }),
                set,
              ).pipe(Effect.ignore),
    },
    catalogue: {
      args: catalogueArgsOf,
      read: ({ args, set }) =>
        args.computer === ''
          ? set(null)
          : bot
              .on(args.computer)
              .apps()
              .pipe(
                Effect.flatMap(set),
                Effect.catch(() =>
                  set({
                    computers: [],
                    problem: 'Couldn’t reach that Computer to list its apps.',
                  }),
                ),
              ),
    },
  },
  children: {
    computers: Actor.child(Rows, {
      each: computerKeysOf,
      input: (_, computer) => ({ computer }),
      emits: { Seen: (seen) => ({ ...seen, _tag: 'Seen' }) },
    }),
  },
});

export const BotsView = View.make(Bots, (self) => <Body {...self} />);
