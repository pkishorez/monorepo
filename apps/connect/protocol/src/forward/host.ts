export interface PageAt {
  readonly stage: string | null;
  readonly plugin: string;
  readonly zone: string;
}

const STAGE_NAME = '(pr\\d+|demo)';
const PLUGIN = '([a-z0-9](?:[a-z0-9]|-(?!-))*?)';
const ZONE = '((?:[a-z0-9-]+\\.)*[a-z0-9-]+\\.[a-z]+)';
const PAGE_HOST = new RegExp(`^${PLUGIN}-plugin(?:-${STAGE_NAME})?\\.${ZONE}$`);
const CONNECT_HOST = new RegExp(`^(?:${STAGE_NAME}-)?connect\\.${ZONE}$`);

const CONNECTS_OWN_NAME = 'connect';

export const isPluginName = (name: string) =>
  /^[a-z0-9][a-z0-9-]{0,62}$/.test(name) &&
  !name.includes('--') &&
  name !== CONNECTS_OWN_NAME;

export const pageOfHost = (host: string): PageAt | null => {
  const found = PAGE_HOST.exec(host.toLowerCase());
  return found === null || !isPluginName(found[1]!)
    ? null
    : { stage: found[2] ?? null, plugin: found[1]!, zone: found[3]! };
};

export const pageHost = (at: PageAt) =>
  `${at.plugin}-plugin${at.stage === null ? '' : `-${at.stage}`}.${at.zone}`;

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
  const place = placeOfConnect(new URL(connectOrigin).hostname);
  return place === null ? null : `https://${pageHost({ ...place, plugin })}`;
};

export const samePlace = (
  connect: Pick<PageAt, 'stage' | 'zone'>,
  page: Pick<PageAt, 'stage' | 'zone'>,
) => connect.stage === page.stage && connect.zone === page.zone;
