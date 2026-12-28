import {
  Deferred,
  Duration,
  Effect,
  Equal,
  Exit,
  identity,
  Layer,
  Option,
  PubSub,
  RcMap,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import {
  Codex,
  CodexError,
  NotLive,
  type Method,
  type Mode,
  type Params,
  type TurnInput,
} from '../contract/index.ts';
import { Driver, type Connection } from './driver.ts';
import {
  type Instance,
  make as makeInstance,
  type Settings,
} from './instance.ts';
import type { Own } from './out.ts';

export interface Options {
  readonly linger?: Duration.Input;
}

type Open = Effect.Effect<Instance, CodexError, Scope.Scope>;

type Restore = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
) => Effect.Effect<A, E, R>;

interface Opening {
  readonly id: string;
  readonly open: Open;
  readonly settings: Settings;
  readonly mode?: Mode | undefined;
}

interface Held {
  readonly instance: Instance;
  readonly release: Effect.Effect<void>;
}

const settingsOf = (thread: Settings | undefined): Settings => ({
  ...(thread?.config === undefined ? {} : { config: thread.config }),
  ...(thread?.baseInstructions === undefined
    ? {}
    : { baseInstructions: thread.baseInstructions }),
  ...(thread?.developerInstructions === undefined
    ? {}
    : { developerInstructions: thread.developerInstructions }),
});

const suits = (now: Settings, wanted: Settings): boolean =>
  Equal.equals({ ...now, ...wanted }, now);

