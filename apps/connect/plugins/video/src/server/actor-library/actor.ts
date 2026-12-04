import { Actor } from '@kestack/kabuki';
import { Library as LibraryCapability } from './capabilities/library/contract/index.ts';
import { libraryLayer } from './capabilities/library/real/index.ts';
import { Files } from './children/actor-files/index.ts';
import { Setup } from './children/actor-setup/index.ts';
import {
  init,
  LibraryShape,
  openingUpdates,
  openingWorkers,
  operations,
  updates,
} from './logic/index.ts';

export const Library = LibraryShape.build({
  init,
  on: updates,
  operations,
  provides: { capabilities: [LibraryCapability], layer: libraryLayer },
  states: {
    Opening: { on: openingUpdates, workers: openingWorkers },
    Open: {
      children: {
        setup: Actor.child(Setup, {
          props: ({ model }) => model.asked,
          emits: {
            Changed: ({ setup, cookies }) => ({
              _tag: 'SetupChanged',
              setup,
              cookies,
            }),
          },
        }),
        files: Actor.child(Files, {
          props: ({ model }) => ({ removing: model.removing }),
          emits: {
            Removed: ({ id }) => ({ _tag: 'FilesRemoved', id }),
          },
        }),
      },
    },
  },
});
