import { Effect } from 'effect';

const PROTOCOL = 'kestack-rpc';
const PREFIX = 'key.';
const KEY_BYTES = 32;

export const makeKey = Effect.sync(() =>
  btoa(
    String.fromCharCode(...crypto.getRandomValues(new Uint8Array(KEY_BYTES))),
  )
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', ''),
);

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
