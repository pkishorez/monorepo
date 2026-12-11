import { Stack } from 'alchemy';
import { providers as awsProviders } from '@alchemy.run/aws';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { State } from '@kestack/web-platform/app/alchemy';
import { Layer } from 'effect';
import { Website } from './src/infra/index.ts';

export default Stack(
  'Docs',
  {
    providers: Layer.mergeAll(Cloudflare.providers(), awsProviders()),
    state: State,
  },
  Website,
);
