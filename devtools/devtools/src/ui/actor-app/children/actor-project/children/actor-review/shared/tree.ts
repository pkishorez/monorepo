import type {
  ChangedFile,
  ContextEntry,
  FileReview,
} from '../../../../../../../server/rpc/contract/index.js';

export type Badge = 'new' | 'removed' | 'door' | 'rules';

export interface Folder {
  readonly name: string;
  readonly path: string;
  readonly folders: ReadonlyArray<Folder>;
  readonly files: ReadonlyArray<Leaf>;
}

export interface Leaf {
  readonly name: string;
  readonly path: string;
  readonly file: ChangedFile | null;
}

export interface FolderRow {
  readonly kind: 'folder';
  readonly folder: Folder;
  readonly depth: number;
  readonly open: boolean;
  readonly paths: ReadonlyArray<string>;
  readonly reviewed: number;
  readonly added: number;
  readonly removed: number;
  readonly badge: Badge | null;
}

export interface FileRow {
  readonly kind: 'file';
  readonly leaf: Leaf;
  readonly depth: number;
  readonly state: FileReview | null;
}

export type Row = FolderRow | FileRow;

const DOORS = new Set(['index.ts', 'index.tsx', 'index.js']);
const RULES = 'monoverse.json';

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

const finished = (name: string, path: string, at: Growing): Folder => {
  const folders = [...at.folders.entries()]
    .sort(([one], [other]) => one.localeCompare(other))
    .map(([child, under]) =>
      finished(child, path === '' ? child : `${path}/${child}`, under),
    );
  const files = [...at.files].sort((one, other) =>
    one.name.localeCompare(other.name),
  );
  const only = folders[0];
  return name !== '' && files.length === 0 && folders.length === 1 && only
    ? { ...only, name: `${name}/${only.name}` }
    : { name, path, folders, files };
};

export const treeOf = (
  files: ReadonlyArray<ChangedFile>,
  context: ReadonlyArray<ContextEntry>,
  changesOnly: boolean,
): Folder => {
  const root = grown();
  const place = (path: string, file: ChangedFile | null) => {
    const parts = path.split('/');
    const name = parts.pop() ?? path;
    folderAt(root, parts).files.push({ name, path, file });
  };
  for (const file of files) place(file.path, file);
  if (!changesOnly)
    for (const entry of context)
      if (entry.folder) folderAt(root, entry.path.split('/'));
      else place(entry.path, null);
  return finished('', '', root);
};

const changedIn = (folder: Folder): ReadonlyArray<ChangedFile> => [
  ...folder.folders.flatMap(changedIn),
  ...folder.files.flatMap(({ file }) => (file === null ? [] : [file])),
];

const untouchedIn = (folder: Folder): boolean =>
  folder.files.some(({ file }) => file === null) ||
  folder.folders.some((one) => changedIn(one).length === 0 || untouchedIn(one));

const badgeOf = (
  folder: Folder,
  changed: ReadonlyArray<ChangedFile>,
): Badge | null => {
  if (changed.length === 0) return null;
  const whole = !untouchedIn(folder);
  if (whole && changed.every(({ status }) => status === 'added')) return 'new';
  if (whole && changed.every(({ status }) => status === 'deleted'))
    return 'removed';
  const here = folder.files.filter(({ file }) => file !== null);
  if (here.some(({ name }) => DOORS.has(name))) return 'door';
  if (here.some(({ name }) => name === RULES)) return 'rules';
  return null;
};

export const filesUnder = (folder: Folder) =>
  changedIn(folder).map(({ path }) => path);

export const rowsOf = (
  root: Folder,
  closed: ReadonlySet<string>,
  states: ReadonlyMap<string, FileReview>,
): ReadonlyArray<Row> => {
  const rows: Array<Row> = [];
  const walk = (folder: Folder, depth: number) => {
    for (const one of folder.folders) {
      const changed = changedIn(one);
      const open = changed.length > 0 && !closed.has(one.path);
      rows.push({
        kind: 'folder',
        folder: one,
        depth,
        open,
        paths: changed.map(({ path }) => path),
        reviewed: changed.filter(({ path }) => states.get(path) === 'reviewed')
          .length,
        added: changed.reduce((sum, { added }) => sum + added, 0),
        removed: changed.reduce((sum, { removed }) => sum + removed, 0),
        badge: badgeOf(one, changed),
      });
      if (open) walk(one, depth + 1);
    }
    for (const leaf of folder.files)
      rows.push({
        kind: 'file',
        leaf,
        depth,
        state: leaf.file === null ? null : (states.get(leaf.path) ?? null),
      });
  };
  walk(root, 0);
  return rows;
};

export const orderOf = (root: Folder): ReadonlyArray<string> => [
  ...root.folders.flatMap(orderOf),
  ...root.files.flatMap(({ file, path }) => (file === null ? [] : [path])),
];

export const doneOf = ({ reviewed, paths }: FolderRow) =>
  paths.length === 0
    ? ''
    : reviewed === paths.length
      ? 'done'
      : `${reviewed} of ${paths.length}`;

export const checkOf = ({ reviewed, paths }: FolderRow) =>
  reviewed === 0 ? 'none' : reviewed === paths.length ? 'all' : 'some';
