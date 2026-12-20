import type { InstanceOf } from '@kestack/kabuki/types';
import {
  changesIn,
  marksIn,
  progressIn,
  treeOf,
  valueOf,
} from '../../../shared/index.js';
import type { TreeShape } from '../shape.js';
import { openOf, rowsOf } from './rows.js';

type Seen = Pick<InstanceOf<typeof TreeShape>, 'data' | 'model'>;

const NO_FOLDERS: ReadonlyArray<{
  readonly path: string;
  readonly open: boolean;
}> = [];

export const filesIn = ({ data }: Pick<Seen, 'data'>) =>
  changesIn(data.files.value).files;

export const marksOf = ({ data }: Pick<Seen, 'data'>) =>
  marksIn(data.marks.value);

export const progressOfTree = (seen: Pick<Seen, 'data'>) =>
  progressIn(filesIn(seen), marksOf(seen));

export const rowsIn = (seen: Seen) =>
  rowsOf(
    treeOf(changesIn(seen.data.files.value)),
    openOf(valueOf(seen.data.folders.value) ?? NO_FOLDERS),
    seen.model.filter,
    seen.model.hideReviewed,
    progressOfTree(seen).states,
  );

export const loadingOf = ({ data }: Pick<Seen, 'data'>) =>
  data.files.value._tag === 'Pending';

export const failureOf = ({ data }: Pick<Seen, 'data'>) => {
  const read = data.files.value;
  return read._tag === 'Failure'
    ? { message: read.error.message, kept: read.value !== null }
    : null;
};

export const emptyOf = ({ data }: Pick<Seen, 'data'>) =>
  data.files.value._tag === 'Success' &&
  data.files.value.value.files.length === 0;

export const refreshingOf = ({ data }: Pick<Seen, 'data'>) =>
  data.files.value._tag !== 'Pending' && data.files.value.fetching;
