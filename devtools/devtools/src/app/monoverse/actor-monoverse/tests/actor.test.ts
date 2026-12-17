import { Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import type { Instance } from '@kestack/kabuki/types';

import { readsLayer } from '../../replica/index.js';
import type { Branches } from '../../server/rpc/git/contract/index.js';
import type { ProjectEntry } from '../../server/rpc/projects/contract/index.js';
import type {
  PackageContents,
  Workspace,
} from '../../server/rpc/project/contract/index.js';
import { Monoverse, PlaceSchema, type Place } from '../index.js';
import {
  Projects,
  type ProjectsService,
} from '../../services/projects/contract/index.js';

const HostShape = Actor.define('Host', {
  input: PlaceSchema,
  model: Schema.Struct({
    place: PlaceSchema,
    moved: Schema.Array(PlaceSchema),
  }),
  message: {
    Moved: { place: PlaceSchema },
    Go: { place: PlaceSchema },
  },
});

const Host = HostShape.build({
  init: (place) => ({ model: { place, moved: [] } }),
  children: {
    monoverse: Actor.child(Monoverse, {
      input: ({ model }) => model.place,
      props: ({ model }) => model.place,
      emits: { Moved: ({ _tag, ...place }) => ({ _tag: 'Moved', place }) },
    }),
  },
  on: {
    Moved: ({ place }, { model }) => ({
      model: { place, moved: [...model.moved, place] },
    }),
    Go: ({ place }) => ({ model: { place } }),
  },
});

const place = (fields: Partial<Place> = {}): Place => ({
  project: null,
  package: null,
  branch: null,
  base: null,
  mode: 'files',
  file: null,
  shots: false,
  ...fields,
});

const entry = (id: string, path: string): ProjectEntry => ({
  id,
  path,
  name: path.slice(1),
  addedAt: 1,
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
    projects: answer('projects', () => [
      entry('m', '/repo'),
      entry('s', '/solo'),
    ]),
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
    changes: answer('changes', () => ({ baseRef: 'abc123', files: [] })),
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

const layer = (asked: Asked) =>
  readsLayer.pipe(
    Layer.provideMerge(
      Layer.merge(
        Layer.succeed(Projects)(service(asked)),
        ReplicaMemory.layer(),
      ),
    ),
  );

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
const host = (app: App) =>
  app.snapshot.root.model as { place: Place; moved: ReadonlyArray<Place> };
const send = (
  app: App,
  actor: string,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.at(find(app, actor)!.path)!.send(message as any);
const named = (asked: Asked, name: string) =>
  asked.filter(([each]) => each === name).map(([, input]) => input);

const start = (at: Partial<Place>, asked: Asked = []) =>
  Runtime.scoped(Host, {
    input: place(at),
    layer: layer(asked),
  });

describe('Monoverse', () => {
  it('opens the project its Input names, at the Place', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ project: 'm', base: 'next' }, asked);
        yield* settle;
        expect(find(app, 'Project')!.props).toEqual({
          name: 'repo',
          package: null,
          branch: null,
          base: 'next',
          mode: 'files',
          file: null,
          shots: false,
        });
        expect(named(asked, 'analyse')).toEqual([
          { root: '/repo', branch: null },
        ]);
        expect(host(app).moved).toEqual([]);
      }),
    ));

  it('moves the Place as a Package is entered, and left', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ project: 'm' });
        yield* settle;
        send(app, 'Project', { _tag: 'ShownAlone', path: 'apps/web' });
        yield* settle;
        expect(host(app).place).toEqual(
          place({ project: 'm', package: 'apps/web' }),
        );
        expect(find(app, 'Project')!.props).toMatchObject({
          package: 'apps/web',
        });
        send(app, 'Project', { _tag: 'Left' });
        expect(host(app).moved.map((one) => one.package)).toEqual([
          'apps/web',
          null,
        ]);
      }),
    ));

  it('shows the list for a project not saved, and opens one picked', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ project: 'gone', branch: 'x' });
        yield* settle;
        expect(find(app, 'Project')).toBeUndefined();
        expect(find(app, 'ProjectList')).toBeDefined();
        send(app, 'Monoverse', {
          _tag: 'Picked',
          project: entry('n', '/repo'),
        });
        yield* settle;
        expect(find(app, 'Project')).toBeDefined();
        expect(host(app).place).toEqual(place({ project: 'n' }));
      }),
    ));

  it('goes back to the list from the project, and forgets where it was in it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ project: 'm', branch: 'next' });
        yield* settle;
        send(app, 'Project', { _tag: 'Left' });
        expect(find(app, 'Project')).toBeUndefined();
        expect(host(app).place).toEqual(place());
      }),
    ));

  it('keeps the same Project as another branch is chosen in it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ project: 'm', package: 'apps/web' });
        yield* settle;
        const project = find(app, 'Project')!.path;
        send(app, 'Project', { _tag: 'BranchChosen', branch: 'next' });
        yield* settle;
        expect(host(app).place).toMatchObject({ branch: 'next' });
        expect(find(app, 'Project')!.path).toBe(project);
      }),
    ));

  it('follows the Place its Props name, and says nothing', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start({ project: 'm' }, asked);
        yield* settle;
        const first = find(app, 'Project')!.path;
        app.root.send({ _tag: 'Go', place: place({ project: 's' }) });
        yield* settle;
        expect(find(app, 'Project')!.path).not.toBe(first);
        expect(find(app, 'Project')!.props).toMatchObject({ name: 'solo' });
        app.root.send({ _tag: 'Go', place: place() });
        yield* settle;
        expect(find(app, 'Project')).toBeUndefined();
        expect(named(asked, 'projects')).toHaveLength(1);
        expect(host(app).moved).toEqual([]);
      }),
    ));

  it('changes nothing when its own move comes back as Props', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start({ project: 'm' });
        yield* settle;
        send(app, 'Project', { _tag: 'BranchChosen', branch: 'next' });
        send(app, 'Project', { _tag: 'ModeChosen', mode: 'changes' });
        yield* settle;
        expect(find(app, 'Monoverse')!.props).toEqual(
          place({ project: 'm', branch: 'next', mode: 'changes' }),
        );
        expect(host(app).moved).toHaveLength(2);
      }),
    ));

  it('stands on its own as the root, with no Props', () =>
    run(
      Effect.gen(function* () {
        const app = yield* Runtime.scoped(Monoverse, {
          input: place({ project: 'm' }),
          layer: layer([]),
        });
        yield* settle;
        expect(app.snapshot.root.props).toBeUndefined();
        expect((app.snapshot.root.children as any).project).toBeDefined();
      }),
    ));
});
