import {
  crashedUpdates,
  failedUpdates,
  init,
  PluginShape,
  preparingUpdates,
  readyUpdates,
  startingUpdates,
  workers,
} from './logic/index.js';

export const Plugin = PluginShape.build({
  init,
  workers,
  states: {
    Preparing: { on: preparingUpdates },
    Starting: { on: startingUpdates },
    Ready: { on: readyUpdates },
    Crashed: { on: crashedUpdates },
    Failed: { on: failedUpdates },
  },
});
