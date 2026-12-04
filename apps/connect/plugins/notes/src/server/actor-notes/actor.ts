import {
  init,
  NotesShape,
  openingUpdates,
  openingWorkers,
  operations,
  updates,
} from './logic/index.ts';

export const Notes = NotesShape.build({
  init,
  on: updates,
  states: {
    Opening: { on: openingUpdates, workers: openingWorkers },
  },
  operations,
});
