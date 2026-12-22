import type { InstanceOf } from '@kestack/kabuki/types';
import { rowsIn } from '../../../../replica/index.js';
import type { FolderPickerShape } from '../shape.js';

type FolderPicker = InstanceOf<typeof FolderPickerShape>;

type Seen = Pick<FolderPicker, 'data' | 'model'>;

export interface ListedFolder {
  readonly name: string;
  readonly path: string;
  readonly caption: string | null;
  readonly isRepository: boolean;
}

export interface ListedProject {
  readonly name: string;
  readonly path: string;
  readonly caption: string;
  readonly isAdded: boolean;
}

export const foldersRead = ({ data }: Pick<Seen, 'data'>) => data.folders.value;

const listRead = (seen: Pick<Seen, 'data'>) => {
  const read = foldersRead(seen);
  return read._tag === 'Pending' ? null : read.value;
};

export const projectIn = ({ data }: Pick<Seen, 'data'>, folder: string) =>
  rowsIn(data.projects.value).find(({ path }) => path === folder)?.id ?? null;

const listedIn = (worktrees: ReadonlyArray<string>) =>
  worktrees.length > 2
    ? `workbench.ts in ${worktrees.length} worktrees`
    : `workbench.ts in ${worktrees.join(' and ')}`;

const CAPTIONS = {
  Plain: null,
  Repository: 'No workbench.ts',
  WorktreeFolder: 'Worktree',
} as const;

export const listedFolders = (seen: Pick<Seen, 'data'>) => {
  const all = listRead(seen)?.folders ?? [];
  return {
    projects: all.flatMap(({ name, path, kind }): Array<ListedProject> =>
      kind._tag === 'WithWorkbench'
        ? [
            {
              name,
              path,
              caption: listedIn(kind.worktrees),
              isAdded: projectIn(seen, path) !== null,
            },
          ]
        : [],
    ),
    folders: all.flatMap(({ name, path, kind }): Array<ListedFolder> =>
      kind._tag === 'WithWorkbench'
        ? []
        : [
            {
              name,
              path,
              caption: CAPTIONS[kind._tag],
              isRepository: kind._tag !== 'Plain',
            },
          ],
    ),
  };
};

export const crumbs = (seen: Seen) => {
  const list = listRead(seen);
  const path = list?.path ?? seen.model.path;
  if (path === null) return [];
  const home = list?.home ?? null;
  const isInHome =
    home !== null && (path === home || path.startsWith(`${home}/`));
  const top = isInHome ? home : '';
  const names = path
    .slice(top.length)
    .split('/')
    .filter((name) => name !== '');
  return [
    ...(isInHome
      ? [
          { label: 'Computer', path: '/' },
          { label: 'Home', path: home },
        ]
      : [{ label: 'Computer', path: '/' }]),
    ...names.map((label, at) => ({
      label,
      path: `${top}/${names.slice(0, at + 1).join('/')}`,
    })),
  ];
};
