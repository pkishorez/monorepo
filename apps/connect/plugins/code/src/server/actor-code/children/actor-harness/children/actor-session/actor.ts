import { init, SessionShape, workers } from './logic/index.ts';

export const Session = SessionShape.build({ init, workers });
