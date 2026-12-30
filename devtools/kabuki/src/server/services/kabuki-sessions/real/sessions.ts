import { Clock, Effect, Layer, Option, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';
import { Sessions } from './actor-sessions/index.ts';
import type { Session } from './actor-sessions/index.ts';
import { KabukiSessionNotFound } from '../../../rpc/sessions/contract/index.ts';
import type { KabukiSessionSummary } from '../../../rpc/sessions/contract/index.ts';
import { KabukiSessions } from '../contract/index.ts';
import type { Line } from '../contract/index.ts';

const ASKED = '5 seconds';
const REACH = '10 seconds';
const PAUSE = '100 millis';

const sessionSummary = ({
  state,
}: Pick<LiveInstance<typeof Session>, 'state'>): KabukiSessionSummary => {
  const { name, app, kind, isOnFakes, environment, url, origin, connectedAt } =
    state.line;
  return {
    name,
    app,
    kind,
    isOnFakes,
    environment,
    url,
    origin,
    connectedAt,
    status: state._tag,
    leftAt: state._tag === 'Reconnecting' ? state.since : null,
  };
};

const make = Effect.gen(function* () {
  const runtime = yield* Runtime.scoped(Sessions);
  const { root } = runtime;
  const summaries = () => root.children.sessions.map(sessionSummary);
  const held = (name: string) => root.child('sessions', name);
  const dialed = (
    line: Line,
    takeOver: boolean,
  ): Effect.Effect<'Connected' | 'Taken', unknown> =>
    Effect.gen(function* () {
      if ((yield* root.operations.open({ line })) === 'Opened')
        return 'Connected' as const;
      const session = held(line.name);
      return session === undefined
        ? yield* dialed(line, takeOver)
        : yield* session.operations.dial({ line, takeOver });
    });
  const waitEnd = (line: Line) => {
    const session = held(line.name);
    return session === undefined
      ? Effect.succeed('Dropped' as const)
      : session.operations
          .waitEnd({ line: line.id })
          .pipe(Effect.orElseSucceed(() => 'Dropped' as const));
  };
  const notFound = (name: string) =>
    new KabukiSessionNotFound({
      name,
      available: summaries().map((one) => one.name),
    });
  const reach = (name: string) => {
    const session = held(name);
    return session === undefined
      ? Effect.fail(notFound(name))
      : session.operations.reach({}).pipe(
          Effect.timeout(REACH),
          Effect.catchCause(() => Effect.fail(notFound(name))),
        );
  };
  return KabukiSessions.of({
    dial: (line, takeOver) =>
      dialed(line, takeOver).pipe(
        Effect.retry({ times: 2 }),
        Effect.timeout(ASKED),
        Effect.orElseSucceed(() => 'Failed' as const),
      ),
    drop: (line) =>
      Effect.flatMap(Clock.currentTimeMillis, (at) => {
        const session = held(line.name);
        return session === undefined
          ? Effect.void
          : Effect.ignore(session.operations.drop({ line: line.id, at }));
      }),
    move: (line, url) => {
      const session = held(line.name);
      return session === undefined
        ? Effect.void
        : Effect.ignore(session.operations.move({ line: line.id, url }));
    },
    waitEnd,
    list: Effect.sync(summaries),
    watch: Stream.unwrap(Effect.map(runtime.changes, Stream.fromQueue)).pipe(
      Stream.map(summaries),
    ),
    ask: (name, call) =>
      Effect.flatMap(reach(name), (line) =>
        Effect.raceFirst(
          call(line.client),
          Effect.andThen(waitEnd(line), Effect.fail(notFound(name))),
        ),
      ),
    follow: (name, call) =>
      Stream.forever(
        Stream.unwrap(
          Effect.map(reach(name), (line) =>
            call(line.client).pipe(
              Stream.concat(Stream.drain(Stream.fromEffect(waitEnd(line)))),
              Stream.interruptWhen(waitEnd(line)),
              Stream.catch(() =>
                Stream.drain(Stream.fromEffect(Effect.sleep(PAUSE))),
              ),
            ),
          ),
        ),
      ),
    waitGone: (name) => root.operations.waitGone({ name }).pipe(Effect.ignore),
    waitFor: (name, timeout) =>
      Stream.unwrap(Effect.map(runtime.changes, Stream.fromQueue)).pipe(
        Stream.map(() =>
          summaries().find(
            (one) => one.name === name && one.status === 'Connected',
          ),
        ),
        Stream.filter((one) => one !== undefined),
        Stream.runHead,
        Effect.flatMap((found) =>
          Option.isSome(found) ? Effect.succeed(found.value) : Effect.never,
        ),
        Effect.timeoutOrElse({
          duration: timeout,
          orElse: () => Effect.fail(notFound(name)),
        }),
      ),
  });
});

export const kabukiSessionsLayer: Layer.Layer<KabukiSessions> =
  Layer.effect(KabukiSessions)(make);
