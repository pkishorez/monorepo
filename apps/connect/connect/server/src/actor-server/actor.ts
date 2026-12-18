import { init, ServerShape, updates, workers } from './logic/index.ts';

export const Server = ServerShape.build({ init, on: updates, workers });
