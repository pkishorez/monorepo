import { Effect, Layer, Schema } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import type { Instance } from '@kestack/kabuki/types';
import {
  Projects,
  ProjectsProblem,
  type ProjectsService,
} from '../../../../../../services/projects/contract/index.js';
import {
  ProjectEntrySchema,
  type Folder,
  type FolderListing,
  type ProjectEntry,
} from '../../../../../../server/rpc/projects/contract/index.js';
import { FolderPicker } from '../index.js';
import { foldersShown, type Model } from '../logic/shared/index.js';

const Host = Actor.define('Host', {
  model: Schema.Struct({
    added: Schema.Array(ProjectEntrySchema),
    dismissed: Schema.Finite,
  }),
  message: {
    Added: { project: ProjectEntrySchema },
    Dismissed: {},
  },
});

const HostLive = Host.build({
  init: () => ({ model: { added: [], dismissed: 0 } }),
  children: {
    picker: Actor.child(FolderPicker, {
      emits: {
        Added: ({ project }) => ({ _tag: 'Added', project }),
        Dismissed: () => ({ _tag: 'Dismissed' }),
      },
    }),
  },
  on: {
    Added: ({ project }, { model }) => ({
      model: { ...model, added: [...model.added, project] },
    }),
    Dismissed: (_, { model }) => ({
      model: { ...model, dismissed: model.dismissed + 1 },
    }),
  },
});

const HOME = '/home/me';

const project = (id: string, path: string): ProjectEntry => ({
  id,
  path,
  name: path.split('/').pop()!,
  addedAt: 1,
});

const folder = (
  parent: string,
  name: string,
  kind: Folder['kind'] = null,
): Folder => ({ name, path: `${parent}/${name}`, link: false, kind });

const disk: Record<string, ReadonlyArray<Folder>> = {
  [HOME]: [
    folder(HOME, 'code'),
    folder(HOME, 'notes'),
    folder(HOME, '.config'),
  ],
  [`${HOME}/code`]: [
    folder(`${HOME}/code`, 'kestack', 'monorepo'),
    folder(`${HOME}/code`, 'foo', 'package'),
    folder(`${HOME}/code`, 'food'),
    folder(`${HOME}/code`, 'bar'),
  ],
  [`${HOME}/code/foo`]: [],
};

type Asked = Array<{ readonly method: string; readonly payload: unknown }>;

const listFolders = ({
  path,
  query,
  hidden,
}: {
  path: string | null;
  query: string;
  hidden: boolean;
}) => {
  const at = path ?? HOME;
  const folders = disk[at];
  if (folders === undefined)
    return Effect.fail(
      new ProjectsProblem({ reason: 'failed', message: 'Not found' }),
    );
  const listing: FolderListing = {
    path: at,
    home: HOME,
    parent: at === HOME ? null : at.slice(0, at.lastIndexOf('/')),
    kind: at === `${HOME}/code/foo` ? 'package' : null,
    folders: folders.filter(
      ({ name }) =>
        (hidden || !name.startsWith('.')) &&
        name.toLowerCase().includes(query.toLowerCase()),
    ),
    truncated: false,
  };
  return Effect.succeed(listing);
};

const server = (asked: Asked) => {
  const answers: Record<
    string,
    (payload: never) => Effect.Effect<unknown, unknown>
  > = {
    addProject: ({ path }: { path: string }) =>
      Effect.succeed(project('new', path)),
    listFolders,
  };
  return Layer.succeed(Projects)(
    new Proxy({} as ProjectsService, {
      get: (_, method: string) => (payload: never) => {
        asked.push({ method, payload });
        return answers[method]?.(payload) ?? Effect.never;
      },
    }),
  );
};

const wait = (ms = 20) =>
  Effect.promise(() => new Promise((done) => setTimeout(done, ms)));
const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const walkTree = (at: Instance): ReadonlyArray<Instance> => [
  at,
  ...Object.values(at.children).flatMap((child) =>
    ((Array.isArray(child) ? child : [child]) as Array<Instance>).flatMap(
      walkTree,
    ),
  ),
];
type App = Runtime<typeof HostLive>;

const picker = (app: App) =>
  walkTree(app.snapshot.root).find(
    (each) => each.actor === 'FolderPicker',
  ) as Instance & { model: Model };
const send = (
  app: App,
  message: { readonly _tag: string; readonly [field: string]: unknown },
) => app.at(picker(app).path)!.send(message as any);
const names = (app: App) =>
  foldersShown(picker(app).model).map(({ name }) => name);
const host = (app: App) => app.snapshot.root.model;

const start = (asked: Asked = []) =>
  Runtime.scoped(HostLive, { input: undefined, layer: server(asked) });

describe('FolderPicker', () => {
  it('walks folders from home and back, never above it', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start(asked);
        yield* wait();
        expect(names(app)).toEqual(['code', 'notes']);
        send(app, { _tag: 'Entered', name: 'code' });
        yield* wait();
        expect(names(app)).toEqual(['foo', 'kestack', 'bar', 'food']);
        expect(asked).toContainEqual({
          method: 'listFolders',
          payload: { path: `${HOME}/code`, query: '', hidden: false },
        });
        send(app, { _tag: 'WentUp' });
        send(app, { _tag: 'WentUp' });
        yield* wait();
        expect(picker(app).model.segments).toEqual([]);
        expect(names(app)).toEqual(['code', 'notes']);
      }),
    ));

  it('goes to a typed path, searching what follows the last /', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        yield* wait();
        send(app, { _tag: 'Typed', query: '~/code/fo' });
        yield* wait(250);
        expect(picker(app).model).toMatchObject({
          segments: ['code'],
          query: 'fo',
        });
        expect(names(app)).toEqual(['foo', 'food']);
        send(app, { _tag: 'Typed', query: '../no' });
        yield* wait(250);
        expect(picker(app).model.segments).toEqual([]);
        expect(names(app)).toEqual(['notes']);
      }),
    ));

  it('lists hidden folders for a search starting with .', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        yield* wait();
        send(app, { _tag: 'Typed', query: '.co' });
        yield* wait(250);
        expect(names(app)).toEqual(['.config']);
      }),
    ));

  it('adds the folder shown as a project, once, then Emits it', () =>
    run(
      Effect.gen(function* () {
        const asked: Asked = [];
        const app = yield* start(asked);
        yield* wait();
        send(app, { _tag: 'Typed', query: '~/code/foo/' });
        yield* wait();
        send(app, { _tag: 'Chose' });
        send(app, { _tag: 'Chose' });
        yield* wait();
        expect(asked.filter(({ method }) => method === 'addProject')).toEqual([
          { method: 'addProject', payload: { path: `${HOME}/code/foo` } },
        ]);
        expect(host(app).added).toMatchObject([
          { id: 'new', path: `${HOME}/code/foo` },
        ]);
      }),
    ));

  it('says why a folder cannot be read', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        yield* wait();
        send(app, { _tag: 'Typed', query: '~/gone/' });
        yield* wait();
        expect(picker(app).model.listing?.problem).toBe('Not found');
      }),
    ));

  it('Emits Dismissed when closed', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start();
        send(app, { _tag: 'Dismissed' });
        expect(host(app).dismissed).toBe(1);
      }),
    ));
});
