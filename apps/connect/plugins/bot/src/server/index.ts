import { Layer } from 'effect';
import { layer as door } from './services/door/real/index.ts';
import { layer as harness } from './services/harness/real/index.ts';
import { layer as ids } from './services/ids/real/index.ts';
import { layer as upstream } from './services/upstream/real/index.ts';
import { botServer } from './serve.ts';

export default botServer(
  Layer.mergeAll(harness.pipe(Layer.provide(door)), upstream, ids),
);
