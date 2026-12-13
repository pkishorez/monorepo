import { ExplainerReplica, Key, pathOf } from './shared/index.ts';
import { Effect, Exit, Redacted, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Plugin, Files } from '@kestack/connect-plugin/ui';
import { editCatalog, queued, patchFor, Request } from '../../../actions.ts';
import { ExplainerPlugin } from '../../../plugin.ts';
const client = Plugin.client(ExplainerPlugin);
const takeKey = (key: typeof Key.Type) => {
  const value = Redacted.value(key);
  Redacted.wipeUnsafe(key);
  return value;
};
export const save = Plugin.mutation(ExplainerReplica, editCatalog, {
  into: 'catalog',
  optimistic: ({ computer, input: { edit } }) => {
    const rows = ExplainerReplica.at(computer).catalog;
    if (edit._tag === 'Create') {
      if (!rows.has(edit.id)) rows.insert(queued(edit.id, edit.request));
    } else if (rows.has(edit.id))
      rows.update(edit.id, (row) => {
        const patch = patchFor(row, edit);
        if (patch) Object.assign(row, patch);
      });
  },
});
export const submit = Command.make('submit', {
  args: Schema.Struct({
    computer: Schema.String,
    original: Schema.NullOr(Schema.String),
    request: Schema.Union([Request, Schema.String]),
  }),
  run: ({ computer, request, original }) => {
    const edit =
      typeof request === 'string'
        ? { _tag: 'Retry' as const, id: request }
        : {
            _tag: 'Create' as const,
            id: original ?? crypto.randomUUID(),
            request,
          };
    return Effect.map(
      Effect.exit(save({ computer, input: { edit } })),
      (exit) =>
        Exit.isSuccess(exit)
          ? undefined
          : { _tag: 'Failed' as const, id: edit.id, request, computer },
    );
  },
});

export const link = Command.make('link', {
  args: Schema.Struct({ computer: Schema.String, url: Schema.String }),
  run: ({ computer, url }) =>
    Effect.gen(function* () {
      const files = yield* Files;
      const path = pathOf(url);
      if (path === null) return { _tag: 'Linked' as const, url, src: url };
      const source = files.at(computer);
      const kept = yield* Effect.option(source.get(path));
      if (kept._tag === 'Some')
        return {
          _tag: 'Linked' as const,
          url,
          src: URL.createObjectURL(kept.value),
        };
      return yield* Effect.match(source.link(path), {
        onSuccess: (src) => ({ _tag: 'Linked' as const, url, src }),
        onFailure: () => ({ _tag: 'LinkFailed' as const, url }),
      });
    }),
});

export const configure = Command.make('configure', {
  args: Schema.Struct({
    computer: Schema.String,
    operation: Schema.Literals(['read', 'save', 'remove']),
    token: Schema.NullOr(Key),
  }),
  run: ({ computer, operation, token }) =>
    Effect.gen(function* () {
      const api = client.on(computer);
      const key =
        operation === 'save'
          ? token === null
            ? undefined
            : takeKey(token)
          : null;
      const state =
        key === undefined
          ? ('unavailable' as const)
          : yield* (
              operation === 'read'
                ? api.openrouter_status()
                : api.set_openrouter_key({ key })
            ).pipe(Effect.orElseSucceed(() => 'unavailable' as const));
      return { _tag: 'Configured' as const, state, computer };
    }),
});

export const mark = Command.make('mark', {
  args: Schema.Struct({
    computer: Schema.String,
    id: Schema.String,
    url: Schema.String,
    lesson: Schema.Int,
    done: Schema.Boolean,
  }),
  run: ({ computer, url, id, lesson, done }) =>
    Effect.map(
      Effect.exit(
        save({ computer, input: { edit: { _tag: 'Mark', id, lesson, done } } }),
      ),
      (exit) =>
        Exit.isSuccess(exit)
          ? undefined
          : { _tag: 'WatchFailed' as const, url, done },
    ),
});

export const download = Command.make('download', {
  args: Schema.Struct({
    computer: Schema.String,
    files: Schema.Array(
      Schema.Struct({ url: Schema.String, title: Schema.String }),
    ),
    remove: Schema.Boolean,
  }),
  run: ({ computer, files, remove }) =>
    Effect.gen(function* () {
      const store = (yield* Files).at(computer);
      for (const file of files) {
        const path = pathOf(file.url);
        if (path === null) continue;
        if (remove) yield* store.drop(path);
        else if ((yield* Effect.option(store.get(path)))._tag === 'None') {
          const outcome = yield* Effect.exit(
            store.keep({ key: path, path, title: file.title }),
          );
          if (Exit.isFailure(outcome))
            return {
              _tag: 'Notice' as const,
              text: 'Download couldn’t start. Check device storage.',
            };
        }
      }
      return { _tag: 'Notice' as const, text: '' };
    }),
});
export const review = Command.make('review', {
  args: Schema.Struct({
    computer: Schema.String,
    id: Schema.String,
    lesson: Schema.Int,
    text: Schema.String,
  }),
  run: ({ computer, ...input }) =>
    Effect.match(client.on(computer).lesson_feedback(input), {
      onSuccess: () => ({ _tag: 'Notice' as const, text: 'Feedback saved' }),
      onFailure: () => ({
        _tag: 'Notice' as const,
        text: 'Couldn’t save feedback.',
      }),
    }),
});
