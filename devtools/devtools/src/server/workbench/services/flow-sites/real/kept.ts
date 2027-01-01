import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Option, Schema } from 'effect';
import { NO_NOTED_FLOWS, NotedFlows } from '@kestack/devtools-kabuki/devtools';
import type { FlowSite } from '../contract/index.js';

const BuiltSite = Schema.Struct({
  app: Schema.String,
  worktree: Schema.String,
  path: Schema.String,
  builtAt: Schema.Number,
});

const root = (worktree: string) => join(worktree, '.workbench', 'flows');

const read = <A>(file: string, schema: Schema.ConstraintDecoder<A, never>) => {
  try {
    return Option.getOrNull(
      Schema.decodeUnknownOption(Schema.fromJsonString(schema))(
        readFileSync(file, 'utf8'),
      ),
    );
  } catch {
    return null;
  }
};

const write = (file: string, value: unknown) => {
  writeFileSync(`${file}.next`, JSON.stringify(value, null, 2));
  renameSync(`${file}.next`, file);
};

const siteIn = (folder: string): FlowSite | null => {
  const files = join(folder, 'site');
  const built = read(join(folder, 'built.json'), BuiltSite);
  return built === null || !existsSync(join(files, 'index.html'))
    ? null
    : { ...built, folder, files };
};

export const sitesIn = (worktree: string): ReadonlyArray<FlowSite> =>
  !existsSync(root(worktree))
    ? []
    : readdirSync(root(worktree)).flatMap(
        (name) => siteIn(join(root(worktree), name)) ?? [],
      );

export const makeFolder = (worktree: string, name: string) => {
  const folder = join(root(worktree), name);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(worktree, '.workbench', '.gitignore'), '*\n');
  return {
    folder,
    next: join(folder, 'next'),
    log: join(folder, 'log'),
    hasSite: (path: string) => siteIn(folder)?.path === path,
  };
};

const notesFile = ({ folder }: Pick<FlowSite, 'folder'>) =>
  join(folder, 'noted.json');

export const notedIn = (site: Pick<FlowSite, 'folder'>) =>
  read(notesFile(site), NotedFlows) ?? NO_NOTED_FLOWS;

export const keepNoted = (
  site: Pick<FlowSite, 'folder'>,
  change: Partial<NotedFlows>,
) => write(notesFile(site), { ...notedIn(site), ...change });

export const putInPlace = (folder: string, built: typeof BuiltSite.Type) => {
  const files = join(folder, 'site');
  rmSync(files, { recursive: true, force: true });
  renameSync(join(folder, 'next'), files);
  write(join(folder, 'built.json'), built);
  keepNoted({ folder }, { tested: {} });
  return { ...built, folder, files };
};
