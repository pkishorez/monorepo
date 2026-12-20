import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { InsideShape } from './shape.ts';
import { AGAIN } from '../../../server/rpc/contract/index.ts';

type Self = SelfOf<typeof InsideShape>;

const refused = (problem: string) =>
  Effect.succeed({ _tag: 'Refused' as const, problem });

export const send = Command.make('send', {
  args: Schema.Struct({ to: Schema.String, message: Schema.Unknown }),
  run: (asked) =>
    Effect.flatMap(KabukiSession, (session) => session.send(asked)).pipe(
      Effect.flatMap((sent) =>
        sent === 'refused'
          ? refused('The app is stopped, so it took nothing.')
          : Effect.void,
      ),
      Effect.catchTags({
        InstanceNotFound: () => refused('It is gone.'),
        MessageRefused: ({ reason }) => refused(reason),
        Previewing: () =>
          refused('The app is showing an earlier step. Go back to now first.'),
        RpcClientError: () => refused('The app did not answer.'),
      }),
    ),
});

export const hearOutline = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.outline(), (root) =>
      self.send({ _tag: 'Heard', root }),
    ),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);

export const hearActions = (self: Self, address: string) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.actions({ address }), (actions) =>
      self.send({ _tag: 'Listed', actions }),
    ),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);

export const mark = (_: Self, address: string) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.runDrain(session.mark({ address })),
  ).pipe(Effect.retry(AGAIN), Effect.ignore);
