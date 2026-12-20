import type {
  ChangedFile,
  ChangedFiles,
} from '../../../../../../../server/rpc/contract/index.js';
import { lastOf } from './last.js';

export type Colour = 'added' | 'modified' | 'deleted' | 'unchanged';

export interface Leaf {
  readonly name: string;
  readonly path: string;
  readonly file: ChangedFile | null;
  readonly colour: Colour;
}

export interface Folder {
  readonly name: string;
  readonly path: string;
  readonly folders: ReadonlyArray<Folder>;
  readonly files: ReadonlyArray<Leaf>;
  readonly colour: Colour;
  readonly changed: ReadonlyArray<string>;
  readonly added: number;
  readonly removed: number;
  readonly opens: boolean;
}

interface Counts {
  readonly added: number;
  readonly deleted: number;
  readonly all: number;
}

interface Built {
  readonly folder: Folder;
  readonly counts: Counts;
}

interface Growing {
  readonly folders: Map<string, Growing>;
  readonly files: Array<Leaf>;
}

const grown = (): Growing => ({ folders: new Map(), files: [] });

const folderAt = (root: Growing, parts: ReadonlyArray<string>) =>
  parts.reduce((at, part) => {
    const found = at.folders.get(part);
    if (found !== undefined) return found;
    const made = grown();
    at.folders.set(part, made);
    return made;
  }, root);

const colourOfFile = (file: ChangedFile | null): Colour =>
  file === null ? 'unchanged' : file.status;

export const colourOf = ({ added, deleted, all }: Counts, changed: number) =>
  changed === 0
    ? 'unchanged'
    : added === all
      ? 'added'
      : deleted === all
        ? 'deleted'
        : 'modified';

const withOpens = (folders: ReadonlyArray<Folder>) => {
  const alone =
    folders.filter(({ changed }) => changed.length > 0).length === 1;
  return folders.map((one) => ({
    ...one,
    opens: alone && one.changed.length > 0,
  }));
};

const built = (name: string, path: string, at: Growing): Built => {
  const under = [...at.folders.entries()]
    .sort(([one], [other]) => one.localeCompare(other))
    .map(([child, below]) =>
      built(child, path === '' ? child : `${path}/${child}`, below),
    );
  const files = [...at.files].sort((one, other) =>
    one.name.localeCompare(other.name),
  );
  const only = under[0];
  if (name !== '' && files.length === 0 && under.length === 1 && only)
    return {
      ...only,
      folder: { ...only.folder, name: `${name}/${only.folder.name}` },
    };
  const counts = [
    ...under.map(({ counts }) => counts),
    ...files.map(({ colour }) => ({
      added: colour === 'added' ? 1 : 0,
      deleted: colour === 'deleted' ? 1 : 0,
      all: 1,
    })),
  ].reduce(
    (sum, one) => ({
      added: sum.added + one.added,
      deleted: sum.deleted + one.deleted,
      all: sum.all + one.all,
    }),
    { added: 0, deleted: 0, all: 0 },
  );
  const folders = withOpens(under.map(({ folder }) => folder));
  const here = files.flatMap(({ file }) => (file === null ? [] : [file]));
  const changed = [
    ...folders.flatMap((one) => one.changed),
    ...here.map((file) => file.path),
  ];
  return {
    counts,
    folder: {
      name,
      path,
      folders,
      files,
      colour: colourOf(counts, changed.length),
      changed,
      added:
        folders.reduce((sum, one) => sum + one.added, 0) +
        here.reduce((sum, one) => sum + one.added, 0),
      removed:
        folders.reduce((sum, one) => sum + one.removed, 0) +
        here.reduce((sum, one) => sum + one.removed, 0),
      opens: false,
    },
  };
};

const trees = new WeakMap<ChangedFiles, Folder>();

export const treeOf = (changes: ChangedFiles): Folder => {
  const kept = trees.get(changes);
  if (kept !== undefined) return kept;
  const root = grown();
  const place = (path: string, file: ChangedFile | null) => {
    const parts = path.split('/');
    const name = parts.pop() ?? path;
    folderAt(root, parts).files.push({
      name,
      path,
      file,
      colour: colourOfFile(file),
    });
  };
  for (const file of changes.files) place(file.path, file);
  for (const path of changes.context) place(path, null);
  const made = built('', '', root).folder;
  const tree = { ...made, folders: withOpens(made.folders) };
  trees.set(changes, tree);
  return tree;
};

export const foldersOf = lastOf((root: Folder): ReadonlyArray<Folder> => {
  const all: Array<Folder> = [];
  const walk = (folder: Folder) => {
    for (const one of folder.folders) {
      if (one.changed.length > 0) all.push(one);
      walk(one);
    }
  };
  walk(root);
  return all;
});

export const foldersInside = (root: Folder, path: string) => {
  const inside: Array<Folder> = [];
  let found: Folder | undefined;
  const walk = (folder: Folder, under: boolean) => {
    for (const one of folder.folders) {
      if (under) inside.push(one);
      if (one.path === path) found = one;
      walk(one, under || one.path === path);
    }
  };
  walk(root, path === '');
  return { folder: found, inside };
};

export const folderAtPath = (root: Folder, path: string) =>
  foldersOf(root).find((one) => one.path === path);

export const nextFileOf = (
  order: ReadonlyArray<string>,
  path: string | null,
) => {
  if (path === null) return order[0] ?? null;
  const at = order.indexOf(path);
  return at === -1 ? (order[0] ?? null) : (order[at + 1] ?? null);
};

export const previousFileOf = (
  order: ReadonlyArray<string>,
  path: string | null,
) => {
  const at = path === null ? -1 : order.indexOf(path);
  return at > 0 ? (order[at - 1] ?? null) : null;
};

export const nextFolderOf = (root: Folder, path: string) => {
  const folders = foldersOf(root);
  const at = folders.findIndex((one) => one.path === path);
  return (
    folders.slice(at + 1).find((one) => !one.path.startsWith(`${path}/`))
      ?.path ?? null
  );
};

export const previousFolderOf = (root: Folder, path: string) => {
  const folders = foldersOf(root);
  const at = folders.findIndex((one) => one.path === path);
  return (
    folders
      .slice(0, Math.max(at, 0))
      .findLast((one) => !path.startsWith(`${one.path}/`))?.path ?? null
  );
};
