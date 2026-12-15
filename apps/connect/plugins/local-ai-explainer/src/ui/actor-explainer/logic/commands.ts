import { Effect, Exit, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Plugin, Files } from '@kestack/connect-plugin/ui';
import { ExplainerPlugin } from '../../../plugin.ts';
import { EditItem } from '../../replica/index.ts';
import { pathOf } from './shared/index.ts';

const client = Plugin.client(ExplainerPlugin);

export const retry = Command.make('retry', {
  args: Schema.Struct({ computer: Schema.String, id: Schema.String }),
  run: ({ computer, id }) =>
    Effect.map(
      Effect.exit(
        EditItem.effect.run({ computer, edit: { _tag: 'Retry', id } }),
      ),
      (exit) =>
        Exit.isSuccess(exit)
          ? undefined
          : { _tag: 'Failed' as const, id, computer },
    ),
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
        EditItem.effect.run({
          computer,
          edit: { _tag: 'Mark', id, lesson, done },
        }),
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
