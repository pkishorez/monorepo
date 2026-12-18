import { createServer, request } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import {
  Context,
  Effect,
  Exit,
  Fiber,
  Layer,
  Option,
  Schedule,
  Schema,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { describe, expect, it } from 'vitest';
import { connect } from '../../app.tsx';
import {
  KabukiSession,
  dialSessions,
  kabukiRoutes,
  remote,
} from '../../devtools.ts';
import type { FakeNow, KabukiSessionsClient, Told } from '../../devtools.ts';
import { recorderOf } from '../../services/kabuki-session/real/index.ts';
import { started } from '../../services/kabuki-session/tests/diary.ts';

const OWN = 'http://127.0.0.1:14400';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createNetServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });

const devtools = (port: number) =>
  Layer.build(
    HttpRouter.serve(
      kabukiRoutes({ origins: [OWN] }).pipe(
        Layer.provide(
          McpServer.layerHttp({
            name: 'devtools',
            version: '0.0.0',
            path: '/mcp',
            protocols: [McpProtocol.v2025_06_18],
          }),
        ),
      ),
      {
        disableLogger: true,
        disableListenLog: true,
      },
    ).pipe(
      Layer.provide(
        NodeHttpServer.layer(createServer, {
          host: '127.0.0.1',
          port,
          disablePreemptiveShutdown: true,
        }),
      ),
    ),
  );

const get = (port: number, path: string, headers: Record<string, string>) =>
  Effect.promise(
    () =>
      new Promise<{ status: number; body: string }>((resolve, reject) => {
        const sent = request(
          { host: '127.0.0.1', port, path, headers },
          (response) => {
            let body = '';
            response.on('data', (chunk) => (body += chunk));
            response.on('end', () =>
              resolve({ status: response.statusCode ?? 0, body }),
            );
          },
        );
        sent.on('error', reject);
        sent.end();
      }),
  );

const namesOnceThere = (sessions: KabukiSessionsClient, count: number) =>
  sessions.watch().pipe(
    Stream.map((list) =>
      list.filter(({ leftAt }) => leftAt === null).map(({ name }) => name),
    ),
    Stream.filter((names) => names.length === count),
    Stream.runHead,
    Effect.map(Option.getOrUndefined),
  );

const firstWhere = <A, E>(
  stream: Stream.Stream<A, E>,
  test: (a: A) => boolean,
) =>
  stream.pipe(
    Stream.filter(test),
    Stream.runHead,
    Effect.map(Option.getOrThrow<A>),
  );

class Lights extends Context.Service<
  Lights,
  { readonly on: Effect.Effect<boolean> }
>()('Test/service/Lights') {}

const Lit = Schema.Struct({ on: Schema.Boolean });

const lights = Fake.make({
  name: 'lights',
  state: Lit,
  initial: { on: false },
  controls: {
    Switched: Fake.control(
      Lit,
      Schema.Struct({ on: Schema.Boolean }),
      ({ on }, state) => SubscriptionRef.set(state, { on }),
    ),
  },
  layer: (state) =>
    Layer.succeed(Lights)({
      on: Effect.map(SubscriptionRef.get(state), ({ on }) => on),
    }),
});

