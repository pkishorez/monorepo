import type {
  ChangedFile,
  Mark,
  Source,
} from '../../../../../../../server/rpc/contract/index.js';
import {
  changesOf,
  sourceKeyOf,
} from '../../../../../../../server/rpc/contract/index.js';
import { SetReviewed } from '../../../../../../replica/index.js';

export const marked = (
  project: string,
  source: Source | null,
  files: ReadonlyArray<ChangedFile>,
  marks: ReadonlyArray<Mark>,
  paths: ReadonlyArray<string>,
  reviewed: boolean,
) => {
  if (source === null) return [];
  const { inserted, updated } = changesOf(files, marks, paths, reviewed);
  return inserted.length === 0 && updated.length === 0
    ? []
    : [
        SetReviewed.run({
          project,
          source: sourceKeyOf(source),
          inserted,
          updated,
        }),
      ];
};
