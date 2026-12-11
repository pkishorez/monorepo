import { where as whereOn } from '@kestack/web-platform/app/alchemy';
import { Effect } from 'effect';

export const START = { host: 'start', zone: 'kishore.app' } as const;

const apiDevUrl = (api: string) => `https://${api}-start.kishore.computer`;

export const where = Effect.gen(function* () {
  const at = yield* whereOn(START);
  return {
    ...at,
    url: (api?: string) =>
      at.dev && api !== undefined ? apiDevUrl(api) : at.url(api),
    auth: at.dev ? 'https://auth.kishore.computer' : 'https://auth.kishore.app',
  };
});
