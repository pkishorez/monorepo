import {
  type ClientContext,
  type InitializeResponse,
  methods,
  type NewSessionRequest,
  RequestError,
} from '@agentclientprotocol/sdk/unstable';
import {
  Deferred,
  Effect,
  Equal,
  PubSub,
  Stream,
  SubscriptionRef,
  SynchronizedRef,
} from 'effect';
import type { Duration, Scope } from 'effect';
import {
  type About,
  AntigravityError,
  type AntigravityService,
  type Flags,
  NotLive,
  type Out,
  type ForkInput,
  type RunInput,
  type SendInput,
} from '../contract/index.ts';
import { call, connect, Driver } from './driver.ts';
import {
  type Instance,
  make as makeInstance,
  type Options as InstanceOptions,
  read,
  type Settings,
} from './instance.ts';
import { Out as Outs, type Own } from './out.ts';

export interface Options {
  readonly linger?: Duration.Input;
}

const withSystemPrompt = (input: RunInput): NewSessionRequest =>
  input.systemPrompt === undefined
    ? input.session
    : {
        ...input.session,
        _meta: {
          ...input.session._meta,
          antigravity: { systemPrompt: { append: input.systemPrompt } },
        },
      };

const settingsOf = (input: RunInput | SendInput | ForkInput): Settings => ({
  cwd: input.session.cwd,
  flags: input.flags ?? {},
  mcpServers: input.session.mcpServers ?? [],
});

const suits = (now: Settings, input: SendInput): boolean =>
  now.cwd === input.session.cwd &&
  (input.flags === undefined || Equal.equals(now.flags, input.flags)) &&
  (input.session.mcpServers === undefined ||
    Equal.equals(now.mcpServers, input.session.mcpServers));

const signedOut = (error: AntigravityError) =>
  error.cause instanceof RequestError && error.cause.code === -32000;

