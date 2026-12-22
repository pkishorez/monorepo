import { Schema } from 'effect';

const Reference = Schema.TaggedStruct('Reference', {
  app: Schema.String,
  of: Schema.Literals(['url', 'port']),
});

const Taken = Schema.Union([Schema.String, Reference]);

const Command = Schema.TaggedStruct('Command', {
  folder: Schema.String,
  build: Schema.optionalKey(Schema.String),
  command: Schema.String,
  serves: Schema.Boolean,
});

const StaticSite = Schema.TaggedStruct('StaticSite', {
  folder: Schema.String,
  build: Schema.String,
  files: Schema.String,
  routes: Schema.Record(Schema.String, Taken),
});

const App = Schema.Struct({
  run: Schema.Union([Command, StaticSite]),
  env: Schema.Record(Schema.String, Taken),
  instances: Schema.Union([
    Schema.TaggedStruct('One', {}),
    Schema.TaggedStruct('Many', { state: Schema.optionalKey(Schema.String) }),
  ]),
});

type Apps = Readonly<Record<string, typeof App.Type>>;

const ROUTE = /^(\/[\w.-]+)+$/;

const takenProblem = (apps: Apps, taken: typeof Taken.Type) => {
  if (typeof taken === 'string') return null;
  const { app, of } = taken;
  const target = apps[app];
  if (target === undefined) return `"${app}" is not an app of this workbench`;
  if (target.instances._tag === 'Many')
    return `"${app}" has many instances, so it has no ${of}`;
  if (target.run._tag === 'Command' && !target.run.serves)
    return `"${app}" serves nothing, so it has no ${of}`;
  return null;
};

const routeProblem = (apps: Apps, path: string, target: typeof Taken.Type) => {
  if (!ROUTE.test(path))
    return `"${path}" is not a route: write it as "/cloud", with no "/" at its end`;
  if (typeof target === 'string')
    return /^https?:\/\//.test(target)
      ? null
      : `"${target}" is not an address: a route goes to a whole URL`;
  if (target.of === 'port') return 'a route goes to a url, not a port';
  return takenProblem(apps, target);
};

const problemsIn = (apps: Apps, name: string, { env, run }: typeof App.Type) =>
  [
    ...Object.entries(env).map(([key, taken]) => ({
      path: ['apps', name, 'env', key],
      issue: takenProblem(apps, taken),
    })),
    ...(run._tag === 'StaticSite'
      ? Object.entries(run.routes).map(([path, target]) => ({
          path: ['apps', name, 'run', 'routes', path],
          issue: routeProblem(apps, path, target),
        }))
      : []),
  ].flatMap(({ path, issue }) => (issue === null ? [] : [{ path, issue }]));

export const Definition = Schema.Struct({
  apps: Schema.Record(Schema.String, App),
}).check(
  Schema.makeFilter(({ apps }) =>
    Object.entries(apps).flatMap(([name, one]) => problemsIn(apps, name, one)),
  ),
);

export type Definition = typeof Definition.Type;
