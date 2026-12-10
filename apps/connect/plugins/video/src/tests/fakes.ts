import { Deferred, Effect, Layer, Stream } from 'effect';
import {
  DownloadFailed,
  Downloader,
  Setup,
  type Tool,
} from '../server/services.ts';

export interface Tools {
  missing: ReadonlyArray<Tool>;
  failing: ReadonlyMap<string, string>;
  held: Deferred.Deferred<void> | null;
  readonly asked: Array<string>;
}

export const tools = (given: Partial<Tools> = {}): Tools => ({
  missing: [],
  failing: new Map(),
  held: null,
  asked: [],
  ...given,
});

const TITLES: Readonly<Record<string, string>> = {
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ': 'A video worth watching',
};

export const bytesOf = (url: string) =>
  new TextEncoder().encode(`the video at ${url}`);

export const fakeTools = (state: Tools) =>
  Layer.merge(
    Layer.succeed(Downloader, {
      info: (url) => {
        const why = state.failing.get(url);
        return why === undefined
          ? Effect.succeed({
              title: TITLES[url] ?? null,
              channel: 'Ada’s channel',
              duration: 212,
              thumbnail: 'https://i.example.com/thumb.jpg',
              parts: 2,
            })
          : Effect.fail(new DownloadFailed({ why }));
      },
      download: (url, _parts, progress) =>
        Effect.gen(function* () {
          state.asked.push(url);
          yield* progress(0.25);
          yield* progress(0.5);
          if (state.held !== null) yield* Deferred.await(state.held);
          yield* progress(1);
          const bytes = bytesOf(url);
          return { size: bytes.length, bytes: Stream.make(bytes) };
        }),
    }),
    Layer.succeed(Setup, {
      missing: Effect.sync(() => state.missing),
      install: (missing) => `brew install ${missing.join(' ')}`,
    }),
  );
