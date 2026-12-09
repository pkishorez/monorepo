export interface PageAt {
  readonly stage: string | null;
  readonly plugin: string;
  readonly computer: string | null;
  readonly zone: string;
}

const STAGE = '(?:(pr\\d+|demo)-)?';
const PLUGIN = '([a-z0-9](?:[a-z0-9]|-(?!-))*?)';
const COMPUTER = '(?:--([a-z0-9]{10}))?';
const PAGE_HOST = new RegExp(
  `^${STAGE}${PLUGIN}${COMPUTER}-plugin\\.((?:[a-z0-9-]+\\.)*[a-z0-9-]+\\.[a-z]+)$`,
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
        computer: found[3] ?? null,
        zone: found[4]!,
      };
};

export const pageHost = (at: PageAt) =>
  `${at.stage === null ? '' : `${at.stage}-`}${at.plugin}${
    at.computer === null ? '' : `--${at.computer}`
  }-plugin.${at.zone}`;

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
  computer: string | null,
): string | null => {
  const url = new URL(connectOrigin);
  const place = placeOfConnect(url.hostname);
  return place === null
    ? null
    : `https://${pageHost({ ...place, plugin, computer })}`;
};

export const samePlace = (
  connect: Pick<PageAt, 'stage' | 'zone'>,
  page: PageAt,
) => connect.stage === page.stage && connect.zone === page.zone;

export const computerTag = async (computerId: string): Promise<string> => {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(computerId),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 10);
};

export const isPagePluginName = (name: string) => isPluginName(name);
