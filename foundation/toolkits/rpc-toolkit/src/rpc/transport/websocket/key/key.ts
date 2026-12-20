const PROTOCOL = 'kestack-rpc';
const PREFIX = 'key.';

export const offeringKey = (key: string): ReadonlyArray<string> => [
  PROTOCOL,
  `${PREFIX}${key}`,
];

export const keyOffered = (header: string | undefined): string | null => {
  const offered = (header ?? '')
    .split(',')
    .map((protocol) => protocol.trim())
    .find((protocol) => protocol.startsWith(PREFIX));
  return offered === undefined ? null : offered.slice(PREFIX.length);
};
