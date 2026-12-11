import { PluginError } from '../../../contract/index.ts';

const CACHE = 'kestack-downloads';

const keyOf = (id: string): string =>
  `https://kestack-background-download.invalid/${encodeURIComponent(id)}`;

const cache = (): Promise<Cache> => {
  const storage = globalThis.caches as CacheStorage | undefined;
  return storage === undefined
    ? Promise.reject(
        new PluginError('Unsupported', 'Cache Storage is not available here.'),
      )
    : storage.open(CACHE);
};

const describing = (headers: Headers): Headers => {
  const kept = new Headers();
  for (const name of ['content-type', 'content-disposition']) {
    const value = headers.get(name);
    if (value !== null) kept.set(name, value);
  }
  return kept;
};

export const saveFile = async (
  id: string,
  response: Response,
): Promise<void> => {
  const stored = new Response(response.body, {
    status: 200,
    headers: describing(response.headers),
  });
  await (await cache()).put(keyOf(id), stored);
};

export const readFile = async (id: string): Promise<Response | undefined> =>
  (await cache()).match(keyOf(id));

export const dropFile = async (id: string): Promise<void> => {
  await (await cache()).delete(keyOf(id));
};
