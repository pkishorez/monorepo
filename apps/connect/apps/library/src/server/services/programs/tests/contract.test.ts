import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir, userInfo } from 'node:os';
import { join } from 'node:path';
import { Effect, Fiber, Option } from 'effect';
import type { Layer, Scope } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Programs, ToolGone } from '../contract/index.ts';
import type { Program } from '../contract/index.ts';
import { programs } from '../fake/index.ts';
import { programsLayer } from '../real/index.ts';

const VERSION: Program = { command: 'ffmpeg', args: ['-version'] };

const FOREVER: Program = {
  command: 'ffmpeg',
  args: ['-re', '-f', 'lavfi', '-i', 'anullsrc', '-f', 'null', '-'],
};

const hasFfmpeg = spawnSync('ffmpeg', ['-version']).status === 0;

interface Subject {
  readonly layer: Layer.Layer<Programs>;
  readonly removeFfmpeg: Effect.Effect<void, unknown>;
}

const runOn = <A, E>(
  layer: Layer.Layer<Programs>,
  checks: Effect.Effect<A, E, Programs | Scope.Scope>,
) => Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(layer)));

const keepsTheContract = ({ layer, removeFfmpeg }: Subject) => {
  it('finds a program that is there, with nothing to fix', () =>
    runOn(
      layer,
      Effect.gen(function* () {
        const { check, fix } = yield* Programs;
        expect(yield* check('ffmpeg')).toBe('Ready');
        expect(fix('ffmpeg', 'Ready')).toBeNull();
      }),
    ));

  it('runs a program to its end', () =>
    runOn(
      layer,
      Effect.gen(function* () {
        const { run } = yield* Programs;
        expect((yield* run(VERSION)).code).toBe(0);
      }),
    ));

  it('says a program is missing, and how to get it', () =>
    runOn(
      layer,
      Effect.gen(function* () {
        const { check, fix, run } = yield* Programs;
        yield* removeFfmpeg;
        expect(yield* check('ffmpeg')).toBe('Missing');
        expect(fix('ffmpeg', 'Missing')?.text).not.toBe('');
        expect(yield* Effect.flip(run(VERSION))).toEqual(
          new ToolGone({ tool: 'ffmpeg', state: 'Missing' }),
        );
      }),
    ));
};

afterEach(() => void vi.unstubAllEnvs());

describe('what a program is told', () => {
  it('names the person to a program, as Claude Code finds its sign-in by it', () => {
    vi.stubEnv('USER', undefined);
    return runOn(
      programsLayer,
      Effect.gen(function* () {
        const env = yield* (yield* Programs).env;
        expect(env['USER']).toBe(userInfo().username);
      }),
    );
  });

  it('never gives a program the secrets of the App', () => {
    vi.stubEnv('APP_PASS', 'the-pass');
    vi.stubEnv('PATH', '/usr/bin:/bin');
    return runOn(
      programsLayer,
      Effect.gen(function* () {
        const env = yield* (yield* Programs).env;
        expect(env).not.toHaveProperty('APP_PASS');
        expect(env).toMatchObject({ PATH: '/usr/bin:/bin' });
      }),
    );
  });
});

describe.skipIf(!hasFfmpeg)('real', () => {
  keepsTheContract({
    layer: programsLayer,
    removeFfmpeg: Effect.sync(
      () =>
        void vi.stubEnv('PATH', mkdtempSync(join(tmpdir(), 'no-programs-'))),
    ),
  });

  it('tells each line, and says what went wrong', () =>
    runOn(
      programsLayer,
      Effect.gen(function* () {
        const { run } = yield* Programs;
        const lines: Array<string> = [];
        yield* run(VERSION, {
          line: (line) => Effect.sync(() => void lines.push(line)),
        });
        expect(lines[0]).toContain('ffmpeg version');
        const broken = yield* run({
          command: 'ffmpeg',
          args: ['-i', '/no/such/file'],
        });
        expect(broken.code).not.toBe(0);
        expect(broken.errors.join('\n')).toContain('No such file');
      }),
    ));

  it('kills the program when the work is stopped', () =>
    runOn(
      programsLayer,
      Effect.gen(function* () {
        const marker = `title=stop-${process.pid}`;
        const running = () =>
          execFileSync('ps', ['-axo', 'command'], { encoding: 'utf8' })
            .split('\n')
            .filter((line) => line.includes(marker)).length;
        const { run } = yield* Programs;
        const work = yield* Effect.forkScoped(
          run({
            ...FOREVER,
            args: [
              ...FOREVER.args.slice(0, -3),
              '-metadata',
              marker,
              '-f',
              'null',
              '-',
            ],
          }),
        );
        yield* Effect.sleep('500 millis');
        expect(running()).toBe(1);
        yield* Fiber.interrupt(work);
        expect(running()).toBe(0);
      }),
    ));
});

describe('fake', () => {
  const world = FakeWorld.make([programs]);
  const press = (control: string, payload: unknown = {}) =>
    world.control('programs', control, payload);

  keepsTheContract({
    layer: world.layer,
    removeFfmpeg: press('SetTool', { tool: 'ffmpeg', now: 'Missing' }),
  });

  it('holds a check until it is let go', () =>
    runOn(
      world.layer,
      Effect.gen(function* () {
        const { check } = yield* Programs;
        yield* press('HoldChecks');
        expect(
          yield* Effect.timeoutOption(check('ffmpeg'), '50 millis'),
        ).toEqual(Option.none());
        yield* press('LetChecksGo');
        expect(yield* check('ffmpeg')).toBe('Ready');
      }),
    ));
});
