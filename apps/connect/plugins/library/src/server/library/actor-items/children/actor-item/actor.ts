import {
  ItemShape,
  arranging,
  downloading,
  everywhere,
  failed,
  init,
  operations,
  queued,
  ready,
  readyWorkers,
  removing,
  removingWorkers,
  trimming,
  trimmingWorkers,
  workers,
} from './logic/index.ts';

export const Item = ItemShape.build({
  init,
  operations,
  workers,
  on: everywhere,
  states: {
    Queued: { on: queued },
    Downloading: { on: downloading },
    Ready: { on: ready, workers: readyWorkers },
    Trimming: { on: trimming, workers: trimmingWorkers },
    Failed: { on: failed },
    Arranging: { on: arranging },
    Removing: { on: removing, workers: removingWorkers },
    Gone: {},
  },
});
