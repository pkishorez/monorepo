import { Schema } from 'effect';
import { LiveContracts } from './schema.ts';

export const productionUrl = (): string => {
  const url = process.env['CONNECT_PRODUCTION_URL'];
  if (!url)
    throw new Error(
      'Set CONNECT_PRODUCTION_URL to the address of production, such as https://connect.kishore.app',
    );
  return url;
};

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
