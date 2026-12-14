import { Deferred, Effect, Layer, Stream } from 'effect';
import { DownloadFailed, Downloader } from '../contract/index.ts';

const TITLES: Readonly<Record<string, string>> = {
  'https://www.youtube.com/watch?v=dQw4w9WgXcQ': 'A video worth watching',
};

const bytesOf = (url: string) =>
  new TextEncoder().encode(`the video at ${url}`);

export const fakeDownloader = (
  state: DownloaderKnobs,
): Layer.Layer<Downloader> =>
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
            language: state.languages.get(url) ?? 'en',
          })
        : Effect.fail(new DownloadFailed({ why }));
    },
    download: (url, { soundOnly }, progress) =>
      Effect.gen(function* () {
        state.asked.push(soundOnly ? `the sound of ${url}` : url);
        yield* progress(0.25);
        yield* progress(0.5);
        if (state.held !== null) yield* Deferred.await(state.held);
        yield* progress(1);
        const bytes = bytesOf(url);
        return { size: bytes.length, bytes: Stream.make(bytes) };
      }),
  });

export interface DownloaderKnobs {
  readonly failing: ReadonlyMap<string, string>;
  readonly languages: ReadonlyMap<string, string>;
  readonly held: Deferred.Deferred<void> | null;
  readonly asked: Array<string>;
}
