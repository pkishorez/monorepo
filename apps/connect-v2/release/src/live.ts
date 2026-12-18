import { Schema } from 'effect';
import { Releases } from './release.js';

const LIVE: string | null = null;

const read = Schema.decodeUnknownSync(Releases);

export const readLive = async (
  from: string | null = LIVE,
): Promise<Releases> => {
  if (from === null) return {};
  const response = await fetch(from);
  if (!response.ok)
    throw new Error(
      `${from} answered ${response.status}, so nothing was checked`,
    );
  return read(await response.json());
};
