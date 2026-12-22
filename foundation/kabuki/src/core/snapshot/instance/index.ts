export { actorFor, instanceAt, isMany, pathTo, slotOf } from './walk.ts';
export { wanted, workersOf } from './wanted.ts';
export { changesOf } from './compare.ts';
export {
  argsFor,
  canonical,
  encodedOf,
  emptyData,
  heldFrom,
  heldOf,
  keyFor,
} from './data.ts';
export { create, createChild, instanceFrom, invokedTwice } from './create.ts';
export { sameProps } from './same.ts';
export { Path, childPath, within } from './path/index.ts';

export type { Instance, Kept, Snapshot } from './instance.ts';
export type { Step } from './walk.ts';
export type { WantedWorker } from './wanted.ts';
export type { BeforeAfter, Change, Whole } from './compare.ts';
