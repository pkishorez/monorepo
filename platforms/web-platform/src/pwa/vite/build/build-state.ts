import type { BuildId } from '../../contract/build/index.js';
import type { Selection } from './precache/index.js';

export interface BuildState {
  assets: Selection | null;
  buildId: BuildId | null;
}

export const makeBuildState = (): BuildState => ({
  assets: null,
  buildId: null,
});
