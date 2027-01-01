import { Effect } from 'effect';
import {
  FoldersCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Folders } from '../../services/folders/contract/index.ts';

export const foldersHandlers = FoldersCalls.toLayer(
  Effect.map(Folders, ({ list }) => ({
    'Folders.Get': ({ path }) =>
      Effect.mapError(
        list(path, { hidden: false }),
        ({ message }) => new Refused({ why: message }),
      ),
  })),
);
