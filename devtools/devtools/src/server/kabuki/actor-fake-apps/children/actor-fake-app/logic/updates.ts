import type { InitOf } from '@kestack/kabuki/types';

import type { FakeAppShape } from './shared/index.js';

export const init: InitOf<typeof FakeAppShape> = (running) => ({
  model: running,
});
