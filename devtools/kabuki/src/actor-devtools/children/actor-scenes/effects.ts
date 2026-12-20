import { Effect, Schedule, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import type {
  FakeNow,
  Told,
} from '../../../services/kabuki-session/contract/index.ts';
import { KabukiSession } from '../../../services/kabuki-session/contract/index.ts';
import type { ScenesShape } from './shape.ts';

type Self = SelfOf<typeof ScenesShape>;

const AWAY = 'The app did not answer.';

const refused = (problem: string) =>
  Effect.succeed({ _tag: 'Refused' as const, problem });

export const play = Command.make('play', {
  args: Schema.Struct({ id: Schema.String }),
  run: ({ id }) =>
    Effect.flatMap(KabukiSession, (session) => session.play({ id })).pipe(
      Effect.map((report) => ({ _tag: 'Reported' as const, report })),
      Effect.catchTags({
        SceneRefused: ({ reason }) => refused(reason),
        RpcClientError: () => refused(AWAY),
      }),
    ),
});

export const startOver = Command.make('startOver', {
  args: Schema.Struct({}),
  run: () =>
    Effect.flatMap(KabukiSession, (session) => session.startOver()).pipe(
      Effect.catch(() =>
        Effect.succeed({ _tag: 'Unanswered' as const, problem: AWAY }),
      ),
    ),
});

export const listScenes = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) => session.scenes()).pipe(
    Effect.flatMap((scenes) => self.send({ _tag: 'Listed', scenes })),
    Effect.retry(Schedule.spaced('2 seconds')),
    Effect.ignore,
  );

const movedIn = (first: Told, next: Told) =>
  next.epoch !== first.epoch || next.entries.some(({ changed }) => changed);

const valuesOf = (fakes: ReadonlyArray<FakeNow>) =>
  JSON.stringify(fakes.map(({ name, value }) => [name, value]));

const changedAfterFirst = <A>(
  stream: Stream.Stream<A, unknown>,
  moved: (first: A, next: A) => boolean,
) =>
  Stream.mapAccum(
    stream,
    () => null as A | null,
    (first, next) =>
      first === null ? [next, [false]] : [first, [moved(first, next)]],
  ).pipe(Stream.filter((one) => one));

export const watchMoves = (self: Self) =>
  Effect.flatMap(KabukiSession, (session) =>
    Stream.merge(
      changedAfterFirst(session.history({}), movedIn),
      changedAfterFirst(
        session.world(),
        (first, next) => valuesOf(first) !== valuesOf(next),
      ),
    ).pipe(Stream.runHead),
  ).pipe(
    Effect.flatMap((moved) =>
      moved._tag === 'Some' ? self.send({ _tag: 'MovedOn' }) : Effect.void,
    ),
    Effect.retry(Schedule.spaced('2 seconds')),
    Effect.ignore,
  );
