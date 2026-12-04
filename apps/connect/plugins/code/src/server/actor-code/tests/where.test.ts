import { Effect, Fiber } from 'effect';
import { describe, expect, it } from 'vitest';
import { sessions } from '../../db/index.ts';
import { APP, HOME, inWorld, REPO, startAt, WORKTREES } from './where.ts';

const failure = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.flip(effect);

const OLD_FEATURE = `${WORKTREES}/old/feature`;

describe("a Project's Where, described", () => {
  it('lists the main folder, its branches with their worktrees and Sessions, and remote ones no local branch has', () =>
    inWorld([{ ...REPO, changed: true }], (world) =>
      Effect.gen(function* () {
        yield* world.session('here-running', APP, 'running');
        yield* world.session('here-idle', `${APP}/web`);
        yield* world.session('there', OLD_FEATURE);
        yield* world.session('elsewhere', `${HOME}/notes`);
        expect(yield* world.branches(world.project.id)).toEqual({
          _tag: 'Git',
          home: HOME,
          current: 'main',
          empty: false,
          changed: true,
          running: ['here-running'],
          idle: ['here-idle'],
          branches: [
            {
              name: 'main',
              remote: false,
              worktree: null,
              sessions: ['here-running', 'here-idle'],
            },
            {
              name: 'feature',
              remote: false,
              worktree: OLD_FEATURE,
              sessions: ['there'],
            },
            { name: 'fix', remote: false, worktree: null, sessions: [] },
            {
              name: 'origin/release',
              remote: true,
              worktree: null,
              sessions: [],
            },
          ],
        });
      }),
    ));

  it('says a folder that is not a git repository is not one', () =>
    inWorld(
      [REPO],
      (world) =>
        Effect.gen(function* () {
          expect(yield* world.branches(world.project.id)).toEqual({
            _tag: 'NotGit',
          });
        }),
      '~/notes',
    ));

  it('refuses a Project it does not have', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        expect((yield* failure(world.branches('nope')))._tag).toBe(
          'ProjectNotFound',
        );
      }),
    ));
});

