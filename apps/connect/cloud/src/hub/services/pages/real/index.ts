import { Effect, Layer } from 'effect';
import { pageOrigin } from '@kestack/connect-protocol/forward';
import { Pages } from '../contract/index.ts';

const BACK = 'back';

export const pagesLayer = Layer.succeed(
  Pages,
  Pages.of({
    url: (plugin) =>
      Effect.sync(() => {
        const found = pageOrigin(location.origin, plugin);
        return found === null ? null : `${found}/`;
      }),
    back: Effect.sync(() => {
      const to = new URL(location.href).searchParams.get(BACK);
      return to === null ? null : { to, hub: location.origin };
    }),
    open: (url) => Effect.sync(() => location.replace(url)),
  }),
);
