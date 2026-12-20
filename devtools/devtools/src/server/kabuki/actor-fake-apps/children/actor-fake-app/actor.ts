import { getScenes, takeShots } from './effects.js';
import { FakeAppShape } from './shape.js';

export const FakeApp = FakeAppShape.build({
  init: (running) => ({ model: running }),
  operations: { getScenes, takeShots },
});
