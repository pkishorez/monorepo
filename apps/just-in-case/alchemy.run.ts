import { Stack } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { State } from '@kestack/web-platform/app/alchemy';
import { Website } from './src/infra/index.ts';

export default Stack(
  'JustInCase',
  {
    providers: Cloudflare.providers(),
    // Local on disk for a personal stage; Cloudflare's for prod and PRs.
    state: State,
  },
  // The site; the Vault Worker it is handed the URL of comes with it.
  Website,
);
