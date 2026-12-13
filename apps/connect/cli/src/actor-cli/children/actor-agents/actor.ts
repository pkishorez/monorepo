import {
  AgentsShape,
  init,
  readyUpdates,
  readyWorkers,
  recoveringUpdates,
  recoveringWorkers,
  workers,
} from './logic/index.js';

export const Agents = AgentsShape.build({
  init,
  workers,
  states: {
    Recovering: { on: recoveringUpdates, workers: recoveringWorkers },
    Ready: { on: readyUpdates, workers: readyWorkers },
  },
});
