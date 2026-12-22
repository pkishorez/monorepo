import { Effect, Exit, Fiber, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { KabukiSession } from '../contract/index.ts';
import type { Told } from '../contract/index.ts';
import { inPage, startRecorder } from '../real/index.ts';
import { running, started } from './diary.ts';
import type { Lights } from './lamp.ts';
import {
  BROKEN,
  DIMMED,
  LIT,
  Lamp,
  Room,
  SWITCHED_ON,
  lampWorld,
  lights,
  roomWorld,
} from './lamp.ts';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const failure = <A, E>(exit: Exit.Exit<A, E>) =>
  Exit.isFailure(exit) ? exit.cause.reasons[0] : undefined;

const settle = Effect.sleep('20 millis');

const opened = (world: FakeWorld<Lights> = lampWorld()) =>
  Effect.gen(function* () {
    const lamp = yield* running(Lamp, world.layer);
    yield* settle;
    const session = yield* Effect.provide(
      Effect.service(KabukiSession),
      inPage(lamp.app, world),
    );
    return { ...lamp, session };
  });

describe('scenes', () => {
  it('lists every Scene depth first, each with its id, depth, parent and Actor', () =>
    run(
      Effect.gen(function* () {
        const { session } = yield* opened();
        expect(yield* session.scenes()).toEqual([
          {
            id: 'the-lamp-is-plugged-in',
            name: 'The lamp is plugged in',
            depth: 0,
            parent: null,
            actor: 'Lamp',
            kind: 'app',
          },
          {
            id: SWITCHED_ON,
            name: 'is switched on',
            depth: 1,
            parent: 'the-lamp-is-plugged-in',
            actor: 'Lamp',
            kind: 'app',
          },
          {
            id: DIMMED,
            name: 'is dimmed',
            depth: 2,
            parent: SWITCHED_ON,
            actor: 'Lamp',
            kind: 'app',
          },
          {
            id: BROKEN,
            name: 'is broken',
            depth: 1,
            parent: 'the-lamp-is-plugged-in',
            actor: 'Lamp',
            kind: 'app',
          },
          {
            id: LIT,
            name: 'The lamp is plugged in while lit',
            depth: 0,
            parent: null,
            actor: 'Lamp',
            kind: 'app',
          },
        ]);
      }),
    ));

  it('is empty when the app runs no FakeWorld, or its FakeWorld has no Scenes', () =>
    run(
      Effect.gen(function* () {
        const { app } = yield* started;
        const bare = yield* Effect.provide(
          Effect.service(KabukiSession),
          inPage(app),
        );
        expect(yield* bare.scenes()).toEqual([]);
        const { session } = yield* opened(FakeWorld.make([lights]));
        expect(yield* session.scenes()).toEqual([]);
      }),
    ));
});

const toldNow = (session: KabukiSession['Service']) =>
  session.history({}).pipe(Stream.runHead, Effect.map(Option.getOrThrow<Told>));

describe('play', () => {
  it('opens the app anew, on a new Runtime and History, and plays the path to the Scene', () =>
    run(
      Effect.gen(function* () {
        const { app, session } = yield* opened();
        const first = app.runtime!;
        first.root.send({ _tag: 'Dimmed' });
        yield* settle;
        const before = startRecorder(app).line;
        expect(startRecorder(app).head).not.toBeNull();

        const report = yield* session.play({ id: SWITCHED_ON });
        expect(report).toEqual({
          id: SWITCHED_ON,
          kind: 'app',
          ok: true,
          scenes: [
            {
              id: 'the-lamp-is-plugged-in',
              name: 'The lamp is plugged in',
              kind: 'app',
              steps: [],
              expect: 'held',
            },
            {
              id: SWITCHED_ON,
              name: 'is switched on',
              kind: 'app',
              steps: [{ label: 'lights: Switched', ok: true }],
              expect: 'held',
            },
          ],
          failure: null,
        });
        expect(app.runtime).not.toBe(first);
        expect(startRecorder(app).line).not.toBe(before);
        expect(app.runtime!.running).toBe(true);
        expect(app.runtime!.snapshot.root.model).toEqual({
          on: true,
          dimmed: false,
        });
      }),
    ));

  it('runs an opening’s controls before the app starts', () =>
    run(
      Effect.gen(function* () {
        const { app, session } = yield* opened();
        const report = yield* session.play({ id: LIT });
        expect(report.ok).toBe(true);
        expect(app.runtime!.snapshot.root.model).toEqual({
          on: true,
          dimmed: false,
        });
      }),
    ));

  it('starts an app that was stopped', () =>
    run(
      Effect.gen(function* () {
        const { app, session } = yield* opened();
        app.stop();
        yield* settle;
        expect(app.runtime!.running).toBe(false);
        const report = yield* session.play({ id: DIMMED });
        expect(report.ok).toBe(true);
        expect(app.runtime!.running).toBe(true);
        expect(app.runtime!.snapshot.root.model).toEqual({
          on: true,
          dimmed: true,
        });
      }),
    ));

  it('reads and moves the new Runtime right after: history, look and send', () =>
    run(
      Effect.gen(function* () {
        const { session } = yield* opened();
        const seen: Array<Told> = [];
        const fiber = yield* session.history({}).pipe(
          Stream.runForEach((told) => Effect.sync(() => seen.push(told))),
          Effect.forkScoped,
        );
        yield* settle;
        const { epoch } = yield* toldNow(session);

        yield* session.play({ id: SWITCHED_ON });
        yield* settle;
        const after = yield* toldNow(session);
        expect(after.epoch).not.toBe(epoch);
        expect(after.now.running).toBe(true);
        expect(seen.at(-1)!.epoch).toBe(after.epoch);

        expect(yield* session.look({ address: 'Lamp' })).toMatchObject({
          model: { on: true, dimmed: false },
        });
        expect(
          yield* session.send({ to: 'Lamp', message: { _tag: 'Dimmed' } }),
        ).toBe('handled');
        yield* settle;
        expect(yield* session.look({ address: 'Lamp' })).toMatchObject({
          model: { on: true, dimmed: true },
        });
        const last = seen.at(-1)!;
        expect(last.epoch).toBe(after.epoch);
        expect(last.entries.at(-1)).toMatchObject({
          tag: 'Dimmed',
          from: { kind: 'outside', name: 'devtools' },
        });
        expect((yield* session.step({})).message).toMatchObject({
          tag: 'Dimmed',
        });
        yield* Fiber.interrupt(fiber);
      }),
    ));

  it('reports the first step that failed, and why', () =>
    run(
      Effect.gen(function* () {
        const { session } = yield* opened();
        const report = yield* session.play({ id: BROKEN });
        expect(report.ok).toBe(false);
        expect(report.scenes.at(-1)).toEqual({
          id: BROKEN,
          name: 'is broken',
          kind: 'app',
          steps: [
            {
              label: 'lights: Broke',
              ok: false,
              reason: 'lights has no control Broke',
            },
          ],
          expect: 'none',
        });
        expect(report.failure).toEqual({
          scene: BROKEN,
          step: 0,
          reason: 'lights has no control Broke',
          address: null,
        });
      }),
    ));

  it('refuses when the app runs no FakeWorld, has no Scenes, or no Scene has the id', () =>
    run(
      Effect.gen(function* () {
        const refused = (session: KabukiSession['Service'], id: string) =>
          Effect.map(Effect.exit(session.play({ id })), failure);
        const { app } = yield* started;
        const bare = yield* Effect.provide(
          Effect.service(KabukiSession),
          inPage(app),
        );
        expect(yield* refused(bare, SWITCHED_ON)).toMatchObject({
          error: {
            _tag: 'SceneRefused',
            id: SWITCHED_ON,
            reason: 'This app runs no FakeWorld',
          },
        });
        const untold = yield* opened(FakeWorld.make([lights]));
        expect(yield* refused(untold.session, SWITCHED_ON)).toMatchObject({
          error: {
            reason: 'This app has no Scenes: its FakeWorld was given none',
          },
        });
        const { session } = yield* opened();
        expect(yield* refused(session, 'is-switched-on')).toMatchObject({
          error: { reason: 'No Scene has the id is-switched-on' },
        });
      }),
    ));

  it('leaves isolated Scenes out, and refuses to play one in a page', () =>
    run(
      Effect.gen(function* () {
        const world = roomWorld();
        const room = yield* running(Room, world.layer);
        yield* settle;
        const session = yield* Effect.provide(
          Effect.service(KabukiSession),
          inPage(room.app, world),
        );
        expect((yield* session.scenes()).map(({ id }) => id)).toEqual([
          'the-room-opens',
        ]);
        expect(
          failure(
            yield* Effect.exit(session.play({ id: 'Lamp:plugged-in-alone' })),
          ),
        ).toMatchObject({
          error: {
            _tag: 'SceneRefused',
            reason:
              'An isolated Scene mounts one Actor alone, without the app around it, so it plays only headless, in a test',
          },
        });
        expect(room.app.runtime!.actor).toBe(Room);
      }),
    ));
});
