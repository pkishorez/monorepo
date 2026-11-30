import {
  init,
  InstanceShape,
  preparingUpdates,
  readyUpdates,
  startingUpdates,
  workers,
} from './logic/index.js';

export const Instance = InstanceShape.build({
  init,
  workers,
  states: {
    Preparing: { on: preparingUpdates },
    Starting: { on: startingUpdates },
    Ready: { on: readyUpdates },
  },
});
