import type { ReplicaResult } from '@kestack/replica-toolkit';
import type { FolderList } from '../../../../../../services/connect-server/contract/index.ts';

export const foldersRead = ({
  data,
}: {
  readonly data: {
    readonly folders: {
      readonly value: ReplicaResult<FolderList, { readonly message: string }>;
    };
  };
}) => {
  const read = data.folders.value;
  if (read._tag === 'Pending') return { list: null, problem: null };
  return {
    list: read.value,
    problem:
      read._tag === 'Failure' && read.value === null
        ? read.error.message
        : null,
  };
};
