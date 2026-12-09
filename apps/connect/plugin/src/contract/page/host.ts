export interface PageAt {
  readonly stage: string | null;
  readonly plugin: string;
  readonly owner: string | null;
  readonly zone: string;
}

const STAGE = '(?:(pr\\d+|demo)-)?';
const PLUGIN = '([a-z0-9](?:[a-z0-9]|-(?!-))*?)';
const OWNER = '(?:--([a-f0-9]{10}))?';
const PAGE_HOST = new RegExp(
  `^${STAGE}${PLUGIN}${OWNER}-plugin\\.((?:[a-z0-9-]+\\.)*[a-z0-9-]+\\.[a-z]+)$`,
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
        owner: found[3] ?? null,
        zone: found[4]!,
      };
};

export const pageHost = (at: PageAt) =>
  `${at.stage === null ? '' : `${at.stage}-`}${at.plugin}${
    at.owner === null ? '' : `--${at.owner}`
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
  owner: string | null = null,
): string | null => {
  const url = new URL(connectOrigin);
  const place = placeOfConnect(url.hostname);
  return place === null
    ? null
    : `https://${pageHost({ ...place, plugin, owner })}`;
};

export const OWNER_TAG_LENGTH = 10;

export const ownerTag = async (userId: string): Promise<string> => {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(userId),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, OWNER_TAG_LENGTH);
};

export const samePlace = (
  connect: Pick<PageAt, 'stage' | 'zone'>,
  page: PageAt,
) => connect.stage === page.stage && connect.zone === page.zone;

export const isPagePluginName = (name: string) => isPluginName(name);

const OWN_ID = /^(.+)--([a-f0-9]{10})$/;

export const pluginId = (plugin: string, owner: string | null) =>
  owner === null ? plugin : `${plugin}--${owner}`;

export const pageId = (at: Pick<PageAt, 'plugin' | 'owner'>) =>
  pluginId(at.plugin, at.owner);

export const ofPluginId = (
  id: string,
): Pick<PageAt, 'plugin' | 'owner'> | null => {
  const own = OWN_ID.exec(id);
  if (own !== null)
    return isPluginName(own[1]!) ? { plugin: own[1]!, owner: own[2]! } : null;
  return isPluginName(id) ? { plugin: id, owner: null } : null;
};

export const isPluginId = (id: string) =>
  id.length <= 63 && ofPluginId(id) !== null;
