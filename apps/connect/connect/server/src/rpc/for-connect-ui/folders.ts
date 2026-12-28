import { Effect } from 'effect';
import {
  FoldersCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { FoundFolder } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { AppFolders } from '../../services/app-folders/contract/index.ts';
import { CodingAgents } from '../../services/coding-agents/contract/index.ts';

export const foldersHandlers = FoldersCalls.toLayer(
  Effect.gen(function* () {
    const appFolders = yield* AppFolders;
    const { locate } = yield* CodingAgents;
    const asAgentFolder = ({ name, path }: FoundFolder) =>
      Effect.map(locate(path), (found): FoundFolder => ({
        name,
        path,
        kind:
          found === null
            ? { _tag: 'Plain' }
            : { _tag: 'Agent', agent: found.kind },
      }));
    return {
      'Folders.Get': ({ path, lookingFor }) =>
        Effect.gen(function* () {
          const found = yield* appFolders.list(path, {
            hidden: lookingFor === 'Agents',
          });
          return lookingFor === 'Apps'
            ? found
            : {
                ...found,
                folders: yield* Effect.forEach(found.folders, asAgentFolder),
              };
        }).pipe(
          Effect.mapError(({ message }) => new Refused({ why: message })),
        ),
    };
  }),
);
