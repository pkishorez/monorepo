import { Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import type { Instance, InstanceOf } from '@kestack/kabuki/types';

import {
  uncommittedBase,
  type Branches,
  type ChangeSet,
} from '../../../../server/rpc/git/contract/index.js';
import type {
  PackageContents,
  Workspace,
} from '../../../../server/rpc/project/contract/index.js';
import {
  Projects,
  ProjectsProblem,
  type ProjectsService,
} from '../../../../services/projects/contract/index.js';
import { readsLayer } from '../../../../replica/index.js';
import { WhereSchema, type Where } from '../../../logic/shared/index.js';
import { Project } from '../index.js';
import {
  analysedOf,
  comparedOf,
  contentsOf,
  crumbsOf,
  exploredOf,
  listedOf,
  openIn,
  sideOf,
  type ProjectShape,
} from '../logic/shared/index.js';

const HostShape = Actor.define('Host', {
  input: Schema.Struct({ root: Schema.String, where: WhereSchema }),
  model: Schema.Struct({
    root: Schema.String,
    where: WhereSchema,
    moved: Schema.Array(WhereSchema),
    left: Schema.Number,
  }),
  message: {
    Moved: { where: WhereSchema },
    Left: {},
    Go: { where: WhereSchema },
  },
});

const Host = HostShape.build({
  init: ({ root, where }) => ({
    model: { root, where, moved: [], left: 0 },
  }),
  children: {
    project: Actor.child(Project, {
      input: ({ model }) => ({
        root: model.root,
        file: model.where.file,
        shots: model.where.shots,
      }),
      props: ({ model }) => ({ name: 'repo', ...model.where }),
      emits: {
        Moved: ({ _tag, ...where }) => ({ _tag: 'Moved', where }),
        Left: () => ({ _tag: 'Left' }),
      },
    }),
  },
  on: {
    Moved: ({ where }, { model }) => ({
      model: { where, moved: [...model.moved, where] },
    }),
    Go: ({ where }) => ({ model: { where } }),
    Left: (_, { model }) => ({ model: { left: model.left + 1 } }),
  },
});

const where = (fields: Partial<Where> = {}): Where => ({
  package: null,
  branch: null,
  base: null,
  mode: 'files',
  file: null,
  shots: false,
  ...fields,
});

const monorepo: Workspace = {
  kind: 'monorepo',
  name: 'mono',
  path: '/repo',
  packageManager: 'pnpm',
  packages: [
    {
      name: '@me/core',
      path: 'packages/core',
      private: false,
      dependencies: [],
      check: { _tag: 'Unchecked' },
    },
    {
      name: 'web',
      path: 'apps/web',
      private: true,
      dependencies: [{ name: '@me/core', kinds: ['runtime'] }],
      check: {
        _tag: 'Checked',
        violations: [],
        warnings: [],
        excepted: [],
        doors: [],
      },
    },
  ],
  cycles: [],
  files: ['package.json', 'docs/notes.md'],
};

const single: Workspace = {
  kind: 'single-package',
  name: 'solo',
  path: '/solo',
  packageManager: 'npm',
  packages: [
    {
      name: 'solo',
      path: '.',
      private: false,
      dependencies: [],
      check: { _tag: 'Unchecked' },
    },
  ],
  cycles: [],
  files: [],
};

const contents = (path: string): PackageContents => {
  const at = (file: string) => (path === '' ? file : `${path}/${file}`);
  return {
    path,
    files: [at('src/index.ts'), at('src/app/actor.ts'), at('README.md')],
    areas: [at('src')],
    imports: [[at('src/app/actor.ts'), at('src/index.ts')]],
    check: {
      _tag: 'Checked',
      warnings: [],
      excepted: [],
      doors: [],
      violations: [
        {
          from: at('src/app/actor.ts'),
          line: 1,
          column: 22,
          to: at('src/index.ts'),
          reason: 'door',
          message: "'src/index.ts' is beside or above this file.",
        },
      ],
    },
  };
};

const branches: Branches = {
  current: 'feature',
  defaultBase: 'main',
  branches: [
    { name: 'feature', remote: false, worktree: '/repo' },
    { name: 'main', remote: false, worktree: null },
    { name: 'next', remote: false, worktree: '/next' },
  ],
};

const changeSet: ChangeSet = {
  baseRef: 'abc123',
  files: [
    { path: 'apps/web/src/index.ts', status: 'modified' },
    { path: 'docs/gone.md', status: 'deleted' },
  ],
};

type Asked = Array<readonly [string, unknown]>;

const service = (asked: Asked): ProjectsService => {
  const answer =
    <A, I>(name: string, value: (input: I) => A) =>
    (input: I) =>
      Effect.sync(() => {
        asked.push([name, input]);
        return value(input);
      });
  return {
    projects: () => Effect.never,
    addProject: () => Effect.never,
    removeProject: () => Effect.never,
    listFolders: () => Effect.never,
    analyse: answer('analyse', ({ root }: { root: string }) => {
      const workspace = root === '/repo' ? monorepo : single;
      return {
        workspace,
        links:
          workspace === monorepo
            ? ([['apps/web', 'packages/core']] as const)
            : [],
        cycles: [],
      };
    }),
    readPackage: answer('readPackage', ({ path }: { path: string }) =>
      contents(path === '.' ? '' : path),
    ),
    branches: answer('branches', () => branches),
    changes: answer('changes', () => changeSet),
    readFile: answer('readFile', ({ path }: { path: string }) => ({
      path,
      content: 'text',
    })),
    lookAtShots: () => Effect.never,
    takeShots: () => Stream.never,
    stopShots: () => Effect.void,
    fileDiff: answer('fileDiff', ({ path }: { path: string }) => ({
      path,
      hunks: [],
    })),
  };
};

const settle = Effect.promise(
  () => new Promise((done) => setTimeout(done, 20)),
);
const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const walk = (at: Instance): ReadonlyArray<Instance> => [
  at,
  ...Object.values(at.children).flatMap((child) =>
    ((Array.isArray(child) ? child : [child]) as Array<Instance>).flatMap(walk),
  ),
];
type App = Runtime<typeof Host>;

const find = (app: App, actor: string) =>
  walk(app.snapshot.root).find((each) => each.actor === actor);
const project = (app: App) =>
  find(app, 'Project') as unknown as InstanceOf<typeof ProjectShape>;
const opened = (app: App) => {
  const held = project(app);
  return openIn(held, listedOf(held)!);
};
const host = (app: App) =>
  app.snapshot.root.model as {
    where: Where;
    moved: ReadonlyArray<Where>;
    left: number;
  };
const send = (
  app: App,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.at(find(app, 'Project')!.path)!.send(message as any);
const named = (asked: Asked, name: string) =>
  asked.filter(([each]) => each === name).map(([, input]) => input);

const start = (
  at: Partial<Where> = {},
  asked: Asked = [],
  overrides: Partial<ProjectsService> = {},
  root = '/repo',
) =>
  Runtime.scoped(Host, {
    input: { root, where: where(at) },
    layer: readsLayer.pipe(
      Layer.provideMerge(
        Layer.merge(
          Layer.succeed(Projects)({ ...service(asked), ...overrides }),
          ReplicaMemory.layer(),
        ),
      ),
    ),
  });

describe('Project', () => {
  it('opens a Monorepo with each Package one row, its folders open', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({}, asked);
        yield* settle;
        expect(named(asked, 'analyse')).toEqual([
          { root: '/repo', branch: null },
        ]);
        expect(listedOf(project(app))!.leaves).toEqual([
          { path: 'package.json', kind: 'file' },
          { path: 'docs/notes.md', kind: 'file' },
          { path: 'packages/core', kind: 'package' },
          { path: 'apps/web', kind: 'package' },
        ]);
        expect(opened(app)).toEqual(['apps', 'packages']);
        expect(host(app).moved).toEqual([]);
      }),
    ));

  it('takes a Single Package straight to its files', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({}, [], {}, '/solo');
        yield* settle;
        expect(contentsOf(project(app))).toMatchObject({ path: '' });
        expect(opened(app)).toEqual(['src']);
      }),
    ));

  it('selects a Package when tapped, shows only it when asked, and steps back out', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({}, asked);
        yield* settle;
        send(app, { _tag: 'RowTapped', path: 'apps/web' });
        expect(project(app).model.folder).toBe('apps/web');
        expect(exploredOf(project(app))!.centre).toBe('apps/web');
        expect(host(app).moved).toEqual([]);

        send(app, { _tag: 'ShownAlone', path: 'apps/web' });
        yield* settle;
        expect(host(app).where).toEqual(where({ package: 'apps/web' }));
        expect(named(asked, 'readPackage')).toEqual([
          { root: '/repo', branch: null, path: 'apps/web' },
        ]);
        expect(crumbsOf(project(app)).map(({ path }) => path)).toEqual([
          '',
          'apps',
          'apps/web',
        ]);

        send(app, { _tag: 'ShownAlone', path: 'apps/web/src' });
        expect(host(app).where).toEqual(where({ package: 'apps/web' }));
        expect(project(app).model.focus).toBe('apps/web/src');

        send(app, { _tag: 'Left' });
        expect(project(app).model.focus).toBeNull();
        expect(host(app).where).toEqual(where({ package: 'apps/web' }));
        send(app, { _tag: 'Left' });
        expect(host(app).where).toEqual(where());
        send(app, { _tag: 'Left' });
        expect(host(app).left).toBe(1);
      }),
    ));

  it('opens a folded folder when tapped, and never folds an open one', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ package: 'apps/web' });
        yield* settle;
        send(app, { _tag: 'RowTapped', path: 'apps/web/src/app' });
        send(app, { _tag: 'RowTapped', path: 'apps/web/src/app' });
        expect(opened(app)).toEqual(['apps/web/src', 'apps/web/src/app']);
        send(app, { _tag: 'FolderToggled', path: 'apps/web/src/app' });
        expect(opened(app)).toEqual(['apps/web/src']);
      }),
    ));

  it('folds a folder with everything in it, then opens it all', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ package: 'apps/web' });
        yield* settle;
        send(app, { _tag: 'EverythingToggled', path: 'apps/web/src' });
        expect(opened(app)).toEqual([]);
        send(app, { _tag: 'EverythingToggled', path: 'apps/web/src' });
        expect(opened(app)).toEqual(['apps/web/src', 'apps/web/src/app']);
        send(app, { _tag: 'EverythingToggled', path: '' });
        expect(opened(app)).toEqual([]);
        send(app, { _tag: 'EverythingToggled', path: '' });
        expect(opened(app)).toEqual(['apps/web/src', 'apps/web/src/app']);
      }),
    ));

  it('opens a file at the Place, as its diff among the changes', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ branch: 'next' }, asked);
        yield* settle;
        send(app, { _tag: 'RowTapped', path: 'docs/notes.md' });
        yield* settle;
        expect(host(app).where).toMatchObject({ file: 'docs/notes.md' });
        expect(sideOf(project(app))).toBe('contents');
        expect(named(asked, 'readFile')).toEqual([
          { root: '/repo', branch: 'next', path: 'docs/notes.md' },
        ]);
        send(app, { _tag: 'ModeChosen', mode: 'changes' });
        send(app, { _tag: 'RowTapped', path: 'apps/web/src/index.ts' });
        yield* settle;
        expect(named(asked, 'fileDiff')).toMatchObject([
          { path: 'apps/web/src/index.ts', base: 'main' },
        ]);
        expect(find(app, 'File')!.props).toMatchObject({
          position: { at: 1, of: 2 },
          since: { base: 'main', deleted: false },
        });
      }),
    ));

  it('steps through the changed files by path, inside the Package entered, and stops at each end', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({
          mode: 'changes',
          file: 'apps/web/src/index.ts',
        });
        yield* settle;
        send(app, { _tag: 'Stepped', by: -1 });
        expect(host(app).moved).toEqual([]);
        send(app, { _tag: 'Stepped', by: 1 });
        yield* settle;
        expect(host(app).where).toMatchObject({ file: 'docs/gone.md' });
        app.root.send({
          _tag: 'Go',
          where: where({
            mode: 'changes',
            package: 'apps/web',
            file: 'apps/web/src/index.ts',
          }),
        });
        yield* settle;
        expect(find(app, 'File')!.props).toMatchObject({
          position: { at: 1, of: 1 },
        });
      }),
    ));

  it('keeps showing the same folder as the changes are left', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ mode: 'changes' });
        yield* settle;
        send(app, { _tag: 'ShownAlone', path: 'apps/web/src' });
        send(app, { _tag: 'ModeChosen', mode: 'files' });
        yield* settle;
        expect(host(app).where).toEqual(where({ package: 'apps/web' }));
        expect(project(app).model.focus).toBe('apps/web/src');
      }),
    ));

  it('leaves a deleted file behind with the changes', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ mode: 'changes', file: 'docs/gone.md' });
        yield* settle;
        send(app, { _tag: 'ModeChosen', mode: 'files' });
        expect(host(app).where).toEqual(where());
      }),
    ));

  it('shows the tree again once the open file is taken away', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        yield* settle;
        send(app, { _tag: 'RowTapped', path: 'docs/notes.md' });
        expect(sideOf(project(app))).toBe('contents');
        app.root.send({ _tag: 'Go', where: where() });
        expect(sideOf(project(app))).toBe('tree');
        send(app, { _tag: 'SideChosen', side: 'contents' });
        expect(sideOf(project(app))).toBe('contents');
      }),
    ));

  it('opens all the tree shows on one press, whatever was open before', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({}, [], {
          analyse: () =>
            Effect.succeed({
              workspace: { ...monorepo, files: ['apps/web/src/index.ts'] },
              links: [],
              cycles: [],
            }),
        });
        yield* settle;
        for (const path of ['apps', 'packages'])
          send(app, { _tag: 'FolderToggled', path });
        send(app, { _tag: 'EverythingToggled', path: '' });
        expect(opened(app).toSorted()).toEqual(['apps', 'packages']);
      }),
    ));

  it('shows another branch, and names the current one as none', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ package: 'apps/web' }, asked);
        yield* settle;
        send(app, { _tag: 'BranchChosen', branch: 'next' });
        yield* settle;
        expect(host(app).where).toMatchObject({ branch: 'next' });
        expect(named(asked, 'readPackage')).toEqual([
          { root: '/repo', branch: null, path: 'apps/web' },
          { root: '/repo', branch: 'next', path: 'apps/web' },
        ]);
        send(app, { _tag: 'BranchChosen', branch: 'feature' });
        expect(host(app).where).toMatchObject({ branch: null });
      }),
    ));

  it('reads no changes while there is nothing to compare, and says why', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ base: 'feature', mode: 'changes' }, asked);
        yield* settle;
        expect(comparedOf(project(app)).value).toMatchObject({
          blocked: expect.stringContaining('feature is the branch'),
          files: [],
        });
        send(app, { _tag: 'BranchChosen', branch: 'main' });
        send(app, { _tag: 'BaseChosen', base: uncommittedBase });
        yield* settle;
        expect(comparedOf(project(app)).value).toMatchObject({
          blocked: expect.stringContaining('main is not checked out'),
        });
        send(app, { _tag: 'BranchChosen', branch: 'next' });
        yield* settle;
        expect(named(asked, 'changes').at(-1)).toEqual({
          root: '/repo',
          branch: 'next',
          base: uncommittedBase,
        });
      }),
    ));

  it('keeps everything on screen while it is read again', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        let slow = false;
        const app = yield* start({ mode: 'changes' }, asked, {
          changes: () => (slow ? Effect.never : Effect.succeed(changeSet)),
        });
        yield* settle;
        slow = true;
        send(app, { _tag: 'Retried' });
        yield* settle;
        expect(named(asked, 'analyse')).toHaveLength(2);
        expect(comparedOf(project(app)).value).toMatchObject({
          files: changeSet.files,
        });
      }),
    ));

  it('opens the pictures of a Package in place of a file, and closes them on the way out', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start(
          { package: 'apps/web', file: 'apps/web/README.md' },
          [],
          {
            readPackage: () =>
              Effect.succeed({
                ...contents('apps/web'),
                files: ['apps/web/src/actor-web/stories/index.ts'],
              }),
          },
        );
        yield* settle;
        send(app, { _tag: 'ShotsAsked' });
        yield* settle;
        expect(host(app).where).toMatchObject({ file: null, shots: true });
        expect(find(app, 'Shots')).toBeDefined();
        send(app, { _tag: 'Left' });
        expect(host(app).where).toEqual(where());
      }),
    ));

  it('says why a project cannot be opened, and opens it when read again', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        let tries = 0;
        const app = yield* start({}, asked, {
          analyse: (at) =>
            tries++ === 0
              ? Effect.fail(
                  new ProjectsProblem({
                    reason: 'missing',
                    message: '~/repo does not exist.',
                  }),
                )
              : service(asked).analyse(at),
        });
        yield* settle;
        expect(find(app, 'Project')!.data).toMatchObject({
          analysis: {
            value: {
              _tag: 'Failure',
              error: { reason: 'missing', message: '~/repo does not exist.' },
            },
          },
        });
        send(app, { _tag: 'Retried' });
        yield* settle;
        expect(analysedOf(project(app))).not.toBeNull();
      }),
    ));
});
