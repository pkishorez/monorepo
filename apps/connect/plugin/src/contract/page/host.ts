export interface PageAt {
  readonly stage: string | null;
  readonly plugin: string;
  readonly zone: string;
}

const STAGE = '(?:(pr\\d+|demo)-)?';
const PLUGIN = '([a-z0-9](?:[a-z0-9]|-(?!-))*?)';
const PAGE_HOST = new RegExp(
  `^${STAGE}${PLUGIN}-plugin\\.((?:[a-z0-9-]+\\.)*[a-z0-9-]+\\.[a-z]+)$`,
);
const CONNECT_HOST = new RegExp(
  `^${STAGE}connect\\.((?:[a-z0-9-]+\\.)*[a-z0-9-]+\\.[a-z]+)$`,
);

const CONNECTS_OWN_CALLER_NAME = 'connect';

const isPluginName = (name: string) =>
  /^[a-z0-9][a-z0-9-]{0,62}$/.test(name) &&
  !name.includes('--') &&
  name !== CONNECTS_OWN_CALLER_NAME;

export const pageOfHost = (host: string): PageAt | null => {
  const found = PAGE_HOST.exec(host.toLowerCase());
  return found === null || !isPluginName(found[2]!)
    ? null
    : {
        stage: found[1] ?? null,
        plugin: found[2]!,
        zone: found[3]!,
      };
};

export const pageHost = (at: PageAt) =>
  `${at.stage === null ? '' : `${at.stage}-`}${at.plugin}-plugin.${at.zone}`;

export const connectHost = (at: Pick<PageAt, 'stage' | 'zone'>) =>
  `${at.stage === null ? '' : `${at.stage}-`}connect.${at.zone}`;

export const placeOfConnect = (
  host: string,
): Pick<PageAt, 'stage' | 'zone'> | null => {
  const found = CONNECT_HOST.exec(host.toLowerCase());
  return found === null ? null : { stage: found[1] ?? null, zone: found[2]! };
};

export const pageOrigin = (
  connectOrigin: string,
  plugin: string,
): string | null => {
  const url = new URL(connectOrigin);
  const place = placeOfConnect(url.hostname);
  return place === null ? null : `https://${pageHost({ ...place, plugin })}`;
};

export const samePlace = (
  connect: Pick<PageAt, 'stage' | 'zone'>,
  page: PageAt,
) => connect.stage === page.stage && connect.zone === page.zone;

export const isPagePluginName = (name: string) => isPluginName(name);
