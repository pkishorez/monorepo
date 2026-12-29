import { where as whereOn } from '@kestack/web-platform/app/alchemy';
import { Effect } from 'effect';

export const HYBRID = {
  host: 'hybrid',
  zone: 'kestack.dev',
  testZone: 'kestack.dev',
} as const;

export const where = Effect.gen(function* () {
  const at = yield* whereOn(HYBRID);
  return {
    ...at,
    auth: at.dev ? 'https://auth.kishore.computer' : 'https://auth.kestack.dev',
  };
});
