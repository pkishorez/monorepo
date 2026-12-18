import {
  FakeAppShape,
  init,
  operations,
  resting,
  taking,
  takingWorkers,
  updates,
  workers,
} from './logic/index.js';

export const FakeApp = FakeAppShape.build({
  init,
  operations,
  workers,
  on: updates,
  states: {
    Resting: { on: resting },
    Taking: { on: taking, workers: takingWorkers },
  },
});