export const make = (options: Options = {}) =>
  Effect.gen(function* () {
    const driver = yield* Driver;
    const instances = new Map<string, Instance>();
    const openers = new Map<string, Open>();
    const own = yield* PubSub.unbounded<Own>();

    const map: RcMap.RcMap<string, Instance, CodexError> = yield* RcMap.make({
      lookup: (id: string) =>
        Effect.gen(function* () {
          const open = openers.get(id);
          if (open === undefined)
            return yield* new CodexError({
              message: `Nothing opens Codex thread ${id}`,
            });
          const instance = yield* open;
          instances.set(id, instance);
          const forget = Effect.sync(() => {
            if (instances.get(id) === instance) instances.delete(id);
          });
          yield* Effect.addFinalizer(() => forget);
          yield* Deferred.await(instance.gone).pipe(
            Effect.andThen(forget),
            Effect.forkScoped,
          );
          return instance;
        }),
      idleTimeToLive: options.linger ?? Duration.seconds(30),
    });

    const opened = (
      connection: Connection,
      id: string,
      answer: { readonly cwd: string; readonly model: string },
      settings: Settings,
    ) =>
      makeInstance(connection, {
        id,
        cwd: answer.cwd,
        model: answer.model,
        settings,
        tell: (one) => Effect.asVoid(PubSub.publish(own, one)),
        hold: Effect.gen(function* () {
          const scope = yield* Scope.make();
          yield* RcMap.get(map, id).pipe(Scope.provide(scope), Effect.ignore);
          return Scope.close(scope, Exit.void);
        }),
      });

    const hold = (
      send: Opening,
      restore: Restore,
      retried = false,
    ): Effect.Effect<Held, CodexError> =>
      Effect.gen(function* () {
        const { id, open, settings, mode } = send;
        const scope = yield* Scope.make();
        const release = Scope.close(scope, Exit.void);
        openers.set(id, open);
        const instance = yield* restore(
          RcMap.get(map, id).pipe(Scope.provide(scope)),
        ).pipe(
          Effect.onError(() => release),
          Effect.ensuring(
            Effect.sync(() => {
              if (openers.get(id) === open) openers.delete(id);
            }),
          ),
        );
        if (!Deferred.isDoneUnsafe(instance.gone)) {
          if (suits(instance.settings, settings)) return { instance, release };
          if (yield* instance.busy) {
            if (mode === 'steer') return { instance, release };
            yield* release;
            return yield* new CodexError({
              message: `Codex thread ${id} is running with another config or other instructions: send these once its Run and its background jobs have ended`,
            });
          }
          yield* instance.reopen;
        }
        yield* RcMap.invalidate(map, id);
        yield* release;
        if (retried)
          return yield* new CodexError({
            message: `Codex thread ${id} stopped as soon as it started`,
          });
        return yield* hold(send, restore, true);
      });

    const run = (
      start: (restore: Restore) => Effect.Effect<Held, CodexError>,
      turn: TurnInput,
      mode?: Mode,
    ) =>
      Stream.unwrap(
        Effect.uninterruptibleMask((restore) =>
          Effect.gen(function* () {
            const { instance, release } = yield* start(restore);
            if (mode === 'steer') {
              const joined = yield* restore(instance.join(turn, release)).pipe(
                Effect.onError(() => release),
              );
              if (joined !== undefined) return joined;
            }
            return yield* instance.queue(turn, release);
          }),
        ),
      );

    const fresh =
      (
        start: (
          connection: Connection,
        ) => Effect.Effect<Instance, CodexError, Scope.Scope>,
        cwd: string | undefined,
      ) =>
      (restore: Restore) =>
        Effect.gen(function* () {
          const scope = yield* Scope.make();
          const instance = yield* restore(
            driver.start(cwd).pipe(Effect.flatMap(start), Scope.provide(scope)),
          ).pipe(Effect.onError(() => Scope.close(scope, Exit.void)));
          return yield* hold(
            {
              id: instance.id,
              open: Effect.as(
                Effect.addFinalizer(() => Scope.close(scope, Exit.void)),
                instance,
              ),
              settings: instance.settings,
            },
            identity,
          );
        });

    const found = (id: string) =>
      Effect.suspend(() => {
        const instance = instances.get(id);
        return instance === undefined
          ? Effect.fail(new NotLive({ id }))
          : Effect.succeed(instance);
      });

    const ask = <M extends Method>(
      method: M,
      params: Params<M>,
      cwd?: string | null,
    ) =>
      Effect.scoped(
        Effect.flatMap(driver.start(cwd ?? undefined), (connection) =>
          connection.request(method, params),
        ),
      );

    return Codex.of({
      harness: 'codex',
      run: (input) =>
        run(
          fresh(
            (connection) =>
              connection
                .request('thread/start', input.thread ?? {})
                .pipe(
                  Effect.flatMap((answer) =>
                    opened(
                      connection,
                      answer.thread.id,
                      answer,
                      settingsOf(input.thread),
                    ),
                  ),
                ),
            input.thread?.cwd ?? undefined,
          ),
          input.turn,
        ),
      fork: (input) =>
        run(
          fresh(
            (connection) =>
              connection
                .request('thread/fork', {
                  ...input.thread,
                  threadId: input.session,
                })
                .pipe(
                  Effect.flatMap((answer) =>
                    opened(
                      connection,
                      answer.thread.id,
                      answer,
                      settingsOf(input.thread),
                    ),
                  ),
                ),
            input.thread?.cwd ?? undefined,
          ),
          input.turn,
        ),
      send: (input) =>
        run(
          (restore) =>
            hold(
              {
                id: input.session,
                settings: settingsOf(input.thread),
                mode: input.mode,
                open: driver.start(input.thread?.cwd ?? undefined).pipe(
                  Effect.flatMap((connection) =>
                    connection
                      .request('thread/resume', {
                        ...input.thread,
                        threadId: input.session,
                        excludeTurns: true,
                      })
                      .pipe(
                        Effect.flatMap((answer) =>
                          opened(
                            connection,
                            input.session,
                            answer,
                            settingsOf(input.thread),
                          ),
                        ),
                      ),
                  ),
                ),
              },
              restore,
            ),
          input.turn,
          input.mode,
        ),
      respond: (session, requestId, answer) =>
        Effect.flatMap(found(session), (instance) =>
          instance.respond(requestId, answer),
        ),
      cancel: (session) =>
        Effect.flatMap(found(session), (instance) => instance.cancel),
      stopJob: (session, job) =>
        Effect.flatMap(found(session), (instance) => instance.stopJob(job)),
      close: (session) =>
        Effect.flatMap(found(session), (instance) =>
          Effect.andThen(instance.close, RcMap.invalidate(map, session)),
        ),
      listen: Effect.map(PubSub.subscribe(own), Stream.fromSubscription),
      watch: (session) =>
        Stream.unwrap(
          Effect.map(RcMap.getOption(map, session), (instance) =>
            Option.match(instance, {
              onNone: () => Stream.empty,
              onSome: (instance) =>
                SubscriptionRef.changes(instance.state).pipe(
                  Stream.interruptWhen(Deferred.await(instance.gone)),
                ),
            }),
          ),
        ).pipe(Stream.catch(() => Stream.empty)),
      live: Effect.suspend(() =>
        Effect.forEach([...instances.values()], (instance) =>
          SubscriptionRef.get(instance.state),
        ),
      ),
      request: (session, method, params) =>
        Effect.flatMap(found(session), (instance) =>
          instance.request(method, params),
        ),
      compact: (session) =>
        Effect.flatMap(found(session), (instance) =>
          Effect.asVoid(
            instance.request('thread/compact/start', { threadId: session }),
          ),
        ),
      models: (params = {}) => ask('model/list', params),
      account: (params = {}) => ask('account/read', params),
      rateLimits: (params = {}) => ask('account/rateLimits/read', params),
      usage: (params = {}) => ask('account/usage/read', params),
      threads: (params = {}) => ask('thread/list', params),
      read: (params) => ask('thread/read', params),
      skills: (params = {}) => ask('skills/list', params, params.cwds?.[0]),
      mcpStatus: (params = {}) => ask('mcpServerStatus/list', params),
      about: (cwd) =>
        Effect.scoped(
          Effect.map(driver.start(cwd), (connection) => connection.about),
        ),
      config: (params = {}) => ask('config/read', params, params.cwd),
    });
  });

export const layer = (options: Options = {}) =>
  Layer.effect(Codex, make(options));
