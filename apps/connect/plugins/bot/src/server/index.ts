import { Effect, Layer } from 'effect';
import { layer as door } from './services/door/real/index.ts';
import { claudeIn, layer as harness } from './services/harness/real/index.ts';
import { layer as ids } from './services/ids/real/index.ts';
import { layer as upstream } from './services/upstream/real/index.ts';
import { botServer } from './serve.ts';

const hasClaude = Effect.sync(() =>
  claudeIn(process.env) === undefined
    ? 'Claude Code is not installed. Install it from claude.com/claude-code, then sign in by running claude once.'
    : true,
);

export default botServer(
  Layer.mergeAll(harness.pipe(Layer.provide(door)), upstream, ids),
  [hasClaude],
);
