const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

const LOOPBACK_ADDRESS =
  /^(?:127\.\d+\.\d+\.\d+|::1|::ffff:127\.\d+\.\d+\.\d+)$/;

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const matches = (origin: string, pattern: string) =>
  new RegExp(
    `^${escaped(pattern.toLowerCase()).replaceAll('\\*\\.', '(?:[a-z0-9-]+\\.)+')}$`,
  ).test(origin.toLowerCase());

const isLoopback = (origin: string) => {
  if (!URL.canParse(origin)) return false;
  const { protocol, hostname } = new URL(origin);
  return (
    (protocol === 'http:' || protocol === 'https:') && LOOPBACK.has(hostname)
  );
};

export const mayDial = ({
  origin,
  address,
  allowed,
}: {
  readonly origin: string | undefined;
  readonly address: string | undefined;
  readonly allowed: ReadonlyArray<string>;
}): boolean =>
  origin === undefined
    ? address === undefined || LOOPBACK_ADDRESS.test(address)
    : isLoopback(origin) || allowed.some((pattern) => matches(origin, pattern));