describe('a new Session put in its Where', () => {
  it('runs Here in the main folder on its branch, with no step', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        const { steps, prepared } = yield* startAt(world, { _tag: 'Here' });
        expect(prepared).toEqual({
          folder: APP,
          branch: 'main',
          unnamed: false,
        });
        expect(steps).toEqual([]);
        expect(yield* world.calls).toEqual([]);
      }),
    ));

  it('runs in a folder that is not git as it is, and nowhere else', () =>
    inWorld(
      [REPO],
      (world) =>
        Effect.gen(function* () {
          const { prepared } = yield* startAt(world, { _tag: 'Here' });
          expect(prepared).toEqual({
            folder: `${HOME}/notes`,
            branch: null,
            unnamed: false,
          });
          const refused = yield* failure(
            startAt(world, { _tag: 'Branch', branch: 'main', worktree: true }),
          );
          expect(refused).toMatchObject({ _tag: 'WhereBlocked' });
        }),
      '~/notes',
    ));

  it('runs on a branch out in another folder in that folder, never switching or sharing it', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        for (const worktree of [true, false]) {
          const { steps, prepared } = yield* startAt(
            world,
            { _tag: 'Branch', branch: 'feature', worktree },
            { id: `on-${worktree}` },
          );
          expect(prepared.folder).toBe(OLD_FEATURE);
          expect(steps).toEqual([]);
        }
        expect(yield* world.calls).toEqual([]);
      }),
    ));

  it('opens an existing branch in a new worktree in the Instance data, in the same sub-folder', () =>
    inWorld(
      [REPO],
      (world) =>
        Effect.gen(function* () {
          const { steps, prepared } = yield* startAt(
            world,
            { _tag: 'Branch', branch: 'fix', worktree: true },
            { id: 'SESSION1' },
          );
          const at = `${WORKTREES}/${world.project.id}/session1`;
          expect(prepared).toEqual({
            folder: `${at}/web`,
            branch: 'fix',
            unnamed: false,
          });
          expect(steps).toEqual([
            'makingWorktree running',
            'makingWorktree done',
          ]);
          expect((yield* world.read(APP))?.worktrees).toContainEqual({
            path: at,
            branch: 'fix',
          });
        }),
      '~/app/web',
    ));

  it('makes the local branch of a remote one, following it', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        const { prepared } = yield* startAt(world, {
          _tag: 'Branch',
          branch: 'origin/release',
          worktree: true,
        });
        expect(prepared.branch).toBe('release');
        expect((yield* world.read(APP))?.local).toContainEqual(
          expect.objectContaining({
            name: 'release',
            upstream: 'origin/release',
          }),
        );
        const taken = yield* failure(
          startAt(
            world,
            { _tag: 'Branch', branch: 'origin/fix', worktree: true },
            { id: 'S2' },
          ),
        );
        expect(taken).toMatchObject({
          _tag: 'WhereBlocked',
          why: 'A local branch fix already exists that does not follow origin/fix.',
        });
      }),
    ));

  it('makes a new branch in a new worktree, named from the title later when left unnamed', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        const { prepared } = yield* startAt(
          world,
          { _tag: 'NewBranch', name: '  ', base: 'main', worktree: true },
          { id: 'S01ABC' },
        );
        expect(prepared).toMatchObject({
          branch: 'code/s01abc',
          unnamed: true,
        });
        const named = yield* world.where.nameBranch(
          prepared.folder,
          'code/s01abc',
          'Fix the login — for Zoë’s café!',
        );
        expect(named).toBe('code/fix-the-login-for-zoe-s-cafe');
        expect((yield* world.read(prepared.folder))?.branch).toBe(named);

        const second = yield* startAt(
          world,
          { _tag: 'NewBranch', name: null, base: 'main', worktree: true },
          { id: 'S02' },
        );
        expect(
          yield* world.where.nameBranch(
            second.prepared.folder,
            'code/s02',
            'Fix the login: for Zoë’s café',
          ),
        ).toBe('code/fix-the-login-for-zoe-s-cafe-2');
      }),
    ));

  it('refuses a new branch with a name taken or git would not take, from a base not there, or before any commit', () =>
    inWorld([REPO, { path: `${HOME}/notes`, empty: true }], (world) =>
      Effect.gen(function* () {
        const tries = [
          { name: 'fix', base: 'main' },
          { name: 'bad name', base: 'main' },
          { name: 'new', base: 'nowhere' },
        ];
        const whys = yield* Effect.forEach(tries, ({ name, base }) =>
          Effect.map(
            failure(
              startAt(world, { _tag: 'NewBranch', name, base, worktree: true }),
            ),
            (error) => (error as { why: string }).why,
          ),
        );
        expect(whys).toEqual([
          'A branch named fix already exists. Pick it as an existing branch instead.',
          'bad name cannot be a branch name.',
          'There is no branch nowhere in this Project.',
        ]);
        expect(yield* world.calls).toEqual([]);
      }),
    ).then(() =>
      inWorld(
        [{ path: `${HOME}/notes`, empty: true }],
        (world) =>
          Effect.gen(function* () {
            const empty = yield* failure(
              startAt(world, {
                _tag: 'NewBranch',
                name: 'x',
                base: 'main',
                worktree: true,
              }),
            );
            expect(empty).toMatchObject({
              why: 'This Project has no commits yet, so there is nothing to branch from.',
            });
          }),
        '~/notes',
      ),
    ));
});

describe('switching the main folder', () => {
  const toFix = { _tag: 'Branch', branch: 'fix', worktree: false } as const;

  it('switches it, reporting the step, when nothing is in the way', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        yield* world.session('away', OLD_FEATURE, 'running');
        const { steps, prepared } = yield* startAt(world, toFix);
        expect(prepared).toEqual({
          folder: APP,
          branch: 'fix',
          unnamed: false,
        });
        expect(steps).toEqual([
          'switchingBranch running',
          'switchingBranch done',
        ]);
        expect((yield* world.read(APP))?.branch).toBe('fix');
      }),
    ));

  it('is refused while a Session runs there', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        yield* world.session('busy', `${APP}/web`, 'running');
        expect(yield* failure(startAt(world, toFix))).toMatchObject({
          _tag: 'WhereBlocked',
          sessions: ['busy'],
        });
        expect(yield* world.calls).toEqual([]);
      }),
    ));

  it('is refused while a Settled Session still runs there, and ignores a Settled one at rest', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        yield* world.session('busy', APP, 'running');
        yield* world.session('away', APP);
        for (const id of ['busy', 'away'])
          yield* sessions.update(id, { settledAt: 5 });
        expect(yield* failure(startAt(world, toFix))).toMatchObject({
          _tag: 'WhereBlocked',
          sessions: ['busy'],
        });
        expect(yield* world.calls).toEqual([]);
        yield* sessions.update('busy', { state: 'idle' });
        const { prepared } = yield* startAt(world, toFix);
        expect(prepared.branch).toBe('fix');
      }),
    ));

  it('is refused with uncommitted changes there, a new branch too', () =>
    inWorld([{ ...REPO, changed: true }], (world) =>
      Effect.gen(function* () {
        for (const where of [
          toFix,
          {
            _tag: 'NewBranch',
            name: 'n',
            base: 'main',
            worktree: false,
          } as const,
        ])
          expect(yield* failure(startAt(world, where))).toMatchObject({
            _tag: 'WhereBlocked',
            why: expect.stringContaining('uncommitted changes'),
          });
        expect(yield* world.calls).toEqual([]);
      }),
    ));

  it('asks first when idle Sessions there would see another branch', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        yield* world.session('resting', APP);
        expect(yield* failure(startAt(world, toFix))).toEqual(
          expect.objectContaining({
            _tag: 'SwitchNotConfirmed',
            branch: 'fix',
            sessions: ['resting'],
          }),
        );
        const { prepared } = yield* startAt(world, toFix, { confirmed: true });
        expect(prepared.branch).toBe('fix');
      }),
    ));

  it('holds one start at a time per repository, so a second sees the first running', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        const first = yield* Effect.forkChild(
          startAt(world, toFix, {
            id: 'first',
            start: (prepared) =>
              Effect.andThen(
                world.session('first', prepared.folder, 'running'),
                Effect.sleep('20 millis'),
              ),
          }),
        );
        yield* Effect.yieldNow;
        const second = yield* failure(
          startAt(
            world,
            { _tag: 'Branch', branch: 'main', worktree: false },
            { id: 'second' },
          ),
        );
        expect(second).toMatchObject({
          _tag: 'WhereBlocked',
          sessions: ['first'],
        });
        yield* Fiber.join(first);
      }),
    ));
});

