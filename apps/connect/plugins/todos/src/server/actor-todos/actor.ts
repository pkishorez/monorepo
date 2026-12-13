import {
  TodosShape,
  broke,
  broken,
  brokenWorkers,
  init,
  open,
  openWorkers,
  operations,
  recovering,
  recoveringWorkers,
} from './logic/index.ts';

export const Todos = TodosShape.build({
  init,
  operations,
  on: broke,
  states: {
    Recovering: { on: recovering, workers: recoveringWorkers },
    Open: { on: open, workers: openWorkers },
    Broken: { on: broken, workers: brokenWorkers },
  },
});
