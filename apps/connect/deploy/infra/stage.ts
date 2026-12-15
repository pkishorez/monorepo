import { where as whereOn } from '@kestack/web-platform/app/alchemy';
import * as Cloudflare from '@alchemy.run/cloudflare';
import { Effect } from 'effect';

export const CONNECT = {
  host: 'connect',
  zone: 'kishore.app',
  testZone: 'kestack.dev',
} as const;

export const where = Effect.gen(function* () {
  const at = yield* whereOn(CONNECT);
  return {
    ...at,
    authUrl: at.dev
      ? 'https://auth.kishore.computer'
      : at.stage === 'prod'
        ? 'https://auth.kishore.app'
        : 'https://auth.kestack.dev',
  };
});

export const authWorkerOf = (stage: string) =>
  Cloudflare.Worker.ref('Worker', {
    stack: 'KishoreAuth',
    stage: stage === 'prod' ? 'prod' : 'staging',
  });
