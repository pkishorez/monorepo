import { FilesShape, updates, workers } from './logic/index.ts';

export const Files = FilesShape.build({
  init: () => ({ model: {} }),
  on: updates,
  workers,
});
