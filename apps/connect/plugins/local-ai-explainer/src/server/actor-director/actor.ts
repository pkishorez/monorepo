import { Actor } from '@kestack/kabuki';
import { Course } from './children/actor-course/index.ts';
import { Log } from './capabilities/log/contract/index.ts';
import { log } from './capabilities/log/real/index.ts';
import {
  DirectorShape,
  anyTime,
  anyTimeWorkers,
  init,
  operations,
  preparing,
  preparingWorkers,
  recovering,
  recoveringWorkers,
  retrying,
  retryingWorkers,
} from './logic/index.ts';

export const Director = DirectorShape.build({
  init,
  operations,
  on: anyTime,
  workers: anyTimeWorkers,
  provides: { capabilities: [Log], layer: log },
  children: {
    courses: Actor.child(Course, {
      each: ({ model }) => model.ids,
      input: ({ model }, id) => model.seeds[id]!,
      props: ({ model }, id) => ({ turn: model.turn === id }),
      emits: {
        Needed: ({ at }, id) => ({ _tag: 'Needed', id, at }),
        Released: (_, id) => ({ _tag: 'Released', id }),
      },
    }),
  },
  states: {
    Recovering: { on: recovering, workers: recoveringWorkers },
    Preparing: { on: preparing, workers: preparingWorkers },
    Retrying: { on: retrying, workers: retryingWorkers },
    Open: {},
    Broken: {},
  },
});
