import { Effect, Fiber, Option, Redacted } from 'effect';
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

const MAIN = { project: 'monorepo', worktree: 'main' };

const statuses = Effect.flatMap(WorkbenchServer, ({ instances }) =>
  Effect.map(instances, (all) =>
    all
      .filter(
        ({ worktree, project }) =>
          worktree === MAIN.worktree && project === MAIN.project,
      )
      .map(({ status }) => status),
  ),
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
        expect((yield* server.apps(MAIN)).map(({ id }) => id)).toContain(
          'connect/cloud',
        );
        yield* press('BreakWorkbench', MAIN);
        expect((yield* Effect.flip(server.apps(MAIN))).message).toContain(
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

  it('starts and stops a group, answering what it changed', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        yield* press('HoldBuilds');
        const started = yield* server.start({
          ...MAIN,
          what: { _tag: 'Group', group: 'connect' },
          takeOver: false,
          rebuild: false,
        });
        expect(started.map(({ name, status }) => [name, status])).toEqual([
          ['connect-cloud', 'Starting'],
          ['connect-ui', 'Starting'],
          ['connect-launcher-1', 'Starting'],
        ]);
        yield* press('FinishBuilds');
        expect(yield* statuses).toEqual(['Running', 'Running', 'Running']);
        const stopped = yield* server.stop({
          ...MAIN,
          what: { _tag: 'Group', group: 'connect' },
        });
        expect(stopped.map(({ status }) => status)).toEqual([
          'Stopped',
          'Stopped',
          'Stopped',
        ]);
      }),
    ));

  it('adds one more of an app that can have many', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const [added] = yield* server.start({
          project: 'monorepo',
          worktree: 'feat-workbench',
          what: { _tag: 'App', app: 'connect/launcher', way: 'default' },
          takeOver: false,
          rebuild: false,
        });
        expect(added?.name).toBe('connect-launcher-3');
      }),
    ));

  it('shows a crash and its log, and deletes the Instance', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const cloud = {
          project: 'monorepo',
          worktree: 'feat-workbench',
          name: 'connect-cloud',
        };
        const id = 'monorepo/feat-workbench/connect-cloud';
        yield* press('Crash', { id });
        const crashed = (yield* server.instances).find((one) => one.id === id);
        expect(crashed?.status).toBe('Failed');
        expect(crashed?.problem).toBe('It stopped by itself, with code 1.');
        const { text, end } = yield* server.log(cloud);
        expect(text).toContain('$ pnpm build');
        expect(end).toBe(text.length);
        expect(yield* server.deleteInstance(cloud)).toEqual([id]);
        const gone = yield* Effect.flip(server.log(cloud));
        expect(gone.message).toContain('no Instance connect-cloud');
      }),
    ));

  it('stops asking for a secret once it is kept', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const missing = Effect.map(server.apps(MAIN), (apps) =>
          apps
            .find(({ id }) => id === 'auth')
            ?.ways.flatMap(({ missingSecrets }) => missingSecrets),
        );
        expect(yield* missing).toEqual([
          'GOOGLE_CLIENT_ID',
          'GOOGLE_CLIENT_SECRET',
        ]);
        yield* server.keepSecrets({
          project: 'monorepo',
          values: {
            GOOGLE_CLIENT_ID: Redacted.make('an id'),
            GOOGLE_CLIENT_SECRET: Redacted.make('a secret'),
          },
        });
        expect(yield* missing).toEqual([]);
      }),
    ));

  it('opens browsers on a running web app, and closes them', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const ui = {
          project: 'monorepo',
          worktree: 'feat-workbench',
          name: 'connect-ui',
        };
        yield* press('HoldDownload');
        const second = yield* server.openBrowser({ ...ui, kind: 'Chrome' });
        expect(second).toMatchObject({ number: 2, status: 'Downloading' });
        yield* press('FinishDownload');
        yield* press('CrashBrowser', { id: second.id });
        expect((yield* server.browsers).map(({ status }) => status)).toEqual([
          'Open',
          'Failed',
        ]);
        yield* server.actInBrowser({
          id: second.id,
          acts: [{ _tag: 'Reloaded' }],
        });
        expect(yield* server.closeBrowser(second.id)).toBe(second.id);
        yield* server.stop({ ...ui, what: { _tag: 'All' } });
        expect(yield* server.browsers).toEqual([]);
        const refused = yield* Effect.flip(
          server.openBrowser({ ...ui, kind: 'Chrome' }),
        );
        expect(refused.message).toContain('is not running');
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

  it('plays the Scenarios of a section at the same time, the next section after it, and goes on when one fails', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const scenarios = (yield* server.scenarios(MAIN)).map(({ id }) => id);
        const runs = Effect.map(server.scenarioRuns, (all) =>
          all
            .filter(({ worktree }) => worktree === MAIN.worktree)
            .map(({ status }) => status),
        );
        yield* server.playScenarios({ ...MAIN, scenarios, rebuild: false });
        expect(yield* runs).toEqual(['Playing', 'Playing', 'Waiting']);
        yield* press('PassScenario');
        expect(yield* runs).toEqual(['Passed', 'Playing', 'Waiting']);
        yield* press('FailScenario', { problem: 'Ada was not signed in.' });
        expect(yield* runs).toEqual(['Passed', 'Failed', 'Playing']);
        yield* press('PassScenario');
        yield* server.playScenarios({ ...MAIN, scenarios, rebuild: false });
        yield* server.stopScenarios;
        expect(yield* runs).toEqual(['Stopped', 'Stopped', 'Stopped']);
        const refused = yield* Effect.flip(
          server.playScenarios({
            ...MAIN,
            scenarios: ['gone'],
            rebuild: false,
          }),
        );
        expect(refused.message).toContain('There is no Scenario gone.');
      }),
    ));

  it('refuses to stop, restart or delete what the Scenarios use, until they end', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        const at = { ...MAIN, worktree: 'feat-workbench' };
        yield* server.playScenarios({
          ...at,
          scenarios: ['connect'],
          rebuild: false,
        });
        const used = (yield* server.instances).filter(
          ({ usedBy }) => usedBy.length > 0,
        );
        const theirs = (yield* server.browsers).find(
          ({ scenario }) => scenario !== null,
        );
        expect(used.map(({ isForTests }) => isForTests)).toEqual([false, true]);
        const name = used[0]?.name ?? '';
        const what = { _tag: 'Instance', name } as const;
        for (const change of [
          server.stop({ ...at, what: { _tag: 'All' } }),
          server.start({ ...at, what, takeOver: false, rebuild: false }),
          server.deleteInstance({ ...at, name }),
          server.closeBrowser(theirs?.id ?? ''),
          server.removeProject(MAIN.project),
        ])
          expect((yield* Effect.flip(Effect.asVoid(change))).message).toContain(
            'Tests are using',
          );
        yield* server.stopScenarios;
        expect(yield* server.stop({ ...at, what })).toHaveLength(1);
        expect(
          (yield* server.instances).some(({ isForTests }) => isForTests),
        ).toBe(false);
      }),
    ));

  it('has no Scenarios where a workbench.ts names none', () =>
    run(
      Effect.gen(function* () {
        const server = yield* WorkbenchServer;
        expect(
          yield* server.scenarios({ project: 'notes', worktree: 'main' }),
        ).toEqual([]);
      }),
    ));
});
