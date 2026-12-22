import {
  Context,
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Schema,
  Scope,
  Stream,
  SubscriptionRef,
} from 'effect';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import { describe, expect, it } from 'vitest';
import { makeLink } from '../../actor-tab/index.ts';
import { connect } from '../../app.tsx';
import {
  KabukiSession,
  dialSessions,
  remoteKabukiSessionLayer,
} from '../../devtools.ts';
import type { FakeNow, Told } from '../../devtools.ts';
import { startRecorder } from '../../services/kabuki-session/real/index.ts';
import { started } from '../../services/kabuki-session/tests/diary.ts';
import {
  OWN,
  devtools,
  firstWhere,
  freePort,
  get,
  inPageOf,
  linkedAs,
  namesOnceThere,
  run,
  silentPage,
} from './serve.ts';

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

describe('the full path: an app connected through a DevTools Server, called through remoteKabukiSessionLayer', () => {
  it(
    'answers the ten calls of a live Kabuki Session by its name, Sends, runs controls and lists Scenes',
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
            yield* Layer.build(remoteKabukiSessionLayer(origin, 'diary')),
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

          startRecorder(diary.app).seek(null);
          expect(startRecorder(diary.app).seeking).toBe('start');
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
          expect(yield* session.scenes()).toEqual([]);
          const untold = yield* Effect.flip(session.play({ id: 'opens' }));
          expect(untold).toMatchObject({
            _tag: 'SceneRefused',
            id: 'opens',
            reason: 'This app has no Scenes: its FakeWorld was given none',
          });
          expect(
            yield* session.evaluate({ code: 'return await 40 + 2' }),
          ).toEqual({ value: 42 });
          expect(
            yield* session.evaluate({ code: 'throw new Error("no")' }),
          ).toMatchObject({ error: { message: 'Error: no' } });
        }),
      ),
    20_000,
  );

  it(
    'one name, one live Session: a second page with the name is refused while the first answers, takes it over, and the first takes it back',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const sessions = yield* dialSessions(`http://127.0.0.1:${port}`);
          const options = {
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
          };
          const one = yield* started;
          const oneLink = makeLink();
          const twoLink = makeLink();
          const stopOne = connect({ ...options, link: oneLink })(one.app);
          yield* Effect.addFinalizer(() => Effect.sync(stopOne));
          yield* linkedAs(oneLink, 'Connected');
          const two = yield* started;
          const stopTwo = connect({ ...options, link: twoLink })(two.app);
          yield* Effect.addFinalizer(() => Effect.sync(stopTwo));
          expect(yield* linkedAs(twoLink, 'Taken')).toEqual({
            status: 'Taken',
            name: 'diary',
            devtools: null,
            url: options.url,
            reason: null,
          });
          expect(
            (yield* sessions.list()).map(({ name, status }) => [name, status]),
          ).toEqual([['diary', 'Connected']]);

          yield* (yield* inPageOf(two.app, twoLink)).takeOver();
          yield* linkedAs(twoLink, 'Connected');
          yield* linkedAs(oneLink, 'TakenOver');
          expect((yield* linkedAs(oneLink, 'TakenOver')).name).toBe('diary');
          expect(oneLink.root.workers).toEqual([]);
          const session = Context.get(
            yield* Layer.build(
              remoteKabukiSessionLayer(`http://127.0.0.1:${port}`, 'diary'),
            ),
            KabukiSession,
          );
          two.write('only in two', 7);
          expect(
            (yield* session.look({ address: 'Diary' })).model,
          ).toMatchObject({ notes: [{ text: 'only in two' }] });

          yield* (yield* inPageOf(one.app, oneLink)).takeOver();
          yield* linkedAs(oneLink, 'Connected');
          yield* linkedAs(twoLink, 'TakenOver');
          expect(
            (yield* sessions.list()).map(({ name, status }) => [name, status]),
          ).toEqual([['diary', 'Connected']]);
        }),
      ),
    20_000,
  );

  it(
    'a page that no longer answers, as after a reload, loses its name at once to the next to dial with it',
    () =>
      run(
        Effect.gen(function* () {
          const port = yield* Effect.promise(freePort);
          yield* devtools(port);
          const sessions = yield* dialSessions(`http://127.0.0.1:${port}`);
          const silent = yield* silentPage(port, 'diary');
          yield* namesOnceThere(sessions, 1);
          const reloaded = yield* started;
          const link = makeLink();
          const stop = connect({
            url: `ws://127.0.0.1:${port}`,
            name: 'diary',
            link,
          })(reloaded.app);
          yield* Effect.addFinalizer(() => Effect.sync(stop));
          yield* linkedAs(link, 'Connected');
          expect(
            (yield* sessions.list()).map(({ name, app, status }) => [
              name,
              app,
              status,
            ]),
          ).toEqual([['diary', 'Diary', 'Connected']]);
          yield* silent.closed;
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
            const stop = connect({
              url: `ws://127.0.0.1:${port}`,
              name,
            })(app);
            yield* Effect.addFinalizer(() => Effect.sync(stop));
          }
          yield* namesOnceThere(sessions, 3);
          const seen: Array<number> = [];
          const watched = yield* Deferred.make<void>();
          const watching = yield* sessions.watch().pipe(
            Stream.runForEach((list) =>
              Effect.sync(() => seen.push(list.length)).pipe(
                Effect.andThen(Deferred.succeed(watched, undefined)),
              ),
            ),
            Effect.ignore,
            Effect.forkChild,
          );
          yield* Deferred.await(watched);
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
        expect((yield* get(port, '/kabuki/connect', foreign)).status).toBe(403);
      }),
    ));
});
