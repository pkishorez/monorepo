import { isNamedByContent } from './bucket.ts';
import type { Bucket } from './bucket.ts';

export const publicBucket = (
  address: string,
  get: (url: string) => Promise<Response> = (url) => fetch(url),
): Bucket => ({
  get: async (key) => {
    const answer = await get(`${address}/releases/${key}`);
    if (answer.status === 404) return null;
    if (!answer.ok || answer.body === null)
      throw new Error(`${address} answered ${answer.status} for ${key}`);
    return { body: answer.body, text: () => answer.text() };
  },
});

export const withFilesFrom = (own: Bucket, production: Bucket): Bucket => ({
  get: async (key) =>
    (await own.get(key)) ??
    (isNamedByContent(key) ? production.get(key) : null),
});
