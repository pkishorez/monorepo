import { Stack } from 'alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { State } from '@kestack/web-platform/app/alchemy';
import { CONNECT } from './infra/stage.ts';

const zoneId = process.env['CONNECT_ZONE_ID'];
if (zoneId === undefined || zoneId === '')
  throw new Error(`CONNECT_ZONE_ID is not set: the id of ${CONNECT.zone}`);

const PLUGIN_PAGES_WORKER = 'connectpages-pluginpages-shared-57s2jfsn2atsmmut';

export default Stack(
  'ConnectPages',
  { providers: Cloudflare.providers(), state: State },
  Effect.gen(function* () {
    yield* Cloudflare.DNS.Record('EveryName', {
      zoneId,
      name: `*.${CONNECT.zone}`,
      type: 'AAAA',
      content: '100::',
      proxied: true,
    });
    const worker = yield* Cloudflare.Worker('PluginPages', {
      name: PLUGIN_PAGES_WORKER,
      main: new URL('./pages/worker.ts', import.meta.url).pathname,
      routes: [{ pattern: `*-plugin.${CONNECT.zone}/*`, zoneId }],
      compatibility: { date: '2025-07-04' },
    });
    return { urls: worker.urls };
  }),
);
