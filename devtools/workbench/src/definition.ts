import { Schema } from 'effect';

const Reference = Schema.TaggedStruct('Reference', {
  app: Schema.String,
  of: Schema.Literals(['url', 'port']),
});

const App = Schema.Struct({
  run: Schema.Struct({
    folder: Schema.String,
    build: Schema.optionalKey(Schema.String),
    command: Schema.String,
    serves: Schema.Boolean,
  }),
  takes: Schema.Record(Schema.String, Schema.Union([Schema.String, Reference])),
  instances: Schema.Union([
    Schema.TaggedStruct('One', {}),
    Schema.TaggedStruct('Many', { state: Schema.optionalKey(Schema.String) }),
  ]),
});

const referenceProblem = (
  apps: Readonly<Record<string, typeof App.Type>>,
  { app, of }: typeof Reference.Type,
) => {
  const target = apps[app];
  if (target === undefined) return `"${app}" is not an app of this workbench`;
  if (target.instances._tag === 'Many')
    return `"${app}" has many instances, so it has no ${of}`;
  if (!target.run.serves) return `"${app}" serves nothing, so it has no ${of}`;
  return null;
};

export const Definition = Schema.Struct({
  apps: Schema.Record(Schema.String, App),
}).check(
  Schema.makeFilter(({ apps }) =>
    Object.entries(apps).flatMap(([name, { takes }]) =>
      Object.entries(takes).flatMap(([key, taken]) => {
        const problem =
          typeof taken === 'string' ? null : referenceProblem(apps, taken);
        return problem === null
          ? []
          : [{ path: ['apps', name, 'takes', key], issue: problem }];
      }),
    ),
  ),
);

export type Definition = typeof Definition.Type;