describe('a start that fails', () => {
  const failing = { start: () => Effect.fail('the harness would not start') };

  it('switches the main folder back, and drops a branch it made', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        expect(
          yield* failure(
            startAt(
              world,
              { _tag: 'Branch', branch: 'fix', worktree: false },
              failing,
            ),
          ),
        ).toBe('the harness would not start');
        expect((yield* world.read(APP))?.branch).toBe('main');
        yield* failure(
          startAt(
            world,
            { _tag: 'NewBranch', name: 'made', base: 'fix', worktree: false },
            failing,
          ),
        );
        const after = yield* world.read(APP);
        expect(after?.branch).toBe('main');
        expect(after?.local.map(({ name }) => name)).toEqual([
          'main',
          'feature',
          'fix',
        ]);
      }),
    ));

  it('takes away a worktree it made, and its branch when new, never an existing one', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        yield* failure(
          startAt(
            world,
            { _tag: 'Branch', branch: 'fix', worktree: true },
            failing,
          ),
        );
        yield* failure(
          startAt(
            world,
            { _tag: 'NewBranch', name: null, base: 'main', worktree: true },
            failing,
          ),
        );
        const after = yield* world.read(APP);
        expect(after?.worktrees.map(({ path }) => path)).toEqual([
          APP,
          OLD_FEATURE,
        ]);
        expect(after?.local.map(({ name }) => name)).toEqual([
          'main',
          'feature',
          'fix',
        ]);
      }),
    ));

  it('is taken back when stopped while starting', () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        const started = yield* Effect.forkChild(
          startAt(
            world,
            { _tag: 'NewBranch', name: 'n', base: 'main', worktree: true },
            { start: () => Effect.never },
          ),
        );
        yield* Effect.sleep('5 millis');
        yield* Fiber.interrupt(started);
        expect((yield* world.read(APP))?.worktrees).toHaveLength(2);
        expect((yield* world.read(APP))?.local).toHaveLength(3);
      }),
    ));

  it("cleans up a worktree git left half made, and says so in plain words, never git's", () =>
    inWorld([REPO], (world) =>
      Effect.gen(function* () {
        yield* world.failNext('addWorktree', 'locked', true);
        const failed = yield* failure(
          startAt(world, {
            _tag: 'NewBranch',
            name: 'half',
            base: 'main',
            worktree: true,
          }),
        );
        expect(failed).toEqual(
          expect.objectContaining({
            _tag: 'GitFailed',
            why: 'Git is busy in this Project, another git command is running. Try again in a moment.',
          }),
        );
        const after = yield* world.read(APP);
        expect(after?.worktrees).toHaveLength(2);
        expect(after?.local.map(({ name }) => name)).not.toContain('half');

        yield* world.failNext('switchTo', 'changes');
        expect(
          yield* failure(
            startAt(world, { _tag: 'Branch', branch: 'fix', worktree: false }),
          ),
        ).toMatchObject({
          _tag: 'GitFailed',
          why: 'Switching to fix would overwrite uncommitted changes in the main folder. Commit or stash them first, or open it in a worktree.',
        });
        expect((yield* world.read(APP))?.branch).toBe('main');
      }),
    ));
});
