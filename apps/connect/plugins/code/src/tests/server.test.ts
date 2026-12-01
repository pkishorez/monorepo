import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Cause, Effect, type Scope, Stream } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeServerWith } from '../fake.ts';
import { CodeApi } from '../plugin.ts';
import { clientAt, serving } from './host.ts';

const folders: Array<string> = [];
afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const dataFolder = () => {
  const data = mkdtempSync(join(tmpdir(), 'code-'));
  folders.push(data);
  return data;
};

const live = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const codeAt = (data: string) =>
  Effect.gen(function* () {
    const server = fakeServerWith({ linger: '1 millis' });
    const { at, told } = yield* serving(server, data);
    return { told, code: yield* clientAt(CodeApi, at) };
  });

const firstOf = <A, E>(stream: Stream.Stream<A, E>) =>
  Effect.map(Stream.runHead(stream), (head) =>
    head._tag === 'Some' ? head.value : null,
  );

describe('the code Plugin Server on its address, on fake harnesses', () => {
  it('tells Connect it is starting, then ready', () =>
    live(
      Effect.gen(function* () {
        const { told } = yield* codeAt(dataFolder());
        expect(told).toEqual([
          { _tag: 'Starting', line: 'opening its Sessions' },
          { _tag: 'Ready' },
        ]);
      }),
    ));

  it('sets up a harness over its Plugin API and keeps it across a restart', async () => {
    const data = dataFolder();
    await live(
      Effect.gen(function* () {
        const { code } = yield* codeAt(data);
        const cards = yield* firstOf(
          code
            .Harnesses()
            .pipe(
              Stream.filter((all) =>
                all.every(({ found }) => found._tag !== 'Checking'),
              ),
            ),
        );
        expect(cards!.map(({ found }) => found._tag)).toEqual([
          'Ready',
          'SignedOut',
          'Missing',
        ]);
        yield* code.EnableHarness({ harness: 'claude' });
        expect(yield* code.TestHarness({ harness: 'claude' })).toBe('apple');
      }),
    );
    const after = await live(
      Effect.gen(function* () {
        const { code } = yield* codeAt(data);
        return yield* firstOf(code.Harnesses());
      }),
    );
    expect(after!.map(({ enabled }) => enabled)).toEqual([true, false, false]);
  });

  it('answers an empty list of Sessions, and a call not built yet fails plainly', () =>
    live(
      Effect.gen(function* () {
        const { code } = yield* codeAt(dataFolder());
        expect(yield* firstOf(code.Sessions({ '>': null }))).toEqual([]);
        expect(yield* code.SettledSessions({ before: null })).toEqual([]);
        const missing = yield* Effect.flip(code.Session({ session: 'nope' }));
        expect(missing._tag).toBe('SessionNotFound');
        const exit = yield* Effect.exit(code.Stop({ session: 'one' }));
        expect(exit._tag === 'Failure' && Cause.pretty(exit.cause)).toContain(
          'Stop is not built yet',
        );
      }),
    ));

  it('opens a fake-mode folder as a Project and describes its branches', () =>
    live(
      Effect.gen(function* () {
        const { code } = yield* codeAt(dataFolder());
        const home = yield* code.ListFolder({ path: '~' });
        expect(home.folders.map(({ name }) => name)).toEqual(['code', 'notes']);
        const project = yield* code.OpenProject({ path: '~/code/app' });
        expect(project.value.name).toBe('app');
        const branches = yield* code.Branches({ project: project.value.id });
        expect(branches._tag === 'Git' && branches.current).toBe('main');
        const outside = yield* Effect.flip(code.ListFolder({ path: '/' }));
        expect(outside._tag).toBe('OutsideHome');
      }),
    ));
});
