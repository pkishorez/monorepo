import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { messageOf } from '../../../shared/index.ts';
import { Folder, FolderFailed } from '../contract/index.ts';
import { changeJson, readJson, within } from '../shared/index.ts';

const ROOT = '/fake';

const State = Schema.Struct({
  files: Schema.Record(Schema.String, Schema.String),
});

const at = (name: string) => {
  const path = within(ROOT, name);
  return path === null
    ? Effect.fail(
        new FolderFailed({
          path: name,
          message: `"${name}" is outside the app's own folder`,
        }),
      )
    : Effect.succeed(path);
};

export const folder = Fake.make({
  name: 'folder',
  state: State,
  initial: { files: {} },
  controls: {
    DamageFile: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }).annotate({
        description: 'Leaves a JSON file unreadable, by its name there.',
      }),
      ({ name }, state) =>
        SubscriptionRef.updateEffect(state, ({ files }) =>
          Object.hasOwn(files, name)
            ? Effect.succeed({ files: { ...files, [name]: '{' } })
            : Effect.fail(`There is no file named ${name}`),
        ),
    ),
    DeleteFile: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }).annotate({
        description: 'Deletes a JSON file, by its name there.',
      }),
      ({ name }, state) =>
        SubscriptionRef.updateEffect(state, ({ files }) =>
          Object.hasOwn(files, name)
            ? Effect.succeed({
                files: Object.fromEntries(
                  Object.entries(files).filter(([each]) => each !== name),
                ),
              })
            : Effect.fail(`There is no file named ${name}`),
        ),
    ),
  },
  layer: (state) =>
    Layer.succeed(Folder)({
      path: at,
      json: (name, options) => ({
        get: Effect.flatMap(at(name), () =>
          Effect.map(
            SubscriptionRef.get(state),
            ({ files }) => readJson(options, files[name] ?? null).value,
          ),
        ),
        set: (change) =>
          Effect.flatMap(at(name), (path) =>
            SubscriptionRef.modifyEffect(state, ({ files }) =>
              Effect.try({
                try: () => {
                  const before = readJson(options, files[name] ?? null);
                  const after = changeJson(options, before, change);
                  const next = { files: { ...files, [name]: after.text } };
                  return [after.value, next] as const;
                },
                catch: (cause) =>
                  new FolderFailed({ path, message: messageOf(cause) }),
              }),
            ),
          ),
      }),
    }),
});
