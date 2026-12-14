import { Actor } from '@kestack/kabuki';
import { Item } from './children/actor-item/index.ts';
import {
  ItemsShape,
  anyTime,
  checking,
  checkingWorkers,
  init,
  missing,
  missingWorkers,
  open,
  openWorkers,
  operations,
  recovering,
  recoveringWorkers,
  turnsOf,
  unchecked,
  uncheckedWorkers,
} from './logic/index.ts';

export const Items = ItemsShape.build({
  init,
  operations,
  on: anyTime,
  children: {
    items: Actor.child(Item, {
      each: ({ model }) => model.ids,
      input: ({ model }, id) => model.seeds[id]!,
      props: turnsOf,
      emits: {
        Needed: ({ needs }, id) => ({ _tag: 'Needed', id, needs }),
        Removed: (_, id) => ({ _tag: 'Removed', id }),
      },
    }),
  },
  states: {
    Recovering: { on: recovering, workers: recoveringWorkers },
    Checking: { on: checking, workers: checkingWorkers },
    Missing: { on: missing, workers: missingWorkers },
    Unchecked: { on: unchecked, workers: uncheckedWorkers },
    Open: { on: open, workers: openWorkers },
    Broken: {},
  },
});
