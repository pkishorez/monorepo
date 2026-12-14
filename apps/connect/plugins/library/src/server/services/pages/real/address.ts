import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

export interface Address {
  readonly address: string;
  readonly family: 4 | 6;
}

export type Resolve = (host: string) => Promise<ReadonlyArray<Address>>;

const PRIVATE_V4: ReadonlyArray<readonly [string, number]> = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 4],
  ['240.0.0.0', 4],
];

const PRIVATE_V6: ReadonlyArray<readonly [string, number]> = [
  ['::', 96],
  ['::ffff:0:0', 96],
  ['64:ff9b::', 96],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
];

const listOf = (
  ranges: ReadonlyArray<readonly [string, number]>,
  type: 'ipv4' | 'ipv6',
) => {
  const list = new BlockList();
  for (const [network, prefix] of ranges) list.addSubnet(network, prefix, type);
  return list;
};

const PRIVATE = {
  4: listOf(PRIVATE_V4, 'ipv4'),
  6: listOf(PRIVATE_V6, 'ipv6'),
};

export const isPrivateAddress = ({ address, family }: Address) =>
  PRIVATE[family].check(address, family === 4 ? 'ipv4' : 'ipv6');

export const hostOf = (url: URL) =>
  url.hostname
    .replace(/^\[(.*)\]$/, '$1')
    .replace(/\.$/, '')
    .toLowerCase();

export const resolveHere: Resolve = async (host) =>
  (await lookup(host, { all: true, verbatim: true })).map(
    ({ address, family }) => ({ address, family: family === 6 ? 6 : 4 }),
  );

export const addressOf = async (
  url: URL,
  resolve: Resolve,
  privateToo: boolean,
): Promise<Address | null> => {
  const host = hostOf(url);
  const family = isIP(host);
  const found: ReadonlyArray<Address> =
    family === 0
      ? await resolve(host)
      : [{ address: host, family: family === 6 ? 6 : 4 }];
  const [first] = found;
  if (first === undefined) return null;
  return privateToo || !found.some(isPrivateAddress) ? first : null;
};
