import { Effect, Fiber, Option } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { WorkbenchServer } from '../contract/index.js';
import { workbenchServer } from '../fake/index.js';

const world = FakeWorld.make([workbenchServer]);

const run = <A, E>(
  checks: Effect.Effect<A, E, WorkbenchServer | Scope.Scope>,
) => Effect.runPromise(checks.pipe(Effect.scoped, Effect.provide(world.layer)));

const press = (control: string, payload: unknown = {}) =>
  world.control('workbenchServer', control, payload);

const BLOG = '/Users/ada/code/blog';

const projectIds = Effect.flatMap(WorkbenchServer, ({ projects }) =>
  Effect.map(projects, (all) => all.map(({ id }) => id)),
);

describe('fake', () => {
  it('adds a project from a folder it lists, and removes it', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const home = yield* server.folders(null);
        expect(home.path).toBe(home.home);
        const code = yield* server.folders(`${home.path}/code`);
        expect(code.parent).toBe(home.path);
        expect(code.folders.find(({ path }) => path === BLOG)?.kind).toEqual({
          _tag: 'WithWorkbench',
          worktrees: ['main'],
        });
        expect(yield* projectIds).not.toContain('blog');
        const added = yield* server.addProject(BLOG);
        expect(added.id).toBe('blog');
        expect(yield* projectIds).toContain('blog');
        yield* server.removeProject('blog');
        expect(yield* projectIds).not.toContain('blog');
      }),
    ));

  it('refuses a folder that is not a git repository, and one not there', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const added = yield* Effect.flip(server.addProject('/Users/ada'));
        expect(added.message).toBe('/Users/ada is not a git repository.');
        const listed = yield* Effect.flip(server.folders('/gone'));
        expect(listed.message).toBe('/gone is not there any more.');
      }),
    ));

  it('lists only the worktrees still there, and reads their workbench.ts', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const main = { project: 'monorepo', worktree: 'main' };
        expect((yield* server.apps(main)).map(({ id }) => id)).toContain(
          'connect/cloud',
        );
        yield* press('BreakWorkbench', main);
        expect((yield* Effect.flip(server.apps(main))).message).toContain(
          'Cannot find module',
        );
        yield* press('DeleteWorktree', {
          project: 'monorepo',
          worktree: 'fix-login',
        });
        const monorepo = (yield* server.projects).find(
          ({ id }) => id === 'monorepo',
        );
        expect(monorepo?.worktrees.map(({ id }) => id)).toEqual([
          'feat-workbench',
          'main',
          'docs-readme',
        ]);
      }),
    ));

  it('fails when DevTools stops running', () =>
    run(
      Effect.gen(function* () {
        yield* press('StopAnswering');
        const refused = yield* Effect.flip(projectIds);
        expect(refused.message).toBe('DevTools isn’t running.');
      }),
    ));

  it('holds every answer back until it is let go', () =>
    run(
      Effect.gen(function* () {
        yield* press('HoldAnswers');
        const listing = yield* Effect.forkScoped(projectIds);
        expect(
          yield* Effect.timeoutOption(Fiber.join(listing), '50 millis'),
        ).toEqual(Option.none());
        yield* press('Answer');
        expect(yield* Fiber.join(listing)).toContain('monorepo');
      }),
    ));
});
