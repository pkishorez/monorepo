import { Effect, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import { AGAIN } from '../../../server/rpc/contract/index.ts';
import { DialAsked } from '../../../server/rpc/session/contract/index.ts';
import type { LinkShape } from './shape.ts';

const failed = (problem: string) => () =>
  Effect.succeed({ _tag: 'Failed' as const, problem });

export const hearLink = (self: SelfOf<typeof LinkShape>) => {
  const lost = () =>
    self.send({
      _tag: 'Failed',
      problem: 'The app stopped saying what DevTools sees.',
    });
  return Effect.flatMap(KabukiSession, (session) =>
    Stream.runForEach(session.link(), (link) =>
      self.send({ _tag: 'Heard', link }),
    ),
  ).pipe(Effect.tapError(lost), Effect.retry(AGAIN), Effect.catch(lost));
};

export const takeOver = Command.make('takeOver', {
  run: () =>
    Effect.flatMap(KabukiSession, (session) => session.takeOver()).pipe(
      Effect.as(undefined),
      Effect.catch(failed('The name could not be taken over.')),
    ),
});

export const rename = Command.make('rename', {
  run: () =>
    Effect.flatMap(KabukiSession, (session) => session.rename({})).pipe(
      Effect.as(undefined),
      Effect.catch(failed('A new name could not be asked for.')),
    ),
});

export const retry = Command.make('retry', {
  run: () =>
    Effect.flatMap(KabukiSession, (session) => session.retry()).pipe(
      Effect.as(undefined),
      Effect.catch(failed('DevTools could not be dialed again.')),
    ),
});

export const dialAt = Command.make('dialAt', {
  args: DialAsked,
  run: (asked) =>
    Effect.flatMap(KabukiSession, (session) => session.dialAt(asked)).pipe(
      Effect.as(undefined),
      Effect.catch(failed('The new URL could not be dialed.')),
    ),
});
