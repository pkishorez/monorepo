import {
  mayCall,
  PLUGIN_PREFIX,
  readHubPath,
} from '@kestack/connect-cloud-contract/forward';
import { HUB_LIVE_PATH } from '@kestack/connect-cloud-contract/live';
import type { Forwarder, Signer, Store } from '../services/index.js';
import { agentsOver, isHubAgentsPath } from './agents.js';
import { notFound, type WhoIs } from './answers.js';
import { bundleOver } from './bundle.js';
import { forwardOver } from './forward.js';
import { hubBundleOver, type HubFiles } from './hub-bundle.js';
import { linksOver } from './links.js';
import { liveOver } from './live.js';
import { RELEASES_PATH, releasesOver } from './releases.js';

const APP_SHELL_PATH = '/_kabuki/shell';

export type Hub = (request: Request) => Promise<Response>;

export const httpOver = (options: HttpOptions) => {
  const { store, whoIs, forwarder, signer } = options;
  const forward = forwardOver({ store, whoIs, forwarder, mayCall });
  const bundle = bundleOver({ store, whoIs, forward, forwarder });
  const links = linksOver({ whoIs, signer, forward });
  const live = liveOver({ store, whoIs, forwarder });
  const agents = agentsOver({ store, whoIs, forwarder, signer });
  const file: HubFiles['file'] =
    options.hub?.file ?? (() => Promise.resolve(null));
  const releases = releasesOver(file);
  const hubBundle = hubBundleOver({ files: options.hub?.files ?? [], file });

  const plugin = (request: Request, pathname: string): Promise<Response> => {
    const path = readHubPath(pathname);
    switch (path?._tag) {
      case 'Forward':
        return forward.answer(request, path);
      case 'Bundle':
        return bundle.bundle(request, path.plugin);
      case 'BundleFile':
        return bundle.file(request, path.plugin, path.name);
      case 'Link':
        return links.give(request, path.plugin);
      case 'File':
        return links.file(request, path.plugin, path.token);
      default:
        return Promise.resolve(notFound(pathname));
    }
  };

  return (request: Request, hub: Hub): Promise<Response> => {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith(PLUGIN_PREFIX)) return plugin(request, pathname);
    if (pathname.startsWith(HUB_LIVE_PATH)) return live(request);
    if (isHubAgentsPath(pathname)) return agents(request);
    if (pathname.startsWith(RELEASES_PATH)) return releases(request);
    return (
      hubBundle(request, () =>
        hub(new Request(new URL(APP_SHELL_PATH, request.url))),
      ) ?? hub(request)
    );
  };
};

export interface HttpOptions {
  readonly store: Pick<Store, 'computers' | 'plugins'>;
  readonly whoIs: WhoIs;
  readonly forwarder: Forwarder;
  readonly signer: Signer;
  readonly hub?: HubFiles | undefined;
}
