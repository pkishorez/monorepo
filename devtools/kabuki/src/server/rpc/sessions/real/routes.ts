import { Effect, Layer, Queue, Stream } from 'effect';
import { HttpRouter, HttpServerRequest, HttpServerResponse } from 'effect/http';
import { RpcServer } from 'effect/rpc';
import type { Rpc, RpcGroup } from 'effect/rpc';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import type { KabukiSessionCalls } from '../../../../services/kabuki-session/contract/index.ts';
import { KabukiSessions } from '../../../services/kabuki-sessions/contract/index.ts';
import type { KabukiSessionsCalls } from '../../../services/kabuki-sessions/contract/index.ts';
import {
  SESSION_PATH,
  SESSIONS_PATH,
  serialization,
} from '../../contract/index.ts';
import type { TabClient } from '../../contract/index.ts';
import { KabukiSessionRpcs } from '../../session/contract/index.ts';
import {
  KabukiSessionNotFound,
  KabukiSessionsRpcs,
} from '../contract/index.ts';

export interface SessionsOptions {
  readonly origins: ReadonlyArray<string>;
}

type Answered = Layer.Layer<
  Rpc.ToHandler<RpcGroup.Rpcs<typeof KabukiSessionRpcs>>,
  never,
  KabukiSession
>;

const guarded =
  (origins: ReadonlySet<string>) =>
  <E, R>(answer: Effect.Effect<HttpServerResponse.HttpServerResponse, E, R>) =>
    Effect.flatMap(HttpServerRequest.HttpServerRequest, (request) => {
      const origin = request.headers.origin;
      return origin === undefined || origins.has(origin)
        ? answer
        : Effect.succeed(
            HttpServerResponse.text('Forbidden origin.', { status: 403 }),
          );
    });

const reaching = (
  sessions: KabukiSessionsCalls,
  name: string,
): KabukiSessionCalls => {
  const on = <A, E>(call: (client: TabClient) => Effect.Effect<A, E>) =>
    sessions
      .ask(name, call)
      .pipe(Effect.catchTag('KabukiSessionNotFound', Effect.die));
  const along = <A>(call: (client: TabClient) => Stream.Stream<A, unknown>) =>
    Stream.orDie(sessions.follow(name, call));
  return {
    history: (asked) => along((client) => client.history(asked)),
    step: (asked) => on((client) => client.step(asked)),
    look: (asked) => on((client) => client.look(asked)),
    outline: () => along((client) => client.outline()),
    actions: (asked) => along((client) => client.actions(asked)),
    mark: (asked) => along((client) => client.mark(asked)),
    send: (asked) => on((client) => client.send(asked)),
    world: () => along((client) => client.world()),
    moves: () => along((client) => client.moves()),
    move: (asked) =>
      Stream.callback((queue) =>
        Queue.into(
          on((client) =>
            Stream.runForEach(client.move(asked), (progress) =>
              Queue.offer(queue, progress),
            ),
          ),
          queue,
        ),
      ),
    control: (asked) => on((client) => client.control(asked)),
    startOver: () => on((client) => client.startOver()),
    link: () => along((client) => client.link()),
    scenes: () => on((client) => client.scenes()),
    play: (asked) => on((client) => client.play(asked)),
    flows: () => on((client) => client.flows()),
    playFlow: (asked) =>
      Stream.callback((queue) =>
        Queue.into(
          on((client) =>
            Stream.runForEach(client.playFlow(asked), (news) =>
              Queue.offer(queue, news),
            ),
          ),
          queue,
        ),
      ),
    setFlowSpeed: (asked) => on((client) => client.setFlowSpeed(asked)),
    evaluate: (asked) => on((client) => client.evaluate(asked)),
    takeOver: () => on((client) => client.takeOver()),
    rename: (asked) => on((client) => client.rename(asked)),
    retry: () => on((client) => client.retry()),
    dialAt: (asked) => on((client) => client.dialAt(asked)),
    pick: () => on((client) => client.pick()),
  };
};

export const sessionsRoutes = (options: SessionsOptions, answered: Answered) =>
  HttpRouter.use((router) =>
    Effect.gen(function* () {
      const sessions = yield* KabukiSessions;
      const guard = guarded(new Set(options.origins));

      const listed = yield* RpcServer.toHttpEffectWebsocket(
        KabukiSessionsRpcs,
      ).pipe(
        Effect.provide(
          yield* KabukiSessionsRpcs.toHandlers({
            list: () => sessions.list,
            watch: () => sessions.watch,
          }),
        ),
        Effect.provide(serialization),
      );
      yield* router.add('GET', SESSIONS_PATH, guard(listed));

      yield* router.add(
        'GET',
        SESSION_PATH,
        guard(
          Effect.gen(function* () {
            const name = (yield* HttpRouter.params).name ?? '';
            const available = (yield* sessions.list).map((one) => one.name);
            if (!available.includes(name))
              return yield* HttpServerResponse.json(
                new KabukiSessionNotFound({ name, available }),
                { status: 404 },
              );
            const handlers = yield* Layer.build(
              answered.pipe(
                Layer.provide(
                  Layer.succeed(KabukiSession)(reaching(sessions, name)),
                ),
              ),
            );
            const forwarded = yield* RpcServer.toHttpEffectWebsocket(
              KabukiSessionRpcs,
              { disableFatalDefects: true },
            ).pipe(Effect.provide(handlers), Effect.provide(serialization));
            return yield* Effect.raceFirst(
              forwarded,
              Effect.as(sessions.waitGone(name), HttpServerResponse.empty()),
            );
          }),
        ),
      );
    }),
  );
