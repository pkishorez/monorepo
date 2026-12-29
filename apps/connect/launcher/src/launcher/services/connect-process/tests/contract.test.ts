import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  Context,
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  Option,
  Scope,
} from 'effect';
import type { Duration } from 'effect';
import { describe, expect, it } from 'vitest';
import { processesLayer } from '@kestack/cli-platform/node';
import { FakeWorld } from '@kestack/kabuki/fake';
import { ConnectProcess } from '../contract/index.ts';
import type { ConnectProgram } from '../contract/index.ts';
import { connectProcess } from '../fake/index.ts';
import { connectProcessLayer } from '../real/index.ts';

interface Subject {
  readonly layer: Layer.Layer<ConnectProcess>;
  readonly keepsRunning: ConnectProgram;
  readonly endsByItself: ConnectProgram;
  readonly quiet: Duration.Input;
}

const run = <A, E>(
  layer: Layer.Layer<ConnectProcess>,
  checks: Effect.Effect<A, E, ConnectProcess | Scope.Scope>,
) => Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

const keepsTheContract = ({
  layer,
  keepsRunning,
  endsByItself,
  quiet,
}: Subject) => {
  it('keeps Connect running until it ends', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* ConnectProcess).start(keepsRunning);
        expect(yield* Effect.timeoutOption(ended, quiet)).toEqual(
          Option.none(),
        );
      }),
    ));

  it('says why once Connect ends by itself', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* ConnectProcess).start(endsByItself);
        expect(yield* ended).toContain('Connect stopped by itself');
      }),
    ));

  it('runs one Connect at a time: a second start waits for the first to stop', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        const first = yield* Scope.make();
        yield* Effect.provideService(start(keepsRunning), Scope.Scope, first);
        const second = Effect.scoped(start(keepsRunning));
        expect(yield* Effect.timeoutOption(second, quiet)).toEqual(
          Option.none(),
        );
        yield* Scope.close(first, Exit.void);
        expect(
          Option.isSome(yield* Effect.timeoutOption(second, '5 seconds')),
        ).toBe(true);
      }),
    ));

  it('starts Connect again once the one before it is stopped', () =>
    run(
      layer,
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        yield* Effect.scoped(start(keepsRunning));
        const { ended } = yield* start(keepsRunning);
        expect(yield* Effect.timeoutOption(ended, quiet)).toEqual(
          Option.none(),
        );
      }),
    ));
};

describe('real', () => {
  const folder = mkdtempSync(join(tmpdir(), 'connect-process-'));
  const file = (name: string, code: string) => {
    const path = join(folder, name);
    writeFileSync(path, code);
    return { file: path, env: {} };
  };
  keepsTheContract({
    layer: Layer.provide(connectProcessLayer, processesLayer),
    keepsRunning: file('runs.mjs', 'setInterval(() => {}, 1000);'),
    endsByItself: file('ends.mjs', 'process.exit(1);'),
    quiet: '300 millis',
  });
});

describe('fake', () => {
  const ENDS = 'ends.mjs';
  const QUIET = '50 millis';
  const world = FakeWorld.make([
    connectProcess({
      run: ({ file }) =>
        file === ENDS ? Effect.fail('broken on purpose') : Effect.never,
    }),
  ]);
  const keepsRunning = { file: 'runs.mjs', env: {} };
  keepsTheContract({
    layer: world.layer,
    keepsRunning,
    endsByItself: { file: ENDS, env: {} },
    quiet: QUIET,
  });

  const press = (control: string) =>
    world.control('connectProcess', control, {});

  it('says why once Connect crashes', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        const { ended } = yield* (yield* ConnectProcess).start(keepsRunning);
        yield* press('Crash');
        expect(yield* ended).not.toBe('');
      }),
    ));

  it('ends every Connect at once while every start breaks, until it starts well', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        yield* press('BreakEveryStart');
        const broken = Effect.flatMap(
          start(keepsRunning),
          ({ ended }) => ended,
        );
        expect(yield* Effect.scoped(broken)).not.toBe('');
        yield* press('StartWell');
        const { ended } = yield* start(keepsRunning);
        expect(yield* Effect.timeoutOption(ended, QUIET)).toEqual(
          Option.none(),
        );
      }),
    ));

  it('holds its answer back until it lets it go', () =>
    run(
      world.layer,
      Effect.gen(function* () {
        const { start } = yield* ConnectProcess;
        yield* press('HoldAnswers');
        const held = yield* Effect.forkChild(start(keepsRunning));
        expect(yield* Effect.timeoutOption(Fiber.join(held), QUIET)).toEqual(
          Option.none(),
        );
        yield* press('LetAnswersGo');
        const { ended } = yield* Fiber.join(held);
        expect(yield* Effect.timeoutOption(ended, QUIET)).toEqual(
          Option.none(),
        );
      }),
    ));

  it('gives Connect only what the computer gives a process', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        class Network extends Context.Service<Network, string>()(
          'test/Network',
        ) {}
        class Window extends Context.Service<Window, string>()('test/Window') {}
        const seen = yield* Deferred.make<ReadonlyArray<boolean>>();
        const given = FakeWorld.make([
          connectProcess({
            gives: [Network],
            run: () =>
              Effect.flatMap(Effect.context<never>(), (context) =>
                Deferred.succeed(seen, [
                  Context.getOption(context, Network)._tag === 'Some',
                  Context.getOption(context, Window)._tag === 'Some',
                ]),
              ),
          }),
        ]);
        const sees = yield* Effect.flatMap(ConnectProcess, ({ start }) =>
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
