import { init, SessionShape, updates, workers } from './logic/index.ts';

export const Session = SessionShape.build({ init, on: updates, workers });
