import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import type { Instance } from '@kestack/kabuki/types';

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
import { Project } from '../index.js';

const WhereSchema = Schema.Struct({
  package: Schema.NullOr(Schema.String),
  branch: Schema.NullOr(Schema.String),
  base: Schema.NullOr(Schema.String),
  changes: Schema.Boolean,
});
type Where = typeof WhereSchema.Type;

const HostShape = Actor.define('Host', {
  input: Schema.Struct({ root: Schema.String, where: WhereSchema }),
  model: Schema.Struct({
    root: Schema.String,
    where: WhereSchema,
    moved: Schema.Array(WhereSchema),
    switched: Schema.Number,
    deleted: Schema.Boolean,
    unchanged: Schema.Literals(['show', 'dim', 'hide']),
    ignored: Schema.Boolean,
    shown: Schema.Struct({
      violations: Schema.Boolean,
      exceptions: Schema.Boolean,
      allowed: Schema.Boolean,
      dev: Schema.Boolean,
    }),
    outside: Schema.Boolean,
    reloads: Schema.Number,
  }),
  message: {
    Moved: { where: WhereSchema },
    Reloaded: {},
    DeletedToggled: {},
    UnchangedChosen: { unchanged: Schema.Literals(['show', 'dim', 'hide']) },
    IgnoredToggled: {},
    ShownToggled: {
      kind: Schema.Literals(['violations', 'exceptions', 'allowed', 'dev']),
    },
    OutsideToggled: {},
    Go: { where: WhereSchema },
    SwitchAsked: {},
  },
});

const Host = HostShape.build({
  init: ({ root, where }) => ({
    model: {
      root,
      where,
      moved: [],
      switched: 0,
      deleted: true,
      unchanged: 'dim',
      ignored: true,
      shown: { violations: true, exceptions: true, allowed: true, dev: true },
      outside: true,
      reloads: 0,
    },
  }),
  children: {
    project: Actor.child(Project, {
      input: ({ model }) => ({ root: model.root }),
      props: ({ model }) => ({
        name: 'repo',
        ...model.where,
        deleted: model.deleted,
        unchanged: model.unchanged,
        ignored: model.ignored,
        shown: model.shown,
        outside: model.outside,
        reloads: model.reloads,
      }),
      emits: {
        Moved: ({ _tag, ...where }) => ({ _tag: 'Moved', where }),
        DeletedToggled: () => ({ _tag: 'DeletedToggled' }),
        UnchangedChosen: ({ unchanged }) => ({
          _tag: 'UnchangedChosen',
          unchanged,
        }),
        IgnoredToggled: () => ({ _tag: 'IgnoredToggled' }),
        ShownToggled: ({ kind }) => ({ _tag: 'ShownToggled', kind }),
        OutsideToggled: () => ({ _tag: 'OutsideToggled' }),
        SwitchAsked: () => ({ _tag: 'SwitchAsked' }),
      },
    }),
  },
  on: {
    Moved: ({ where }, { model }) => ({
      model: { where, moved: [...model.moved, where] },
    }),
    Go: ({ where }) => ({ model: { where } }),
    Reloaded: (_, { model }) => ({ model: { reloads: model.reloads + 1 } }),
    DeletedToggled: (_, { model }) => ({ model: { deleted: !model.deleted } }),
    UnchangedChosen: ({ unchanged }) => ({ model: { unchanged } }),
    IgnoredToggled: (_, { model }) => ({ model: { ignored: !model.ignored } }),
    ShownToggled: ({ kind }, { model }) => ({
      model: { shown: { ...model.shown, [kind]: !model.shown[kind] } },
    }),
    OutsideToggled: (_, { model }) => ({ model: { outside: !model.outside } }),
    SwitchAsked: (_, { model }) => ({
      model: { switched: model.switched + 1 },
    }),
  },
});

