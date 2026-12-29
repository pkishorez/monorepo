import { Stack } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect, Layer } from 'effect';
import { providers } from '@kestack/std-toolkit/alchemy';

const name = process.env['STACK'];
if (!name) throw new Error('STACK must name the Stack to destroy.');

export default Stack(
  name,
  {
    providers: Layer.provideMerge(providers(), Cloudflare.providers()),
    state: Cloudflare.state(),
  },
  Effect.void,
);
