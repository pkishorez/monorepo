import { where as whereOn } from '@kestack/web-platform/app/alchemy';
import { Effect } from 'effect';

export const HYBRID = {
  host: 'hybrid',
  zone: 'kestack.dev',
  testZone: 'kestack.dev',
} as const;

const API_DEV_URL = 'https://api-hybrid.kishore.computer';

export const where = Effect.gen(function* () {
  const at = yield* whereOn(HYBRID);
  return {
    ...at,
    auth: at.dev ? 'https://auth.kishore.computer' : 'https://auth.kestack.dev',
    url: (api?: string) =>
      at.dev && api !== undefined ? API_DEV_URL : at.url(api),
  };
});