describe('the full path: an app connected through a DevTools Server, called through remote', () => {
  it(
    'answers the ten calls of a live Kabuki Session by its name, Sends, runs controls and lists Stories',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const origin = `http://127.0.0.1:${port}`;
          const sessions = yield* dialSessions(origin);
          expect(yield* sessions.list()).toEqual([]);

          const world = FakeWorld.make([lights]);
          const services = yield* Layer.build(world.layer);
          const diary = yield* started;
          diary.write('first', 5);
          const stop = connect({
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
            environment: 'kishores-mbp',
            world,
          })(diary.app);
          yield* Effect.addFinalizer(() => Effect.sync(stop));
          yield* namesOnceThere(sessions, 1);
          expect((yield* sessions.list())[0]).toMatchObject({
            name: 'diary',
            app: 'Diary',
            environment: 'kishores-mbp',
            origin: null,
          });

          const session = Context.get(
            yield* Layer.build(remote(origin, 'diary')),
            KabukiSession,
          );
          const diaryNow = yield* session.look({ address: 'Diary' });
          expect(diaryNow.takes.map(({ tag }) => tag)).toEqual(['Wrote']);

          const now = yield* firstWhere(session.history({}), () => true);
          expect(now.entries.map(({ tag }) => tag)).toEqual(['Wrote']);

          expect(
            yield* session.send({
              to: 'Diary',
              message: {
                _tag: 'Wrote',
                note: { at: new Date(9).toISOString(), text: 'second' },
              },
            }),
          ).toBe('handled');
          const after = yield* firstWhere(
            session.history({}),
            (told: Told) => told.entries.length === 2,
          );
          expect(after.entries[1]!.from).toEqual({
            kind: 'outside',
            name: 'devtools',
          });
          const stepped = yield* session.step({});
          expect(stepped.message).toMatchObject({
            tag: 'Wrote',
            message: { note: { text: 'second' } },
          });
          const look = yield* session.look({ address: 'Diary' });
          expect(look.model).toEqual({
            notes: [
              { at: new Date(5).toISOString(), text: 'first' },
              { at: new Date(9).toISOString(), text: 'second' },
            ],
          });

          const refused = yield* Effect.flip(
            session.send({ to: 'Diary', message: { _tag: 'Nope' } }),
          );
          expect(refused).toMatchObject({
            _tag: 'MessageRefused',
            tag: 'Nope',
          });
          const lost = yield* Effect.flip(session.step({ at: 999 }));
          expect(lost).toMatchObject({ _tag: 'StepNotFound', step: 999 });

          recorderOf(diary.app).seek(null);
          expect(recorderOf(diary.app).seeking).toBe('start');
          const previewing = yield* Effect.flip(
            session.send({ to: 'Diary', message: { _tag: 'Wrote' } }),
          );
          expect(previewing).toMatchObject({
            _tag: 'Previewing',
            step: 'start',
          });
          diary.app.toHead();

          expect(
            yield* session.control({
              fake: 'lights',
              control: 'Switched',
              payload: { on: true },
            }),
          ).toBe('done');
          expect(yield* Context.get(services, Lights).on).toBe(true);
          const fakes = yield* firstWhere(
            session.world(),
            (list: ReadonlyArray<FakeNow>) => list.length > 0,
          );
          expect(fakes[0]).toMatchObject({
            name: 'lights',
            value: { on: true },
          });
          const control = yield* Effect.flip(
            session.control({ fake: 'lights', control: 'Broke', payload: {} }),
          );
          expect(control).toMatchObject({
            _tag: 'ControlRefused',
            reason: 'lights has no control Broke',
          });
          expect(yield* session.stories()).toEqual([]);
          const untold = yield* Effect.flip(session.play({ id: 'opens' }));
          expect(untold).toMatchObject({
            _tag: 'StoryRefused',
            id: 'opens',
            reason: 'This app has no Stories: its FakeWorld was given none',
          });
        }),
      ),
    20_000,
  );

  it(
    'names each app that dials uniquely, and forgets one once its socket closes',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const sessions = yield* dialSessions(`http://127.0.0.1:${port}`);
          const one = yield* started;
          const stopOne = connect({
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
          })(one.app);
          yield* Effect.addFinalizer(() => Effect.sync(stopOne));
          yield* namesOnceThere(sessions, 1);
          const two = yield* started;
          const stopTwo = connect({
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
          })(two.app);
          expect(yield* namesOnceThere(sessions, 2)).toEqual([
            'diary',
            'diary-2',
          ]);
          stopTwo();
          expect(yield* namesOnceThere(sessions, 1)).toEqual(['diary']);
        }),
      ),
    20_000,
  );

  it(
    'a panel open on an app hears it again once the app is back under its name',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const origin = `http://127.0.0.1:${port}`;
          const sessions = yield* dialSessions(origin);
          const options = { url: `ws://127.0.0.1:${port}`, name: 'diary' };
          const one = yield* started;
          const stopOne = connect(options)(one.app);
          yield* namesOnceThere(sessions, 1);
          const heard = yield* Effect.gen(function* () {
            const session = yield* KabukiSession;
            const tree = session.outline().pipe(Stream.runHead);
            yield* tree;
            stopOne();
            yield* namesOnceThere(sessions, 0);
            expect((yield* Effect.exit(tree))._tag).toBe('Failure');
            const two = yield* started;
            const stopTwo = connect(options)(two.app);
            yield* Effect.addFinalizer(() => Effect.sync(stopTwo));
            return yield* tree.pipe(
              Effect.retry(Schedule.spaced('200 millis')),
            );
          }).pipe(Effect.provide(remote(origin, 'diary')));
          expect(Option.getOrThrow(heard).address).toBe('Diary');
        }),
      ),
    20_000,
  );

  it(
    'a panel listening when the app leaves hears it again once it is back',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const origin = `http://127.0.0.1:${port}`;
          const sessions = yield* dialSessions(origin);
          const options = { url: `ws://127.0.0.1:${port}`, name: 'diary' };
          const one = yield* started;
          const stopOne = connect(options)(one.app);
          yield* namesOnceThere(sessions, 1);
          yield* Effect.gen(function* () {
            const session = yield* KabukiSession;
            const heard = yield* SubscriptionRef.make(0);
            yield* session.outline().pipe(
              Stream.runForEach(() =>
                SubscriptionRef.update(heard, (n) => n + 1),
              ),
              Effect.retry(Schedule.spaced('200 millis')),
              Effect.forkChild,
            );
            yield* firstWhere(SubscriptionRef.changes(heard), (n) => n > 0);
            stopOne();
            yield* namesOnceThere(sessions, 0);
            const before = yield* SubscriptionRef.get(heard);
            const two = yield* started;
            const stopTwo = connect(options)(two.app);
            yield* Effect.addFinalizer(() => Effect.sync(stopTwo));
            yield* firstWhere(
              SubscriptionRef.changes(heard),
              (n) => n > before,
            );
          }).pipe(Effect.provide(remote(origin, 'diary')));
        }),
      ),
    20_000,
  );

  it(
    'going down, leaves the list as it was: its watchers never see the Kabuki Sessions leave one by one',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          const server = yield* Scope.make();
          yield* devtools(port).pipe(Scope.provide(server));
          const sessions = yield* dialSessions(`http://127.0.0.1:${port}`);
          for (const name of ['diary', 'shop', 'notes']) {
            const { app } = yield* started;
            const stop = connect({ url: `ws://127.0.0.1:${port}`, name })(app);
            yield* Effect.addFinalizer(() => Effect.sync(stop));
          }
          yield* namesOnceThere(sessions, 3);
          const seen: Array<number> = [];
          const watching = yield* sessions.watch().pipe(
            Stream.runForEach((list) =>
              Effect.sync(() => seen.push(list.length)),
            ),
            Effect.ignore,
            Effect.forkChild,
          );
          yield* Effect.sleep('50 millis');
          yield* Scope.close(server, Exit.void);
          yield* Fiber.await(watching);
          expect(seen.length).toBeGreaterThan(0);
          expect(seen.filter((count) => count !== 3)).toEqual([]);
        }),
      ),
    20_000,
  );

  it('answers no other origin but DevTools’ own, and says which names are live', () =>
    run(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePort);
        yield* devtools(port);
        const foreign = { origin: 'http://evil.test' };
        expect((yield* get(port, '/kabuki/sessions', foreign)).status).toBe(
          403,
        );
        expect(
          (yield* get(port, '/kabuki/session/diary', foreign)).status,
        ).toBe(403);
        const missing = yield* get(port, '/kabuki/session/diary', {
          origin: OWN,
        });
        expect(missing.status).toBe(404);
        expect(JSON.parse(missing.body)).toEqual({
          _tag: 'KabukiSessionNotFound',
          name: 'diary',
          available: [],
        });
        expect((yield* get(port, '/kabuki/connect', foreign)).status).toBe(426);
      }),
    ));
});
