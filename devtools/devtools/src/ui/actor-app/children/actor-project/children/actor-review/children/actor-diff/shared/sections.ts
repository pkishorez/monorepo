import type { InstanceOf } from '@kestack/kabuki/types';
import {
  changesIn,
  folderAtPath,
  marksIn,
  nextFileOf,
  nextFolderOf,
  previousFileOf,
  progressIn,
  treeOf,
  valueOf,
} from '../../../shared/index.js';
import type { DiffShape } from '../shape.js';

type Seen = Pick<InstanceOf<typeof DiffShape>, 'data' | 'model' | 'props'>;

const NONE: ReadonlyArray<string> = [];

export const filesIn = ({ data }: Pick<Seen, 'data'>) =>
  changesIn(data.files.value).files;

export const marksOf = ({ data }: Pick<Seen, 'data'>) =>
  marksIn(data.marks.value);

export const statesIn = (seen: Pick<Seen, 'data'>) =>
  progressIn(filesIn(seen), marksOf(seen)).states;

const rootIn = ({ data }: Pick<Seen, 'data'>) =>
  treeOf(changesIn(data.files.value));

export const pathsIn = (seen: Pick<Seen, 'data' | 'props'>) =>
  seen.props.kind === 'file'
    ? [seen.props.path]
    : (folderAtPath(rootIn(seen), seen.props.path)?.changed ?? NONE);

export const openIn = (seen: Seen) => {
  if (seen.props.kind === 'file') return seen.props.path;
  if (seen.model.picked) return seen.model.open;
  const states = statesIn(seen);
  const paths = pathsIn(seen);
  return (
    paths.find((path) => states.get(path) !== 'reviewed') ?? paths[0] ?? null
  );
};

export const sectionAfter = (seen: Seen, step: 1 | -1) => {
  const paths = pathsIn(seen);
  const at = paths.indexOf(openIn(seen) ?? '');
  return paths[at + step] ?? null;
};

export const unreviewedAfter = (seen: Seen) => {
  const paths = pathsIn(seen);
  const states = statesIn(seen);
  const at = paths.indexOf(openIn(seen) ?? '');
  return (
    paths.slice(at + 1).find((path) => states.get(path) !== 'reviewed') ?? null
  );
};

export const hasNextIn = (seen: Seen) =>
  seen.props.kind === 'file'
    ? nextFileOf(rootIn(seen).changed, seen.props.path) !== null
    : unreviewedAfter(seen) !== null ||
      nextFolderOf(rootIn(seen), seen.props.path) !== null;

export const languageOf = (path: string) => path.split('.').at(-1);

export const splitOf = (path: string) => {
  const at = path.lastIndexOf('/');
  return { folder: path.slice(0, at + 1), name: path.slice(at + 1) };
};

export const relativeOf = (seen: Pick<Seen, 'props'>, path: string) =>
  seen.props.kind === 'folder' ? path.slice(seen.props.path.length + 1) : path;

export const loadingOf = ({ data }: Pick<Seen, 'data'>) =>
  data.patch.value._tag === 'Pending';

export const failureOf = ({ data }: Pick<Seen, 'data'>) => {
  const read = data.patch.value;
  return read._tag === 'Failure' && read.value === null
    ? read.error.message
    : null;
};

export const hasPreviousIn = (seen: Seen) =>
  seen.props.kind === 'file'
    ? previousFileOf(rootIn(seen).changed, seen.props.path) !== null
    : sectionAfter(seen, -1) !== null;

export const fileIn = (seen: Pick<Seen, 'data'>, path: string) =>
  filesIn(seen).find((file) => file.path === path);

export const patchesIn = ({ data }: Pick<Seen, 'data'>) =>
  new Map(
    (valueOf(data.patch.value)?.patches ?? []).map(({ path, patch }) => [
      path,
      patch,
    ]),
  );

export const folderIn = (seen: Pick<Seen, 'data' | 'props'>) =>
  folderAtPath(rootIn(seen), seen.props.path);
