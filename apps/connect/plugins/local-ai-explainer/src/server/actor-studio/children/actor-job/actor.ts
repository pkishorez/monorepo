import { JobShape, init, updates, workers } from './logic/index.ts';
export const Job = JobShape.build({ init, on: updates, workers });
