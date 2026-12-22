import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../../../../../services/kabuki-session/contract/index.ts';
import { AGAIN } from '../../../../../../../server/rpc/contract/index.ts';
import type { InstanceShape } from './shape.ts';

type Self = SelfOf<typeof InstanceShape>;

const failing = (self: Self, problem: string) => () =>
  self.send({ _tag: 'Failed', problem });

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

export const lookAgain = (self: Self, address: string) => {
  const lost = failing(
    self,
    'The app stopped answering what this Actor holds.',
  );
  return Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(
      Stream.concat(Stream.make(null), session.history({})).pipe(
        Stream.switchMap(() =>
          Stream.fromEffect(
            session.look({ address }).pipe(
              Effect.catchTags({
                InstanceNotFound: () => Effect.succeed(null),
                StepNotFound: () => Effect.succeed(null),
              }),
            ),
          ),
        ),
      ),
      (looked) =>
        looked === null ? Effect.void : self.send({ _tag: 'Seen', looked }),
    ),
  ).pipe(Effect.tapError(lost), Effect.retry(AGAIN), Effect.catch(lost));
};

export const hearActions = (self: Self, address: string) => {
  const lost = failing(
    self,
    'The app stopped answering what this Actor takes.',
  );
  return Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.actions({ address }), (actions) =>
      self.send({ _tag: 'Listed', address, actions }),
    ),
  ).pipe(Effect.tapError(lost), Effect.retry(AGAIN), Effect.catch(lost));
};
