import { Effect } from 'effect';
import {
  FoldersCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { AppFolders } from '../../services/app-folders/contract/index.ts';

export const foldersHandlers = FoldersCalls.toLayer(
  Effect.map(AppFolders, (folders) => ({
    'Folders.Get': ({ path }) =>
      Effect.mapError(
        folders.list(path),
        ({ message }) => new Refused({ why: message }),
      ),
  })),
);