export const make = (
  options: Options = {},
): Effect.Effect<AntigravityService, never, Driver | Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* Driver;
    const parent = yield* Effect.scope;
    const linger = options.linger ?? '30 seconds';
    const instances = yield* SynchronizedRef.make(new Map<string, Instance>());

    const own = yield* PubSub.unbounded<Own>();

    const forget = (instance: Instance) =>
      SynchronizedRef.update(instances, (map) => {
        if (map.get(instance.session) !== instance) return map;
        const next = new Map(map);
        next.delete(instance.session);
        return next;
      });

    const start = (settings: Settings, open: InstanceOptions['open']) =>
      makeInstance({
        settings,
        linger,
        parent,
        open,
        onGone: forget,
        tell: (one) => Effect.asVoid(PubSub.publish(own, one)),
      }).pipe(Effect.provideService(Driver, driver));

    const find = (session: string) =>
      SynchronizedRef.get(instances).pipe(
        Effect.map((map) => map.get(session)),
      );

    const found = (session: string) =>
      find(session).pipe(
        Effect.flatMap((instance) =>
          instance
            ? Effect.succeed(instance)
            : Effect.fail(new NotLive({ id: session })),
        ),
      );

    const fresh = (
      input: RunInput | ForkInput,
      open: InstanceOptions['open'],
    ) =>
      Stream.unwrap(
        Effect.gen(function* () {
          const instance = yield* start(settingsOf(input), open);
          yield* SynchronizedRef.update(instances, (map) =>
            new Map(map).set(instance.session, instance),
          );
          const run = yield* instance.submit(input);
          return run
            ? read(run)
            : Stream.fail(new AntigravityError({ message: 'agy exited' }));
        }),
      );

    const resume = (input: SendInput) =>
      SynchronizedRef.modifyEffect(instances, (map) => {
        const live = map.get(input.session.sessionId);
        if (live) return Effect.succeed([live, map] as const);
        return start(settingsOf(input), (agent) =>
          call(() =>
            agent.request(methods.agent.session.resume, input.session),
          ).pipe(
            Effect.map((opened) => ({
              ...opened,
              sessionId: input.session.sessionId,
            })),
          ),
        ).pipe(
          Effect.map(
            (instance) =>
              [instance, new Map(map).set(instance.session, instance)] as const,
          ),
        );
      });

    const send = (
      input: SendInput,
      retried = false,
    ): Effect.Effect<Stream.Stream<Out>, AntigravityError> =>
      Effect.gen(function* () {
        const live = yield* find(input.session.sessionId);
        if (input.mode === 'steer') {
          const joined = live ? yield* live.join(input.prompt) : undefined;
          if (joined)
            return Stream.map(read(joined), (out) =>
              out._tag === 'Started'
                ? Outs.Started({ ...out, joined: true })
                : out,
            );
        }
        if (live && !suits(live.settings, input)) {
          if (yield* live.busy)
            return yield* new AntigravityError({
              message: `agy session ${input.session.sessionId} is running with another folder, other flags or other MCP servers: send these once its Run has ended`,
            });
          yield* live.stop;
        }
        const instance = yield* resume(input);
        const run = yield* instance.submit(input);
        if (run) return read(run);
        yield* forget(instance);
        if (retried)
          return yield* new AntigravityError({
            message: `agy session ${input.session.sessionId} stopped as soon as it started`,
          });
        return yield* send(input, true);
      });

    const once = <A>(
      flags: Flags | undefined,
      f: (
        agent: ClientContext,
        initialize: InitializeResponse,
      ) => Effect.Effect<A, AntigravityError>,
    ) =>
      Effect.scoped(
        connect(undefined, flags).pipe(
          Effect.flatMap(({ connection, initialize }) =>
            f(connection.agent, initialize),
          ),
        ),
      ).pipe(Effect.provideService(Driver, driver));

    const about = (flags?: Flags) =>
      once(flags, (agent, initialize) =>
        call(() =>
          agent.request(methods.agent.session.new, {
            cwd: process.cwd(),
            mcpServers: [],
          }),
        ).pipe(
          Effect.tap((session) =>
            call(() =>
              agent.request(methods.agent.session.close, {
                sessionId: session.sessionId,
              }),
            ).pipe(Effect.ignore),
          ),
          Effect.map((session): About => ({ initialize, session })),
          Effect.catchIf(signedOut, () =>
            Effect.succeed<About>({ initialize }),
          ),
        ),
      );

    return {
      harness: 'antigravity',
      run: (input) =>
        fresh(input, (agent) =>
          call(() =>
            agent.request(methods.agent.session.new, withSystemPrompt(input)),
          ),
        ),
      fork: (input) =>
        fresh(input, (agent) =>
          call(() => agent.request(methods.agent.session.fork, input.session)),
        ),
      send: (input) => Stream.unwrap(send(input)),
      respond: (session, requestId, answer) =>
        found(session).pipe(
          Effect.flatMap((instance) => instance.respond(requestId, answer)),
        ),
      cancel: (session) =>
        found(session).pipe(Effect.flatMap((instance) => instance.cancel)),
      watch: (session) =>
        Stream.unwrap(
          find(session).pipe(
            Effect.flatMap((instance) =>
              instance
                ? instance.hold.pipe(
                    Effect.as(
                      SubscriptionRef.changes(instance.live).pipe(
                        Stream.interruptWhen(Deferred.await(instance.gone)),
                      ),
                    ),
                  )
                : Effect.succeed(Stream.empty),
            ),
          ),
        ),
      live: SynchronizedRef.get(instances).pipe(
        Effect.flatMap((map) =>
          Effect.forEach([...map.values()], (instance) =>
            SubscriptionRef.get(instance.live),
          ),
        ),
      ),
      initialize: (flags) =>
        once(flags, (_, initialize) => Effect.succeed(initialize)),
      about,
      listSessions: (request = {}, flags) =>
        once(flags, (agent) =>
          call(() => agent.request(methods.agent.session.list, request)),
        ),
      closeSession: (session) =>
        found(session).pipe(Effect.flatMap((instance) => instance.close)),
      listen: Effect.map(PubSub.subscribe(own), Stream.fromSubscription),
      setConfigOption: (request) =>
        found(request.sessionId).pipe(
          Effect.flatMap((instance) => instance.setConfigOption(request)),
        ),
      prompt: driver.print,
      usage: driver.usage,
      connection: (session) =>
        found(session).pipe(Effect.map((instance) => instance.agent)),
    };
  });
