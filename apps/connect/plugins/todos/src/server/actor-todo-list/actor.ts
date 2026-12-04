import {
  init,
  openingUpdates,
  openingWorkers,
  openUpdates,
  operations,
  TodoListShape,
} from './logic/index.ts';

export const TodoList = TodoListShape.build({
  init,
  operations,
  states: {
    Opening: { on: openingUpdates, workers: openingWorkers },
    Open: { on: openUpdates },
  },
});
