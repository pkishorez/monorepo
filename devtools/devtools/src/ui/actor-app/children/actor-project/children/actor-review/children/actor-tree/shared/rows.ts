import type { FileReview } from '../../../../../../../../../server/rpc/contract/index.js';
import { foldersInside, lastOf } from '../../../shared/index.js';
import type { Colour, Folder } from '../../../shared/index.js';

export interface FolderRow {
  readonly kind: 'folder';
  readonly path: string;
  readonly name: string;
  readonly depth: number;
  readonly colour: Colour;
  readonly open: boolean;
  readonly done: number;
  readonly total: number;
}

export interface FileRow {
  readonly kind: 'file';
  readonly path: string;
  readonly name: string;
  readonly depth: number;
  readonly colour: Colour;
  readonly state: FileReview | null;
}

export type Row = FolderRow | FileRow;

export const openOf = lastOf(
  (folders: ReadonlyArray<{ readonly path: string; readonly open: boolean }>) =>
    new Map(folders.map(({ path, open }) => [path, open])),
);

const holds = (folder: Folder, filter: string): boolean =>
  folder.files.some(({ path }) => path.toLowerCase().includes(filter)) ||
  folder.folders.some((one) => holds(one, filter));

export const rowsOf = lastOf(
  (
    root: Folder,
    opened: ReadonlyMap<string, boolean>,
    filter: string,
    hideReviewed: boolean,
    hideUnchanged: boolean,
    states: ReadonlyMap<string, FileReview>,
  ): ReadonlyArray<Row> => {
    const wanted = filter.trim().toLowerCase();
    const rows: Array<Row> = [];
    const walk = (folder: Folder, depth: number) => {
      for (const one of folder.folders) {
        if (wanted !== '' && !holds(one, wanted)) continue;
        const done = one.changed.filter(
          (path) => states.get(path) === 'reviewed',
        ).length;
        const total = one.changed.length;
        if (hideReviewed && total > 0 && done === total) continue;
        if (hideUnchanged && total === 0) continue;
        const open = wanted !== '' || (opened.get(one.path) ?? one.opens);
        rows.push({
          kind: 'folder',
          path: one.path,
          name: one.name,
          depth,
          colour: one.colour,
          open,
          done,
          total,
        });
        if (open) walk(one, depth + 1);
      }
      for (const leaf of folder.files) {
        if (wanted !== '' && !leaf.path.toLowerCase().includes(wanted))
          continue;
        if (hideUnchanged && leaf.file === null) continue;
        const state =
          leaf.file === null ? null : (states.get(leaf.path) ?? null);
        if (hideReviewed && state === 'reviewed') continue;
        rows.push({
          kind: 'file',
          path: leaf.path,
          name: leaf.name,
          depth,
          colour: leaf.colour,
          state,
        });
      }
    };
    walk(root, 0);
    return rows;
  },
);

export const levelStepOf = (
  root: Folder,
  opened: ReadonlyMap<string, boolean>,
  path: string,
) => {
  const { folder, inside } = foldersInside(root, path);
  const isOpen = (one: Folder) => opened.get(one.path) ?? one.opens;
  const firstLevel =
    folder !== undefined &&
    isOpen(folder) &&
    inside.every((one) => !isOpen(one));
  return [
    { path, open: true },
    ...inside.map((one) => ({ path: one.path, open: firstLevel })),
  ];
};

export const checkOf = ({ done, total }: Pick<FolderRow, 'done' | 'total'>) =>
  done === 0 ? false : done === total ? true : ('indeterminate' as const);
