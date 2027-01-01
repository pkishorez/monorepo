import { homedir } from 'node:os';
import { Effect, Layer } from 'effect';
import { loginPath } from '../../shared/index.ts';
import { Folders } from '../contract/index.ts';
import { listFolders } from './list-folders.ts';

export const nodeFoldersLayer = Layer.effect(Folders)(
  Effect.map(Effect.cachedWithTTL(loginPath, '1 minute'), (knownPath) => ({
    home: homedir(),
    list: (asked, { hidden }) =>
      Effect.flatMap(knownPath, (searchPath) =>
        listFolders(asked, { searchPath, hidden }),
      ),
  })),
);
