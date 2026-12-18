import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Schema } from 'effect';
import { Live } from './contracts.ts';

const APP_URL = fileURLToPath(
  new URL('../../../../.github/scripts/app-url.sh', import.meta.url),
);

const production = () =>
  execFileSync(APP_URL, ['connect'], {
    encoding: 'utf8',
    env: { ...process.env, STAGE: 'prod' },
  }).trim();

export const readLive = async (
  url = `${production()}/releases.json`,
): Promise<Live | null> => {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(30_000),
  }).catch(() => null);
  return response?.ok === true
    ? Schema.decodeUnknownSync(Live)(await response.json())
    : null;
};
