import { FakeAppShape, init, operations, workers } from './logic/index.js';

export const FakeApp = FakeAppShape.build({ init, operations, workers });
