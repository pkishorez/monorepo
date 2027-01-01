import {
  Deferred,
  Duration,
  Effect,
  Exit,
  Option,
  PubSub,
  RcMap,
  Scope,
  Stream,
} from 'effect';
import {
  NotLive,
  type OpenCodeService,
  type Prepare,
  type Prompt,
  type SessionID,
} from '../contract/index.js';
import { Driver } from './driver.js';
import { type Instance, make } from './instance.js';
import { Out, type Own } from './out.js';
import { type Run, stream } from './run.js';

export interface RouterOptions {
  readonly linger?: Duration.Input | undefined;
  readonly clean?: boolean | undefined;
  readonly skillNames?: OpenCodeService['skillNames'];
}

export const makeRouter = (options: RouterOptions = {}) =>
  Effect.gen(function* () {
    const driver = yield* Driver;
    const scope = yield* Effect.scope;
    const own = yield* PubSub.unbounded<Own>();
    const registry = new Map<SessionID, Instance>();
    const instances: RcMap.RcMap<SessionID, Instance> = yield* RcMap.make({
      lookup: (id: SessionID) =>
        make({
          id,
          driver,
          release: RcMap.invalidate(instances, id),
          tell: (one) => Effect.asVoid(PubSub.publish(own, one)),
          hold: Effect.gen(function* () {
            const held = yield* Scope.make();
            yield* RcMap.get(instances, id).pipe(Scope.provide(held));
            return Scope.close(held, Exit.void);
          }),
        }).pipe(
          Effect.tap((instance) =>
            Effect.acquireRelease(
              Effect.sync(() => registry.set(id, instance)),
              () =>
                Effect.sync(() => {
                  if (registry.get(id) === instance) registry.delete(id);
                }),
            ),
          ),
        ),
      idleTimeToLive: options.linger ?? Duration.seconds(30),
    });

    const submit = (id: SessionID, prompt: Prompt, prepare?: Prepare) =>
      Effect.gen(function* () {
        const hold = yield* Scope.fork(scope);
        const instance = yield* RcMap.get(instances, id).pipe(
          Scope.provide(hold),
        );
        const run = yield* instance.submit(prompt, prepare);
        yield* Deferred.await(run.done).pipe(
          Effect.ensuring(Scope.close(hold, Exit.void)),
          Effect.forkIn(scope),
        );
        return stream(run);
      });

    const steer = (id: SessionID, prompt: Prompt, prepare?: Prepare) =>
      Effect.gen(function* () {
        const joined = yield* RcMap.getOption(instances, id).pipe(
          Effect.flatMap(
            Option.match({
              onNone: () => Effect.succeed(Option.none<Run>()),
              onSome: (instance) => instance.join(prompt),
            }),
          ),
          Effect.scoped,
        );
        return Option.isSome(joined)
          ? stream(joined.value).pipe(
              Stream.map((out) =>
                out._tag === 'Started'
                  ? Out.Started({ session: out.session, joined: true })
                  : out,
              ),
            )
          : yield* submit(id, prompt, prepare);
      });

    const existing = (id: SessionID) =>
      RcMap.getOption(instances, id).pipe(
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.fail(new NotLive({ id })),
            onSome: Effect.succeed,
          }),
        ),
      );

    const withLive = <A, E>(
      id: SessionID,
      use: (instance: Instance) => Effect.Effect<A, E>,
    ) => existing(id).pipe(Effect.flatMap(use), Effect.scoped);

    const service: OpenCodeService = {
      ...driver.methods,
      harness: 'opencode',
      clean: options.clean ?? false,
      skillNames: options.skillNames ?? (() => []),
      run: ({ options: session, prompt }) =>
        Stream.unwrap(
          driver
            .create(session ?? {})
            .pipe(Effect.flatMap((info) => submit(info.id, prompt))),
        ),
      fork: ({ session, prompt, prepare, ...fork }) =>
        Stream.unwrap(
          driver
            .fork({ ...fork, sessionID: session })
            .pipe(Effect.flatMap((info) => submit(info.id, prompt, prepare))),
        ),
      send: ({ session, prompt, mode, prepare }) =>
        Stream.unwrap(
          mode === 'steer'
            ? steer(session, prompt, prepare)
            : submit(session, prompt, prepare),
        ),
      respond: (session, requestId, answer) =>
        withLive(session, (i) => i.respond(requestId, answer)),
      cancel: (session) => withLive(session, (i) => i.cancel),
      stopJob: (session, job) => withLive(session, (i) => i.stopJob(job)),
      close: (session) => withLive(session, (i) => i.close),
      listen: Effect.map(PubSub.subscribe(own), Stream.fromSubscription),
      watch: (session) =>
        Stream.unwrap(
          existing(session).pipe(
            Effect.map((i) => i.changes),
            Effect.catchTag('NotLive', () => Effect.succeed(Stream.empty)),
          ),
        ),
      live: Effect.suspend(() =>
        Effect.forEach([...registry.values()], (i) => i.live),
      ).pipe(Effect.map((found) => found.flatMap(Option.toArray))),
      addMcp: driver.addMcp,
      accounts: driver.accounts,
      client: driver.client,
    };
    return service;
  });
