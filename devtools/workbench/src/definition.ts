import { Schema } from 'effect';

const Reference = Schema.TaggedStruct('Reference', {
  app: Schema.String,
  of: Schema.Literals(['url', 'port']),
});

const Secret = Schema.TaggedStruct('Secret', { name: Schema.String });

const Command = Schema.TaggedStruct('Command', {
  command: Schema.String,
  serves: Schema.Union([Schema.Boolean, Schema.Literal('web-app')]),
  address: Schema.optionalKey(Schema.String),
});

const StaticSite = Schema.TaggedStruct('StaticSite', {
  files: Schema.String,
  routes: Schema.Record(
    Schema.String,
    Schema.Union([Schema.String, Reference]),
  ),
});

const Data = Schema.Union([
  Schema.TaggedStruct('Folder', { folder: Schema.String }),
  Schema.TaggedStruct('Env', { env: Schema.String }),
]);

const Way = Schema.Struct({
  name: Schema.String,
  folder: Schema.String,
  build: Schema.optionalKey(Schema.String),
  run: Schema.Union([Command, StaticSite]),
  env: Schema.Record(
    Schema.String,
    Schema.Union([Schema.String, Reference, Secret]),
  ),
  data: Schema.optionalKey(Data),
});

const App = Schema.Struct({
  name: Schema.String,
  group: Schema.NullOr(Schema.String),
  ways: Schema.NonEmptyArray(Way),
  instances: Schema.Literals(['one-per-worktree', 'many-per-worktree']),
  about: Schema.optionalKey(Schema.String),
  onlyForTests: Schema.optionalKey(Schema.Boolean),
});

type Apps = Readonly<Record<string, typeof App.Type>>;

const NAME = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;
const ROUTE = /^(\/[\w.-]+)+$/;
const HOST = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/;

const nameProblem = (name: string) =>
  NAME.test(name)
    ? null
    : `"${name}" is not a name: it is part of an address, so write it as "todo-list"`;

const referenceProblem = (
  apps: Apps,
  { app, of }: typeof Reference.Type,
): string | null => {
  const target = apps[app];
  if (target === undefined) return `"${app}" is not an app of this workbench`;
  if (target.instances === 'many-per-worktree')
    return `"${app}" has many instances, so it has no ${of}`;
  const quiet = target.ways.find(
    ({ run }) => run._tag === 'Command' && run.serves === false,
  );
  return quiet === undefined
    ? null
    : `"${app}" serves nothing when run as "${quiet.name}", so it has no ${of}`;
};

const envProblem = (
  apps: Apps,
  { run }: typeof Way.Type,
  given: (typeof Way.Type)['env'][string],
) => {
  if (typeof given === 'string') return null;
  if (given._tag === 'Reference') return referenceProblem(apps, given);
  return run._tag === 'StaticSite'
    ? `the secret "${given.name}" would be written into files anyone can read`
    : null;
};

const routeProblem = (
  apps: Apps,
  path: string,
  target: string | typeof Reference.Type,
) => {
  if (!ROUTE.test(path))
    return `"${path}" is not a route: write it as "/cloud", with no "/" at its end`;
  if (typeof target === 'string')
    return /^https?:\/\//.test(target)
      ? null
      : `"${target}" is not an address: a route goes to a whole URL`;
  if (target.of === 'port') return 'a route goes to a url, not a port';
  return referenceProblem(apps, target);
};

const addressProblem = (
  { instances }: typeof App.Type,
  { address, serves }: typeof Command.Type,
) => {
  if (address === undefined) return null;
  if (!HOST.test(address))
    return `"${address}" is not an address: write it as "auth.example.com"`;
  if (serves === false) return 'an app that serves nothing has no address';
  return instances === 'many-per-worktree'
    ? 'many instances cannot share one address'
    : null;
};

const dataProblem = ({ instances }: typeof App.Type, way: typeof Way.Type) => {
  if (way.data === undefined) return null;
  if (way.data._tag === 'Env')
    return way.data.env in way.env
      ? `"${way.data.env}" is given by env too`
      : null;
  return instances === 'many-per-worktree'
    ? 'many instances cannot share one data folder: give each its own with { env }'
    : null;
};

const problemsInWay = (
  apps: Apps,
  app: typeof App.Type,
  way: typeof Way.Type,
) => [
  { path: ['name'], issue: nameProblem(way.name) },
  { path: ['data'], issue: dataProblem(app, way) },
  ...Object.entries(way.env).map(([key, given]) => ({
    path: ['env', key],
    issue: envProblem(apps, way, given),
  })),
  ...(way.run._tag === 'StaticSite'
    ? Object.entries(way.run.routes).map(([path, target]) => ({
        path: ['run', 'routes', path],
        issue: routeProblem(apps, path, target),
      }))
    : [{ path: ['run', 'address'], issue: addressProblem(app, way.run) }]),
];

const problemsInApp = (apps: Apps, key: string, app: typeof App.Type) =>
  [
    { path: ['name'], issue: nameProblem(app.name) },
    {
      path: ['group'],
      issue: app.group === null ? null : nameProblem(app.group),
    },
    {
      path: ['onlyForTests'],
      issue:
        app.onlyForTests && app.group === null
          ? 'an app only for tests is in a group: it shows with the tests of that group'
          : null,
    },
    ...app.ways.flatMap((way, at) =>
      problemsInWay(apps, app, way).map(({ path, issue }) => ({
        path: ['ways', at, ...path],
        issue,
      })),
    ),
  ].flatMap(({ path, issue }) =>
    issue === null ? [] : [{ path: ['apps', key, ...path], issue }],
  );

const Scenarios = Schema.Record(Schema.String, Schema.String);

export const Definition = Schema.Struct({
  apps: Schema.Record(Schema.String, App),
  scenarios: Schema.optionalKey(Scenarios),
}).check(
  Schema.makeFilter(({ apps, scenarios }) => [
    ...Object.entries(apps).flatMap(([key, app]) =>
      problemsInApp(apps, key, app),
    ),
    ...Object.keys(scenarios ?? {})
      .filter(
        (name) => !Object.values(apps).some(({ group }) => group === name),
      )
      .map((name) => ({
        path: ['scenarios', name],
        issue: `"${name}" is not a group of this workbench: its Scenarios show beside its apps`,
      })),
  ]),
);

export type Definition = typeof Definition.Type;
