import { Config, Effect } from 'effect';

export const address = Effect.map(
  Config.URL('PORTLESS_URL'),
  ({ origin, hostname }) => {
    const domain = hostname.slice(hostname.indexOf('.'));
    return {
      url: origin,
      domain,
      sample: (name: string) => `https://${name}${domain}`,
    };
  },
);
