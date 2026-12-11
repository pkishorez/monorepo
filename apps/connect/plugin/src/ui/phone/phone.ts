import { Context, Effect, Layer, Queue, Stream, SubscriptionRef } from 'effect';
import {
  noPhone,
  type PhoneOffers,
  type SharedLink,
  type Touch,
} from '@kestack/connect-protocol/frame';
import { type Line, lineHere } from '../shared/index.js';

export interface Note {
  readonly title: string;
  readonly body: string;
}

export interface PhoneService {
  readonly offers: Effect.Effect<PhoneOffers>;
  readonly feel: (touch: Touch) => Effect.Effect<void>;
  readonly notify: (note: Note) => Effect.Effect<void>;
  readonly links: Stream.Stream<SharedLink>;
  readonly took: (link: string) => Effect.Effect<void>;
}

export class Phone extends Context.Service<Phone, PhoneService>()(
  '@kestack/connect-plugin/Phone',
) {}

const quiet: PhoneService = {
  offers: Effect.succeed(noPhone),
  feel: () => Effect.void,
  notify: () => Effect.void,
  links: Stream.empty,
  took: () => Effect.void,
};

export const phoneOver = (line: Line | null): PhoneService => {
  if (line === null) return quiet;
  const offers = Effect.promise(() => line.offers());
  const when = (offered: keyof PhoneOffers, then: Effect.Effect<void>) =>
    Effect.flatMap(offers, (now) => (now[offered] ? then : Effect.void));
  return {
    offers,
    feel: (touch) =>
      when(
        'feel',
        Effect.promise(() => line.ask({ _tag: 'Feel', touch })),
      ),
    notify: ({ title, body }) =>
      when(
        'notify',
        Effect.promise(() => line.ask({ _tag: 'Notify', title, body })),
      ),
    links: Stream.unwrap(
      Effect.map(offers, (now) =>
        !now.links
          ? Stream.empty
          : Stream.callback<SharedLink>((queue) =>
              Effect.gen(function* () {
                const seen = new Set<string>();
                const give = (link: SharedLink) => {
                  if (seen.has(link.id)) return;
                  seen.add(link.id);
                  Queue.offerUnsafe(queue, link);
                };
                yield* Effect.acquireRelease(
                  Effect.sync(() =>
                    line.hear((news) => {
                      if (news._tag === 'LinkShared') give(news.link);
                    }),
                  ),
                  (stop) => Effect.sync(stop),
                );
                const waiting = yield* Effect.promise(() =>
                  line.ask({ _tag: 'Links' }),
                );
                if (waiting?._tag === 'Links') waiting.links.forEach(give);
              }),
            ),
      ),
    ),
    took: (id) =>
      when(
        'links',
        Effect.promise(() => line.ask({ _tag: 'LinkTaken', id })),
      ),
  };
};

export const phoneLayer: Layer.Layer<Phone> = Layer.sync(Phone, () =>
  phoneOver(lineHere()),
);

export interface FakePhone {
  readonly felt: ReadonlyArray<Touch>;
  readonly notified: ReadonlyArray<Note>;
  readonly share: (url: string) => Effect.Effect<void>;
  readonly taken: ReadonlyArray<string>;
}

export const fakePhone = (
  options: { readonly offers?: Partial<PhoneOffers> } = {},
): { readonly layer: Layer.Layer<Phone>; readonly phone: FakePhone } => {
  const offers: PhoneOffers = {
    feel: true,
    notify: true,
    download: false,
    links: true,
    ...options.offers,
  };
  const felt: Array<Touch> = [];
  const notified: Array<Note> = [];
  const taken: Array<string> = [];
  const waiting = Effect.runSync(
    SubscriptionRef.make<ReadonlyArray<SharedLink>>([]),
  );
  let shared = 0;
  return {
    phone: {
      felt,
      notified,
      taken,
      share: (url) =>
        SubscriptionRef.update(waiting, (now) => [
          ...now,
          { id: `fake-link-${(shared += 1)}`, url, at: Date.now() },
        ]),
    },
    layer: Layer.succeed(Phone, {
      offers: Effect.succeed(offers),
      feel: (touch) => Effect.sync(() => void felt.push(touch)),
      notify: (note) => Effect.sync(() => void notified.push(note)),
      links: Stream.suspend(() => {
        const seen = new Set<string>();
        return SubscriptionRef.changes(waiting).pipe(
          Stream.flatMap((now) =>
            Stream.fromIterable(now.filter((link) => !seen.has(link.id))),
          ),
          Stream.tap((link) => Effect.sync(() => seen.add(link.id))),
        );
      }),
      took: (id) =>
        Effect.andThen(
          Effect.sync(() => void taken.push(id)),
          SubscriptionRef.update(waiting, (now) =>
            now.filter((link) => link.id !== id),
          ),
        ),
    }),
  };
};
