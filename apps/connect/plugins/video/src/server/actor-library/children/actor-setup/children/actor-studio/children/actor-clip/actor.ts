import { ClipShape, workers } from './logic/index.ts';

export const Clip = ClipShape.build({
  init: (cut) => ({ model: cut }),
  workers,
});