const where = (fields: Partial<Where> = {}): Where => ({
  package: null,
  branch: null,
  base: null,
  changes: false,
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
    { name: 'feature', worktree: '/repo' },
    { name: 'main', worktree: null },
    { name: 'next', worktree: '/next' },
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
const project = (app: App) => find(app, 'Project')!;
const host = (app: App) =>
  app.snapshot.root.model as {
    where: Where;
    moved: ReadonlyArray<Where>;
    switched: number;
  };
const send = (
  app: App,
  actor: string,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.at(find(app, actor)!.address)!.send(message as any);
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
    layer: Layer.succeed(Projects)({ ...service(asked), ...overrides }),
  });

describe('Project', () => {
  it('opens a Monorepo in its tree, each Package one node', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({}, asked);
        yield* settle;
        expect(project(app).state).toMatchObject({ _tag: 'Monorepo' });
        expect(named(asked, 'analyse')).toEqual([
          { root: '/repo', branch: null },
        ]);
        expect(project(app).model).toMatchObject({ branches });
        const tree = find(app, 'Tree')!;
        expect(tree.props).toMatchObject({
          base: '',
          name: 'repo',
          files: ['package.json', 'docs/notes.md'],
          packages: [
            {
              path: 'packages/core',
              name: '@me/core',
              check: { _tag: 'Unchecked' },
            },
            {
              path: 'apps/web',
              name: 'web',
              check: {
                _tag: 'Checked',
                violations: [],
                warnings: [],
                excepted: [],
                doors: [],
              },
            },
          ],
          links: [['apps/web', 'packages/core']],
          broken: [],
          changes: null,
        });
        expect(tree.model).toMatchObject({ open: ['apps', 'packages'] });
        expect(host(app).moved).toEqual([]);
      }),
    ));

  it('enters a Package on a double click, at the branch, and leaves it from All packages in its trail', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({}, asked);
        yield* settle;
        send(app, 'Tree', { _tag: 'Entered', path: 'apps/web' });
        yield* settle;
        expect(host(app).where).toEqual(where({ package: 'apps/web' }));
        expect(find(app, 'Package')!.state).toMatchObject({
          _tag: 'Contents',
        });
        const trees = walk(app.snapshot.root).filter(
          (each) => each.actor === 'Tree',
        );
        expect(
          trees.find(({ props }) => props.base === 'apps/web'),
        ).toMatchObject({
          props: {
            broken: [
              {
                from: 'apps/web/src/app/actor.ts',
                to: 'apps/web/src/index.ts',
                line: 1,
                column: 22,
                message: "'src/index.ts' is beside or above this file.",
              },
            ],
          },
        });
        expect(named(asked, 'readPackage')).toEqual([
          { root: '/repo', branch: null, path: 'apps/web' },
        ]);
        const inner = trees.find(({ props }) => props.base === 'apps/web')!;
        expect(inner.props).toMatchObject({ leavable: true });
        expect(find(app, 'Tree')!.props).toMatchObject({ leavable: false });
        app.at(inner.address)!.send({ _tag: 'Left' } as any);
        yield* settle;
        expect(find(app, 'Package')).toBeUndefined();
        expect(host(app).moved.map((one) => one.package)).toEqual([
          'apps/web',
          null,
        ]);
      }),
    ));

  it('takes a Single Package straight to its Package', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({}, [], {}, '/solo');
        yield* settle;
        expect(project(app).state).toMatchObject({ _tag: 'Package' });
        expect(find(app, 'Package')!.model).toMatchObject({
          path: '.',
          name: 'repo',
        });
        expect(find(app, 'Tree')!.props).toMatchObject({
          base: '',
          areas: ['src'],
          leavable: false,
        });
      }),
    ));

  it('analyses another branch with the views on screen, and names the current one as none', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ package: 'apps/web' }, asked);
        yield* settle;
        const tree = find(app, 'Tree')!.address;
        send(app, 'Project', { _tag: 'BranchChosen', branch: 'next' });
        yield* settle;
        expect(host(app).where).toMatchObject({ branch: 'next' });
        expect(named(asked, 'analyse')).toEqual([
          { root: '/repo', branch: null },
          { root: '/repo', branch: 'next' },
        ]);
        expect(find(app, 'Tree')!.address).toEqual(tree);
        expect(named(asked, 'readPackage')).toEqual([
          { root: '/repo', branch: null, path: 'apps/web' },
          { root: '/repo', branch: 'next', path: 'apps/web' },
        ]);
        send(app, 'Project', { _tag: 'BranchChosen', branch: 'feature' });
        expect(host(app).where).toMatchObject({ branch: null });
        send(app, 'Project', { _tag: 'BaseChosen', base: 'next' });
        expect(host(app).where).toMatchObject({ base: 'next' });
        send(app, 'Project', { _tag: 'BaseChosen', base: 'main' });
        expect(host(app).where).toMatchObject({ base: null });
      }),
    ));

  it('reads what the branch changed while Changes is on, and colours the tree', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({}, asked);
        yield* settle;
        expect(named(asked, 'changes')).toEqual([]);
        send(app, 'Project', { _tag: 'ChangesToggled' });
        yield* settle;
        expect(host(app).where).toMatchObject({ changes: true });
        expect(named(asked, 'changes')).toEqual([
          { root: '/repo', branch: null, base: 'main' },
        ]);
        expect(find(app, 'Tree')!.props).toMatchObject({
          changes: changeSet.files,
        });
        send(app, 'Project', { _tag: 'ChangesToggled' });
        expect(find(app, 'Tree')!.props).toMatchObject({ changes: null });
      }),
    ));

  it('reads no changes while the branch is the one compared to', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ base: 'feature', changes: true }, asked);
        yield* settle;
        expect(named(asked, 'changes')).toEqual([]);
        expect(find(app, 'Tree')!.props).toMatchObject({ changes: null });
      }),
    ));

  it('reads only uncommitted work of a checked-out branch, and none of one that is not', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start(
          { branch: 'next', base: uncommittedBase, changes: true },
          asked,
        );
        yield* settle;
        expect(named(asked, 'changes')).toEqual([
          { root: '/repo', branch: 'next', base: uncommittedBase },
        ]);
        send(app, 'Project', { _tag: 'BranchChosen', branch: 'main' });
        yield* settle;
        expect(named(asked, 'changes')).toHaveLength(1);
        expect(find(app, 'Tree')!.props).toMatchObject({ changes: null });
      }),
    ));

  it('opens a file beside the tree, as its diff once the branch changed it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ branch: 'next' });
        yield* settle;
        send(app, 'Tree', { _tag: 'Opened', path: 'docs/notes.md' });
        expect(find(app, 'Viewer')!.state).toMatchObject({ _tag: 'File' });
        expect(find(app, 'FileViewer')!.model).toEqual({
          root: '/repo',
          branch: 'next',
          path: 'docs/notes.md',
          base: null,
          status: null,
          besideFolderList: false,
        });
        send(app, 'FileViewer', { _tag: 'Closed' });
        expect(find(app, 'Viewer')).toBeUndefined();

        send(app, 'Project', { _tag: 'ChangesToggled' });
        yield* settle;
        send(app, 'Tree', { _tag: 'Opened', path: 'apps/web/src/index.ts' });
        yield* settle;
        expect(find(app, 'FileViewer')!.model).toMatchObject({
          base: 'main',
          status: 'modified',
        });
        expect(find(app, 'FileViewer')!.state).toMatchObject({ _tag: 'Diff' });
      }),
    ));

  it('reads the project, its Package and the open file again on a reload, keeping them open', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ package: 'apps/web' }, asked);
        yield* settle;
        send(app, 'Tree', { _tag: 'Opened', path: 'docs/notes.md' });
        yield* settle;
        const before = (name: string) => named(asked, name).length;
        const counts = ['analyse', 'branches', 'readPackage', 'readFile'].map(
          before,
        );
        app.root.send({ _tag: 'Reloaded' });
        yield* settle;
        expect(
          ['analyse', 'branches', 'readPackage', 'readFile'].map(before),
        ).toEqual(counts.map((count) => count + 1));
        expect(project(app).state).toMatchObject({ _tag: 'Monorepo' });
        expect(find(app, 'Package')!.state).toMatchObject({ _tag: 'Contents' });
        expect(find(app, 'FileViewer')!.model).toMatchObject({
          path: 'docs/notes.md',
        });
      }),
    ));

  it('says why a project cannot be opened, in a sentence, and reads it again when asked', () =>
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
        expect(project(app).state).toMatchObject({
          _tag: 'Failure',
          problem: '~/repo does not exist.',
          missing: true,
        });
        send(app, 'Project', { _tag: 'Retried' });
        yield* settle;
        expect(project(app).state).toMatchObject({ _tag: 'Monorepo' });
        expect(named(asked, 'branches')).toHaveLength(2);
        send(app, 'Project', { _tag: 'SwitchAsked' });
        expect(host(app).switched).toBe(1);
      }),
    ));

  it('views a folder: what changed in it while Changes is on, every file else; one of file and folder at a time', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ package: 'apps/web' });
        yield* settle;
        const inner = walk(app.snapshot.root)
          .filter((each) => each.actor === 'Tree')
          .at(-1)!;
        app.at(inner.address)!.send({
          _tag: 'Viewed',
          path: 'apps/web/src',
          files: ['apps/web/src/index.ts', 'apps/web/src/app/actor.ts'],
        } as any);
        yield* settle;
        expect(find(app, 'Viewer')!.model).toEqual({
          root: '/repo',
          branch: null,
        });
        expect(find(app, 'Viewer')!.state).toMatchObject({
          _tag: 'Folder',
          base: null,
          path: 'apps/web/src',
          title: 'apps/web/src',
          files: ['apps/web/src/index.ts', 'apps/web/src/app/actor.ts'],
          areas: ['apps/web/src'],
        });
        expect(find(app, 'FileViewer')!.model).toMatchObject({
          path: 'apps/web/src/app/actor.ts',
        });

        send(app, 'Project', { _tag: 'ChangesToggled' });
        yield* settle;
        expect(find(app, 'Viewer')!.state).toMatchObject({
          base: 'main',
          changed: [{ path: 'apps/web/src/index.ts', status: 'modified' }],
        });
        expect(find(app, 'FileViewer')!.model).toMatchObject({
          path: 'apps/web/src/index.ts',
        });

        send(app, 'Tree', { _tag: 'Opened', path: 'apps/web/README.md' });
        expect(find(app, 'Viewer')!.state).toMatchObject({ _tag: 'File' });
        expect(find(app, 'FileViewer')!.model).toMatchObject({
          path: 'apps/web/README.md',
        });
      }),
    ));

  it("views a Package's changes from the Monorepo's tree, turning Changes on", () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({}, asked);
        yield* settle;
        send(app, 'Tree', { _tag: 'Viewed', path: 'apps/web', files: [] });
        expect(host(app).where).toMatchObject({ package: null, changes: true });
        yield* settle;
        expect(named(asked, 'changes')).toHaveLength(1);
        expect(find(app, 'Viewer')!.state).toMatchObject({
          path: 'apps/web',
          base: 'main',
          changed: [{ path: 'apps/web/src/index.ts', status: 'modified' }],
        });
        app.root.send({ _tag: 'Go', where: where() });
        yield* settle;
        expect(find(app, 'Viewer')!.state).toMatchObject({
          path: 'apps/web',
          base: null,
          changed: [],
        });
      }),
    ));

  it("views the repository's root by the project's name", () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ changes: true });
        yield* settle;
        send(app, 'Tree', { _tag: 'Viewed', path: '', files: [] });
        yield* settle;
        expect(find(app, 'Viewer')!.state).toMatchObject({
          title: 'repo',
          changed: changeSet.files,
        });
        send(app, 'Viewer', { _tag: 'Closed' });
        expect(find(app, 'Viewer')).toBeUndefined();
      }),
    ));

  it('closes what is open in a Package once the host names another, and keeps it closed', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ package: 'apps/web' });
        yield* settle;
        send(app, 'Tree', { _tag: 'Opened', path: 'docs/notes.md' });
        expect(find(app, 'Viewer')).toBeDefined();
        app.root.send({ _tag: 'Go', where: where() });
        expect(find(app, 'Viewer')).toBeUndefined();
        yield* settle;
        app.root.send({ _tag: 'Go', where: where({ package: 'apps/web' }) });
        yield* settle;
        expect(find(app, 'Viewer')).toBeUndefined();
        expect(project(app).model).toMatchObject({ open: null });
      }),
    ));

  it("draws a folder looked into by the tree's settings, and changes them for both", () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ changes: true });
        yield* settle;
        send(app, 'Tree', { _tag: 'Viewed', path: '', files: [] });
        yield* settle;
        expect(find(app, 'Viewer')!.props).toEqual({
          unchanged: 'dim',
          deleted: true,
          ignored: true,
        });
        send(app, 'Viewer', {
          _tag: 'UnchangedChosen',
          unchanged: 'hide',
        });
        send(app, 'Viewer', { _tag: 'IgnoredToggled' });
        expect(find(app, 'Tree')!.props).toMatchObject({
          unchanged: 'hide',
          ignored: false,
        });
        expect(find(app, 'Viewer')!.props).toMatchObject({
          unchanged: 'hide',
          ignored: false,
        });
      }),
    ));

  it('leaves out the deleted files, from the tree and a folder looked into alike', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ changes: true });
        yield* settle;
        send(app, 'Project', { _tag: 'DeletedToggled' });
        expect(find(app, 'Tree')!.props).toMatchObject({
          changes: [changeSet.files[0]],
        });

        send(app, 'Tree', { _tag: 'Viewed', path: '', files: [] });
        yield* settle;
        expect(find(app, 'Viewer')!.state).toMatchObject({
          changed: changeSet.files,
        });
        expect(find(app, 'Viewer')!.props).toMatchObject({
          deleted: false,
        });
        send(app, 'Viewer', { _tag: 'DeletedToggled' });
        expect(find(app, 'Tree')!.props).toMatchObject({
          changes: changeSet.files,
        });
        expect(find(app, 'Viewer')!.props).toMatchObject({
          deleted: true,
        });
      }),
    ));

  it('draws what the branch left unchanged faded, to start with, or as chosen', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ changes: true });
        yield* settle;
        expect(find(app, 'Tree')!.props).toMatchObject({ unchanged: 'dim' });
        send(app, 'Project', { _tag: 'UnchangedChosen', unchanged: 'hide' });
        expect(find(app, 'Tree')!.props).toMatchObject({ unchanged: 'hide' });
      }),
    ));

  it('hands the tree the Package dependencies declared only as devDependencies, and hides them once asked', () =>
    run(
      Effect.gen(function* () {
        const tools = {
          name: 'tools',
          path: 'apps/tools',
          private: true,
          dependencies: [
            { name: '@me/core', kinds: ['dev' as const] },
            { name: 'web', kinds: ['runtime' as const, 'dev' as const] },
          ],
          check: { _tag: 'Unchecked' as const },
        };
        const app = yield* start({}, [], {
          analyse: () =>
            Effect.succeed({
              workspace: {
                ...monorepo,
                packages: [...monorepo.packages, tools],
              },
              links: [
                ['apps/web', 'packages/core'],
                ['apps/tools', 'packages/core'],
                ['apps/tools', 'apps/web'],
              ],
              cycles: [],
            }),
        });
        yield* settle;
        expect(find(app, 'Tree')!.props).toMatchObject({
          dev: [['apps/tools', 'packages/core']],
          shown: { dev: true },
        });
        send(app, 'Project', { _tag: 'ShownToggled', kind: 'dev' });
        expect(find(app, 'Tree')!.props).toMatchObject({
          shown: { dev: false },
        });
      }),
    ));

  it("draws a Package's ignored files to start with, and leaves them out once asked, in it too", () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ package: 'apps/web' });
        yield* settle;
        expect(find(app, 'Tree')!.props).toMatchObject({ ignored: true });
        send(app, 'Project', { _tag: 'IgnoredToggled' });
        expect(find(app, 'Tree')!.props).toMatchObject({ ignored: false });
      }),
    ));
});
