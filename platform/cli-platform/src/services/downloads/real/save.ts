import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';

export const sha256Of = async (path: string, signal: AbortSignal) => {
  const hash = createHash('sha256');
  await pipeline(createReadStream(path), hash, { signal });
  return hash.digest('hex');
};

export const save = async (url: string, file: string, signal: AbortSignal) => {
  const response = await fetch(url, { signal });
  if (!response.ok || response.body === null)
    throw new Error(`it answered ${response.status}`);
  const hash = createHash('sha256');
  let size = 0;
  await pipeline(
    response.body,
    async function* (chunks: AsyncIterable<Uint8Array>) {
      for await (const chunk of chunks) {
        hash.update(chunk);
        size += chunk.length;
        yield chunk;
      }
    },
    createWriteStream(file, { mode: 0o700, flush: true }),
    { signal },
  );
  return { sha256: hash.digest('hex'), size };
};
