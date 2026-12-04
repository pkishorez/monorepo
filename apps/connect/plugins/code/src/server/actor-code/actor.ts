import { Layer } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Store } from './capabilities/store/contract/index.ts';
import { storeOver } from './capabilities/store/real/index.ts';
import { Turns } from './capabilities/turns/contract/index.ts';
import { turnsOver } from './capabilities/turns/real/index.ts';
import { Harness } from './children/actor-harness/index.ts';
import {
  CodeShape,
  harnessKeys,
  harnessOf,
  init,
  openingUpdates,
  openingWorkers,
  operations,
  turnsOn,
  updates,
} from './logic/index.ts';

export const Code = CodeShape.build({
  init,
  on: updates,
  operations,
  provides: {
    capabilities: [Store, Turns],
    layer: (self) => Layer.merge(storeOver(self), turnsOver(self)),
  },
  states: {
    Opening: { on: openingUpdates, workers: openingWorkers },
    Open: {
      children: {
        harnesses: Actor.child(Harness, {
          each: harnessKeys,
          input: (_, key) => ({ harness: harnessOf(key) }),
          props: (code, key) => ({
            round: code.model.round,
            turns: turnsOn(code, key),
          }),
          emits: {
            Found: (found, key) => ({ ...found, harness: harnessOf(key) }),
          },
        }),
      },
    },
  },
});
