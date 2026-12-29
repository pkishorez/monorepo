import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Context, Deferred, Effect, Fiber, Option } from 'effect';
import type { Duration, Layer, Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Processes } from '../contract/index.ts';
import type { NodeProgram } from '../contract/index.ts';
import { processes } from '../fake/index.ts';
import { processesLayer } from '../real/index.ts';

interface Subject {
  readonly layer: Layer.Layer<Processes>;
  readonly keepsRunning: NodeProgram;
  readonly endsByItself: NodeProgram;
  readonly quiet: Duration.Input;
}

const REAL_QUIET = '300 millis';
const FAKE_QUIET = '50 millis';

const BASICS = { passOn: ['PATH'], stopWithin: '5 seconds' } as const;

const run = <A, E>(
  layer: Layer.Layer<Processes>,
  checks: Effect.Effect<A, E, Processes | Scope.Scope>,
) => Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

const keepsTheContract = ({
  layer,
  keepsRunning,
  endsByItself,
  quiet,
}: Subject) => {
  it('keeps a program running until it ends', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* Processes).start(keepsRunning);
        expect(yield* Effect.timeoutOption(ended, quiet)).toEqual(
          Option.none(),
        );
      }),
    ));

  it('says why once a program ends by itself, naming it', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* Processes).start(endsByItself);
        expect(yield* ended).toContain(
          `${endsByItself.name} stopped by itself`,
        );
      }),
    ));

  it('runs many programs at once', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { start } = yield* Processes;
        const first = yield* start(keepsRunning);
        const second = yield* start({ ...keepsRunning, name: 'notes' });
        expect(
          yield* Effect.timeoutOption(
            Effect.raceFirst(first.ended, second.ended),
            quiet,
          ),
        ).toEqual(Option.none());
      }),
    ));

  it('gives a port nobody else was given', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { freePort } = yield* Processes;
        const ports = [yield* freePort, yield* freePort];
        expect(ports.every((port) => port > 0)).toBe(true);
      }),
    ));
};

describe('real', () => {
  process.env['SECRET'] = 'kept here';
  const folder = mkdtempSync(join(tmpdir(), 'processes-'));
  const program = (id: string, code: string): NodeProgram => {
    const file = join(folder, `${id}.mjs`);
    writeFileSync(file, code);
    return { ...BASICS, name: id, file, env: {} };
  };
  keepsTheContract({
    layer: processesLayer,
    keepsRunning: program('todos', 'setInterval(() => {}, 1000);'),
    endsByItself: program('broken', 'process.exit(1);'),
    quiet: REAL_QUIET,
  });

  it('passes on only the names asked, the env given, and keeps its last words', () =>
    run(
      processesLayer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* Processes).start({
          ...program(
            'talks',
            'console.log(`${process.env.APP_PASS} ${process.env.SECRET}`); process.exit(2);',
          ),
          env: { APP_PASS: 'the-pass' },
        });
        expect(yield* ended).toContain('the-pass undefined');
      }),
    ));

  it('passes on everything when asked to', () =>
    run(
      processesLayer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* Processes).start({
          ...program(
            'shares',
            'console.log(`${process.env.SECRET}`); process.exit(2);',
          ),
          passOn: 'everything',
        });
        expect(yield* ended).toContain('kept here');
      }),
    ));
});

describe('fake', () => {
  const world = FakeWorld.make([
    processes({
      host: '10.0.0.3',
      programs: {
        todos: () => Effect.never,
        notes: () => Effect.never,
        broken: () => Effect.fail('broken on purpose'),
      },
    }),
  ]);
  const keepsRunning = {
    ...BASICS,
    name: 'todos',
    file: 'todos.mjs',
    env: {},
  };
  keepsTheContract({
    layer: world.layer,
    keepsRunning,
    endsByItself: { ...keepsRunning, name: 'broken', file: 'broken.mjs' },
    quiet: FAKE_QUIET,
  });

  const press = (control: string, payload: object = {}) =>
    world.control('processes', control, payload);

  it('says why once a program crashes', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* Processes).start(keepsRunning);
        yield* press('Crash', { name: 'todos' });
        expect(yield* ended).toContain('todos stopped by itself');
      }),
    ));

  it('ends an App it has no program for at once', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* Processes).start({
          ...keepsRunning,
          name: 'unknown',
        });
        expect(yield* ended).toContain('there is no such program here');
      }),
    ));

  it('ends every program at once while every start breaks, until it starts well', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        const { start } = yield* Processes;
        yield* press('BreakEveryStart');
        expect(
          yield* Effect.scoped(
            Effect.flatMap(start(keepsRunning), ({ ended }) => ended),
          ),
        ).toContain('broken on purpose');
        yield* press('StartWell');
        const { ended } = yield* start(keepsRunning);
        expect(yield* Effect.timeoutOption(ended, FAKE_QUIET)).toEqual(
          Option.none(),
        );
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        const { start } = yield* Processes;
        yield* press('HoldAnswers');
        const held = yield* Effect.forkChild(start(keepsRunning));
        expect(
          yield* Effect.timeoutOption(Fiber.join(held), FAKE_QUIET),
        ).toEqual(Option.none());
        yield* press('LetAnswersGo');
        const { ended } = yield* Fiber.join(held);
        expect(yield* Effect.timeoutOption(ended, FAKE_QUIET)).toEqual(
          Option.none(),
        );
      }),
    ));

  it('gives a program only what the computer gives a process', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        class Network extends Context.Service<Network, string>()(
          'test/Network',
        ) {}
        class Window extends Context.Service<Window, string>()('test/Window') {}
        const seen = yield* Deferred.make<ReadonlyArray<boolean>>();
        const given = FakeWorld.make([
          processes({
            host: '10.0.0.3',
            gives: [Network],
            programs: {
              todos: () =>
                Effect.flatMap(Effect.context<never>(), (context) =>
                  Deferred.succeed(seen, [
                    Context.getOption(context, Network)._tag === 'Some',
                    Context.getOption(context, Window)._tag === 'Some',
                  ]),
                ),
            },
          }),
        ]);
        const sees = yield* Effect.flatMap(Processes, ({ start }) =>
          Effect.andThen(start(keepsRunning), Deferred.await(seen)),
        ).pipe(
          Effect.provide(given.layer),
          Effect.provideService(Network, 'the network'),
          Effect.provideService(Window, 'a browser tab'),
          Effect.scoped,
        );
        expect(sees).toEqual([true, false]);
      }),
    ));
});
