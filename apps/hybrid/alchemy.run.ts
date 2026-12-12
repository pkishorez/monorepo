import { Stack } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { State } from '@kestack/web-platform/app/alchemy';
import { Website } from './src/infra/index.ts';

export default Stack(
  'Hybrid',
  {
    providers: Cloudflare.providers(),
    state: State,
  },
  Website,
);
