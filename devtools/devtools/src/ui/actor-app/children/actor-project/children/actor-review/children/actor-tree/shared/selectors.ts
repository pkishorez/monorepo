import type { InstanceOf } from '@kestack/kabuki/types';
import {
  changesIn,
  marksIn,
  progressIn,
  treeOf,
  valueOf,
} from '../../../shared/index.js';
import type { TreeShape } from '../shape.js';
import { levelStepOf, openOf, rowsOf } from './rows.js';

type Instance = InstanceOf<typeof TreeShape>;

type Seen = {
  readonly data: {
    readonly [K in keyof Instance['data']]: Pick<Instance['data'][K], 'value'>;
  };
  readonly model: Pick<Instance['model'], 'filter'>;
};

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

export const OPTIONS = 'review';

const DEFAULTS = { hideReviewed: false, unchanged: 'dim' } as const;

export const optionsOf = ({ data }: Pick<Seen, 'data'>) => {
  const chosen = valueOf(data.options.value)?.find(({ id }) => id === OPTIONS);
  return {
    hideReviewed: chosen?.hideReviewed ?? DEFAULTS.hideReviewed,
    unchanged: chosen?.unchanged ?? DEFAULTS.unchanged,
  };
};

export const changedOptionsOf = (seen: Pick<Seen, 'data'>) => {
  const options = optionsOf(seen);
  return (
    Number(options.hideReviewed !== DEFAULTS.hideReviewed) +
    Number(options.unchanged !== DEFAULTS.unchanged)
  );
};

export const levelStepIn = (seen: Pick<Seen, 'data'>, path: string) =>
  levelStepOf(
    treeOf(changesIn(seen.data.files.value)),
    openOf(valueOf(seen.data.folders.value) ?? NO_FOLDERS),
    path,
  );

export const rowsIn = (seen: Seen) => {
  const options = optionsOf(seen);
  return rowsOf(
    treeOf(changesIn(seen.data.files.value)),
    openOf(valueOf(seen.data.folders.value) ?? NO_FOLDERS),
    seen.model.filter,
    options.hideReviewed,
    options.unchanged === 'hide',
    progressOfTree(seen).states,
  );
};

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
