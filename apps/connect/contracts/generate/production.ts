import { Schema } from 'effect';
import { LiveContracts } from './schema.ts';

export const productionUrl = (): string =>
  process.env['CONNECT_PRODUCTION_URL'] ?? 'https://connect.kishore.app';

export const downloadContracts = async (
  url: string,
): Promise<LiveContracts | null> => {
  const response = await fetch(new URL('/contracts.json', url), {
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  return response?.ok === true
    ? Schema.decodeUnknownSync(LiveContracts)(await response.json())
    : null;
};
