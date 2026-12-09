import { Effect, Layer } from 'effect';
import { computerTag, pageOrigin } from '@kestack/connect-plugin/page';
import { Pages } from '../contract/index.ts';

const tagOf = (
  computer: string | null,
): Effect.Effect<string | null, unknown> =>
  computer === null
    ? Effect.succeed(null)
    : Effect.tryPromise(() => computerTag(computer));

export const pagesLayer = Layer.succeed(
  Pages,
  Pages.of({
    url: ({ plugin, computer }) =>
      tagOf(computer).pipe(
        Effect.map((tag) => {
          const found = pageOrigin(location.origin, plugin, tag);
          return found === null ? null : `${found}/`;
        }),
        Effect.orElseSucceed(() => null),
      ),
  }),
);
