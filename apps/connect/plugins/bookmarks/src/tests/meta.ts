import { Deferred, Effect, Layer } from 'effect';
import { type Found, Meta } from '../server.ts';

const NOTHING: Found = {
  title: null,
  description: null,
  icon: null,
  image: null,
};

export const PAGES: Readonly<Record<string, Partial<Found>>> = {
  'https://example.com/post': {
    title: 'A post worth reading',
    description: 'Why links are worth keeping.',
    icon: 'https://example.com/favicon.ico',
  },
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ': {
    title: 'A video worth watching',
    image: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hq.jpg',
    icon: 'https://www.youtube.com/favicon.ico',
  },
};

export const fakeMeta = (
  pages: Readonly<Record<string, Partial<Found>>> = PAGES,
  until: Effect.Effect<void> = Effect.void,
) =>
  Layer.succeed(Meta, {
    read: (url) => Effect.as(until, { ...NOTHING, ...pages[url] }),
  });

export const heldMeta = Effect.map(Deferred.make<void>(), (gate) => ({
  layer: fakeMeta(PAGES, Deferred.await(gate)),
  release: Deferred.succeed(gate, undefined),
}));
