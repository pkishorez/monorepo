import { Effect, Layer } from 'effect';
import { pageOrigin } from '@kestack/connect-protocol/forward';
import { Pages } from '../contract/index.ts';

export const pagesLayer = Layer.succeed(
  Pages,
  Pages.of({
    url: ({ plugin }) =>
      Effect.sync(() => {
        const found = pageOrigin(location.origin, plugin);
        return found === null ? null : `${found}/`;
      }),
  }),
);
