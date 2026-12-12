import { Effect, Layer, Queue, Schema, Stream } from 'effect';
import { DeckEntry } from '../../../logic/shared/index.ts';
import type { DecksUnreachable } from '../contract/index.ts';
import { Decks } from '../contract/index.ts';

const decode = Schema.decodeUnknownSync(Schema.Array(DeckEntry));

export const decksLayer = (origin: string, folder: string) =>
  Layer.succeed(Decks)({
    folder,
    watch: Stream.callback<ReadonlyArray<DeckEntry>, DecksUnreachable>(
      (queue) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const source = new EventSource(`${origin}/__slides/decks/events`);
            source.onmessage = (event) => {
              try {
                Queue.offerUnsafe(
                  queue,
                  decode(JSON.parse(String(event.data))),
                );
              } catch {}
            };
            return source;
          }),
          (source) => Effect.sync(() => source.close()),
        ),
    ),
    reveal: (path) => Effect.promise(async () => window.slides?.reveal(path)),
    copyPath: (path) =>
      Effect.promise(async () =>
        window.slides
          ? window.slides.copy(path)
          : navigator.clipboard.writeText(path),
      ),
  });
