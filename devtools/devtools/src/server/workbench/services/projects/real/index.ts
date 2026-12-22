import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { Effect, Layer, Schema } from 'effect';
import { NotAProject } from '../../../rpc/workbench/contract/index.js';
import { Worktrees } from '../../worktrees/contract/index.js';
import { Projects } from '../contract/index.js';

const Stored = Schema.fromJsonString(
  Schema.Struct({ projects: Schema.Array(Schema.String) }),
);

export const projectsLayer = ({
  dataFolder,
}: {
  readonly dataFolder: string;
}) => {
  const file = join(dataFolder, 'projects.json');
  const stored = (): ReadonlyArray<string> => {
    try {
      return Schema.decodeUnknownSync(Stored)(readFileSync(file, 'utf8'))
        .projects;
    } catch (cause) {
      if (cause instanceof Error && 'code' in cause && cause.code === 'ENOENT')
        return [];
      throw cause;
    }
  };
  const store = (projects: ReadonlyArray<string>) => {
    mkdirSync(dataFolder, { recursive: true });
    writeFileSync(`${file}.next`, JSON.stringify({ projects }, null, 2));
    renameSync(`${file}.next`, file);
  };

  return Layer.effect(Projects)(
    Effect.map(Worktrees, (git) => ({
      list: Effect.flatMap(Effect.sync(stored), (paths) =>
        Effect.forEach(
          paths,
          (path) =>
            git.list(path).pipe(
              Effect.map(({ worktrees }) => ({ worktrees, problem: null })),
              Effect.catch(({ message }) =>
                Effect.succeed({ worktrees: [], problem: message }),
              ),
              Effect.map((read) => ({ id: basename(path), path, ...read })),
            ),
          { concurrency: 8 },
        ),
      ),
      add: (folder) =>
        Effect.gen(function* () {
          const { path, worktrees } = yield* git.list(folder);
          const id = basename(path);
          const now = stored();
          const sameName = now.find(
            (other) => other !== path && basename(other) === id,
          );
          if (sameName !== undefined)
            return yield* new NotAProject({
              path,
              message: `A project named ${id} is already here, from ${sameName}. Remove it first, or rename this folder.`,
            });
          if (!now.includes(path)) store([...now, path]);
          return { id, path, worktrees, problem: null };
        }),
      remove: (id) =>
        Effect.sync(() =>
          store(stored().filter((path) => basename(path) !== id)),
        ),
    })),
  );
};
