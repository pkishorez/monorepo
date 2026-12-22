import { Clock, Effect, Exit } from 'effect';
import type { Duration } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import type { TabClient } from '../../../../../../rpc/contract/index.ts';
import type { Line } from '../../../../../../rpc/contract/index.ts';
import type { SessionShape } from './shape.ts';

type Self = SelfOf<typeof SessionShape>;

const ASKED = '1 second';
const BEAT = '5 seconds';
const MISSES = 2;
const GRACE = '30 seconds';

const answers = (client: TabClient, within: Duration.Input) =>
  client
    .ping()
    .pipe(Effect.timeout(within), Effect.exit, Effect.map(Exit.isSuccess));

const missed = (client: TabClient, times: number): Effect.Effect<void> =>
  times === MISSES
    ? Effect.void
    : Effect.sleep(BEAT).pipe(
        Effect.andThen(answers(client, BEAT)),
        Effect.flatMap((answered) => missed(client, answered ? 0 : times + 1)),
      );

export const listen = (self: Self, line: string) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    yield* missed(state.line.client, 0);
    const at = yield* Clock.currentTimeMillis;
    yield* self.send({ _tag: 'Dropped', line, at });
  });

export const waitForReturn = (self: Self) =>
  Effect.sleep(GRACE).pipe(Effect.andThen(self.send({ _tag: 'GraceEnded' })));

export const dial = (
  self: Self,
  { line, takeOver }: { readonly line: Line; readonly takeOver: boolean },
) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    if (
      state._tag === 'Connected' &&
      !takeOver &&
      (yield* answers(state.line.client, ASKED))
    )
      return 'Taken' as const;
    yield* self.send({ _tag: 'Dialed', line, over: state.line.id });
    const after = yield* self.get;
    return after.state._tag === 'Connected' && after.state.line.id === line.id
      ? ('Connected' as const)
      : ('Taken' as const);
  });

export const waitEnd = (self: Self, { line }: { readonly line: string }) =>
  Effect.map(
    self.until(
      ({ state }) => state._tag !== 'Connected' || state.line.id !== line,
    ),
    ({ state }) =>
      state._tag === 'Connected'
        ? ('TakenOver' as const)
        : ('Dropped' as const),
  );

export const reach = (self: Self) =>
  Effect.map(
    self.until(({ state }) => state._tag === 'Connected'),
    ({ state }) => state.line,
  );
