import { Effect, Layer } from 'effect';
import type { Exit } from 'effect';
import { StaticData, StaticDataError } from '@kestack/kabuki/next/routing';

const LISTED = [
  { id: 1, name: 'Lamp', price: 40 },
  { id: 2, name: 'Chair', price: 120 },
  { id: 3, name: 'Kettle', price: 35 },
  { id: 4, name: 'Clock', price: 60 },
  { id: 5, name: 'Vase', price: 25 },
];

// How long each product's file takes to arrive, in milliseconds. The Vase
// was taken down: the list still names it, but it has no file.
const TAKES: Record<number, number> = { 1: 100, 2: 800, 3: 2000, 4: 300 };

// The Clock's file fails the first time, so Retry has work to do.
let clockLoads = 0;

// What a build writes: /_data/products.json, and one file per product.
const read = (url: string) =>
  Effect.gen(function* () {
    if (url === '/_data/products.json') return { items: LISTED };
    const id = Number(url.match(/^\/_data\/products\/(\d+)\.json$/)?.[1]);
    const item = LISTED.find((each) => each.id === id);
    const takes = TAKES[id];
    if (!item || !takes)
      return yield* new StaticDataError({
        reason: 'NotFound',
        url,
        message: `Product ${id} is gone.`,
      });
    yield* Effect.sleep(takes);
    if (id === 4 && clockLoads++ === 0)
      return yield* new StaticDataError({
        reason: 'Failed',
        url,
        message: 'The shelf fell over.',
      });
    return item;
  });

const preloaded = new Map<
  string,
  Promise<Exit.Exit<unknown, StaticDataError>>
>();

// In a real app the Router fetches each file. This page has no build, so
// the files come from memory, each after a while, and a preload starts one early.
export const files = Layer.succeed(StaticData, {
  get: (url) => {
    const early = preloaded.get(url);
    preloaded.delete(url);
    return early
      ? Effect.flatMap(
          Effect.promise(() => early),
          (exit) => exit,
        )
      : read(url);
  },
  preload: (url) => {
    if (!preloaded.has(url))
      preloaded.set(url, Effect.runPromiseExit(read(url)));
  },
});
