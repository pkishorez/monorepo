import {
  asked,
  CopyShape,
  init,
  keeping,
  keepingWorkers,
  operations,
  preparing,
  preparingWorkers,
  waiting,
  waitingWorkers,
} from './logic/index.js';

export const Copy = CopyShape.build({
  init,
  operations,
  on: asked,
  states: {
    Preparing: { on: preparing, workers: preparingWorkers },
    Waiting: { on: waiting, workers: waitingWorkers },
    Keeping: { on: keeping, workers: keepingWorkers },
  },
});
