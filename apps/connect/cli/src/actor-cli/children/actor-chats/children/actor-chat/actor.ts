import {
  ChatShape,
  init,
  runningUpdates,
  runningWorkers,
} from './logic/index.js';

export const Chat = ChatShape.build({
  init,
  states: {
    Running: { on: runningUpdates, workers: runningWorkers },
    Done: {},
  },
});
