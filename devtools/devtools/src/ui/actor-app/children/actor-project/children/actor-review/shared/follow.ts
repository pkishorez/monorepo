import type {
  ChangedFiles,
  FileReview,
  Source,
} from '../../../../../../../server/rpc/contract/index.js';
import { sourceKeyOf } from '../../../../../../../server/rpc/contract/index.js';
import { ReviewFolders } from '../../../../../../replica/index.js';
import { foldersOf, folderAtPath, type Folder } from './tree.js';

export const pinnedOf = (
  source: Source | null,
  changes: ChangedFiles | undefined,
): Source | null => {
  if (source === null || changes === undefined) return null;
  return changes.commits === null
    ? source
    : { _tag: 'Compare', ...changes.commits };
};

export const firstSectionOf = (
  root: Folder,
  folder: string,
  states: ReadonlyMap<string, FileReview>,
) => {
  const paths = folderAtPath(root, folder)?.changed ?? [];
  return (
    paths.find((path) => states.get(path) !== 'reviewed') ?? paths[0] ?? null
  );
};

export const unreviewedAfterOf = (
  paths: ReadonlyArray<string>,
  states: ReadonlyMap<string, FileReview>,
  path: string | null,
) =>
  paths
    .slice(paths.indexOf(path ?? '') + 1)
    .find((one) => states.get(one) !== 'reviewed') ?? null;

export const ancestorsIn = (root: Folder, path: string) =>
  foldersOf(root)
    .filter((one) => path.startsWith(`${one.path}/`))
    .map((one) => one.path);

export const revealed = (
  project: string,
  source: Source | null,
  root: Folder,
  path: string | null,
) => {
  if (source === null || path === null) return [];
  const folders = ancestorsIn(root, path);
  return folders.length === 0
    ? []
    : [
        ReviewFolders.upsert(
          { project, source: sourceKeyOf(source) },
          folders.map((folder) => ({ path: folder, open: true })),
        ),
      ];
};
