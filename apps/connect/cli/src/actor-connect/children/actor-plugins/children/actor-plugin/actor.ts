import {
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
  },
});
