import { Effect, Layer, Schema } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Folders, FolderUnreadable } from '../contract/index.ts';
import type { FolderList } from '../contract/index.ts';

const HOME = '/Users/ada';

const HABITS = {
  id: 'habits',
  name: 'Habits',
  icon: 'sprout',
  description: 'What you keep doing, day by day',
  buildsWith: 'pnpm run build',
  output: 'dist',
};

const PLAIN = { _tag: 'Plain' } as const;

const FOLDERS: Record<string, Record<string, FolderKind>> = {
  [HOME]: {
    '.claude': PLAIN,
    '.claude-work': PLAIN,
    '.codex': PLAIN,
    '.config': PLAIN,
    Documents: PLAIN,
    'local-apps': PLAIN,
    Music: PLAIN,
  },
  [`${HOME}/Documents`]: {},
  [`${HOME}/Music`]: {},
  [`${HOME}/local-apps`]: {
    drafts: PLAIN,
    habits: { _tag: 'App', app: HABITS },
    recipes: { _tag: 'Unready', missing: 'Run pnpm install in it first' },
  },
  [`${HOME}/local-apps/drafts`]: {},
};

export const folders = Fake.make({
  name: 'folders',
  state: Schema.Struct({}),
  initial: {},
  controls: {},
  layer: () =>
    Layer.succeed(Folders)({
      list: (asked, { hidden }) => {
        const path = asked ?? HOME;
        const found = FOLDERS[path];
        return found === undefined
          ? Effect.fail(
              new FolderUnreadable({
                message: `${path} is not there any more.`,
              }),
            )
          : Effect.succeed({
              path,
              home: HOME,
              folders: Object.entries(found)
                .filter(([name]) => hidden || !name.startsWith('.'))
                .map(([name, kind]) => ({
                  name,
                  path: `${path}/${name}`,
                  kind,
                })),
            });
      },
    }),
});

type FolderKind = FolderList['folders'][number]['kind'];
