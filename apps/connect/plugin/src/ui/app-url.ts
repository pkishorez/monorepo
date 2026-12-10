import { pageHost, pageOfHost } from '@kestack/connect-protocol/forward';

export const appUrl = (
  name: string,
  params: Readonly<Record<string, string>> = {},
  from: string | undefined = globalThis.location?.href,
): string | null => {
  if (from === undefined) return null;
  const here = new URL(from);
  const page = pageOfHost(here.hostname);
  if (page === null) return null;
  const port = here.port === '' ? '' : `:${here.port}`;
  const url = new URL(
    `${here.protocol}//${pageHost({ ...page, plugin: name })}${port}/`,
  );
  for (const [key, value] of Object.entries(params))
    url.searchParams.set(key, value);
  return url.href;
};
