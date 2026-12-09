import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Pages, type PageOf } from '../contract/index.ts';
import { placeholderOf } from './placeholder.ts';

const Host = Schema.Literals(['answering', 'slow', 'unreachable']);

const PagesFakeState = Schema.Struct({ host: Host });

export const pages = Fake.make({
  name: 'pages',
  state: PagesFakeState,
  initial: { host: 'answering' },
  controls: {
    SetPageHost: Fake.control(
      PagesFakeState,
      Schema.Struct({ host: Host }).annotate({
        description:
          'Makes finding a Plugin page’s address slow, so it is still being found until the host answers, or unreachable, as on a host with no Plugin pages beside it, so no page has an address.',
      }),
      ({ host }, state) => SubscriptionRef.set(state, { host }),
    ),
  },
  layer: (state) =>
    Layer.succeed(
      Pages,
      Pages.of({
        url: (page: PageOf) =>
          Stream.runHead(
            Stream.filter(
              SubscriptionRef.changes(state),
              ({ host }) => host !== 'slow',
            ),
          ).pipe(
            Effect.map((now) =>
              now._tag === 'Some' && now.value.host === 'answering'
                ? placeholderOf(page)
                : null,
            ),
          ),
      }),
    ),
});
