import type {
  ChangedFile,
  ChangedFiles,
  Mark,
} from '../../../../../../../server/rpc/contract/index.js';
import { progressOf } from '../../../../../../../server/rpc/contract/index.js';
import { lastOf } from './last.js';

type Read<A> =
  | { readonly _tag: 'Pending' }
  | { readonly _tag: 'Success'; readonly value: A }
  | { readonly _tag: 'Failure'; readonly value: A | null };

export const valueOf = <A>(read: Read<A>): A | undefined =>
  read._tag === 'Pending' ? undefined : (read.value ?? undefined);

export const NO_CHANGES: ChangedFiles = {
  title: '',
  range: '',
  summary: '',
  url: null,
  files: [],
  context: [],
  commits: null,
  reviewer: null,
};

export const NO_MARKS: ReadonlyArray<Mark> = [];

export const changesIn = (read: Read<ChangedFiles>) =>
  valueOf(read) ?? NO_CHANGES;

export const marksIn = (read: Read<ReadonlyArray<Mark>>) =>
  valueOf(read) ?? NO_MARKS;

export const progressIn = lastOf(
  (files: ReadonlyArray<ChangedFile>, marks: ReadonlyArray<Mark>) =>
    progressOf(files, marks),
);

export const readyIn = (changes: ChangedFiles, marks: ReadonlyArray<Mark>) => {
  const { total, reviewed } = progressIn(changes.files, marks);
  return (
    changes.reviewer !== null &&
    changes.reviewer.myReview === null &&
    total > 0 &&
    reviewed === total
  );
};

export const reloadingOf = ({
  state,
  data,
}: {
  readonly state: { readonly _tag: string };
  readonly data: {
    readonly files: {
      readonly value: Read<ChangedFiles> & { readonly fetching?: boolean };
    };
  };
}) =>
  state._tag === 'Reloading' ||
  (data.files.value._tag !== 'Pending' && data.files.value.fetching === true);
