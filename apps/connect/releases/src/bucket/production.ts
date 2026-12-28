import { isNamedByContent } from './bucket.ts';
import type { Bucket } from './bucket.ts';

const uploaded = ({ headers }: Response) => {
  const said = headers.get('last-modified');
  return said === null ? null : new Date(said);
};

export const publicBucket = (
  address: string,
  ask: (url: string, init?: RequestInit) => Promise<Response> = (url, init) =>
    fetch(url, init),
): Bucket => {
  const found = async (key: string, init?: RequestInit) => {
    const answer = await ask(`${address}/releases/${key}`, init);
    if (answer.status === 404) return null;
    if (!answer.ok)
      throw new Error(`${address} answered ${answer.status} for ${key}`);
    return answer;
  };
  return {
    get: async (key) => {
      const answer = await found(key);
      if (answer === null) return null;
      if (answer.body === null)
        throw new Error(`${address} answered nothing for ${key}`);
      return {
        body: answer.body,
        text: () => answer.text(),
        uploaded: uploaded(answer),
      };
    },
    head: async (key) => {
      const answer = await found(key, { method: 'HEAD' });
      return answer && { uploaded: uploaded(answer) };
    },
  };
};

export const withFilesFrom = (own: Bucket, production: Bucket): Bucket => ({
  get: async (key) =>
    (await own.get(key)) ??
    (isNamedByContent(key) ? production.get(key) : null),
  head: async (key) =>
    (await own.head(key)) ??
    (isNamedByContent(key) ? production.head(key) : null),
});
