import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { messageOf } from '../../../shared/index.ts';
import { Folder, FolderFailed } from '../contract/index.ts';
import { changeJson, readJson, within } from '../shared/index.ts';

const ROOT = '/fake';

const State = Schema.Struct({
  files: Schema.Record(Schema.String, Schema.String),
  folders: Schema.Array(Schema.String),
});

type State = typeof State.Type;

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

const isIn = (path: string, folder: string) =>
  path === folder || path.startsWith(`${folder}/`);

const everyPath = ({ files, folders }: State) => [
  ...folders,
  ...Object.keys(files).flatMap((name) => within(ROOT, name) ?? []),
];

const namesIn = (state: State, folder: string) => [
  ...new Set(
    everyPath(state)
      .filter((path) => path.startsWith(`${folder}/`))
      .map((path) => path.slice(folder.length + 1).split('/')[0]!),
  ),
];

const without = (state: State, gone: string): State => ({
  files: Object.fromEntries(
    Object.entries(state.files).filter(
      ([name]) => !isIn(within(ROOT, name) ?? '', gone),
    ),
  ),
  folders: state.folders.filter((path) => !isIn(path, gone)),
});

export const folder = Fake.make({
  name: 'folder',
  state: State,
  initial: { files: {}, folders: [] },
  controls: {
    DamageFile: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }).annotate({
        description: 'Leaves a JSON file unreadable, by its name there.',
      }),
      ({ name }, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          Object.hasOwn(now.files, name)
            ? Effect.succeed({ ...now, files: { ...now.files, [name]: '{' } })
            : Effect.fail(`There is no file named ${name}`),
        ),
    ),
    DeleteFile: Fake.control(
      State,
      Schema.Struct({ name: Schema.String }).annotate({
        description: 'Deletes a JSON file, by its name there.',
      }),
      ({ name }, state) =>
        SubscriptionRef.updateEffect(state, (now) =>
          Object.hasOwn(now.files, name)
            ? Effect.succeed({
                ...now,
                files: Object.fromEntries(
                  Object.entries(now.files).filter(([each]) => each !== name),
                ),
              })
            : Effect.fail(`There is no file named ${name}`),
        ),
    ),
  },
  layer: (state) =>
    Layer.succeed(Folder)({
      path: at,
      directory: (name) =>
        Effect.tap(at(name), (path) =>
          SubscriptionRef.update(state, (now) =>
            now.folders.includes(path)
              ? now
              : { ...now, folders: [...now.folders, path] },
          ),
        ),
      list: (name) =>
        Effect.flatMap(at(name), (path) =>
          Effect.map(SubscriptionRef.get(state), (now) => namesIn(now, path)),
        ),
      remove: (name) =>
        Effect.flatMap(at(name), (path) =>
          path === ROOT
            ? Effect.fail(
                new FolderFailed({
                  path,
                  message: "The app's own folder cannot be removed",
                }),
              )
            : SubscriptionRef.update(state, (now) => without(now, path)),
        ),
      json: (name, options) => ({
        get: Effect.flatMap(at(name), () =>
          Effect.map(
            SubscriptionRef.get(state),
            ({ files }) => readJson(options, files[name] ?? null).value,
          ),
        ),
        set: (change) =>
          Effect.flatMap(at(name), (path) =>
            SubscriptionRef.modifyEffect(state, (now) =>
              Effect.try({
                try: () => {
                  const before = readJson(options, now.files[name] ?? null);
                  const after = changeJson(options, before, change);
                  const next = {
                    ...now,
                    files: { ...now.files, [name]: after.text },
                  };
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
