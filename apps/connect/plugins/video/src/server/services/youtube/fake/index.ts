import { type Duration, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Disk } from '../../disk/contract/index.ts';
import { EdgeFailed } from '../../programs/contract/index.ts';
import { YouTube } from '../contract/index.ts';

const idIn = (url: string) =>
  /([A-Za-z0-9_-]{11})(?:[?&#/]|$)/.exec(url)?.[1] ?? 'fake-video0';

export const FAKE_CONFIG = '~/.config/yt-dlp/config';

const FakeYouTube = Schema.Struct({
  installed: Schema.Boolean,
  cookies: Schema.Boolean,
  refuses: Schema.Boolean,
});

const refused = (url: string) =>
  new EdgeFailed({
    message: `yt-dlp could not download the video.\nERROR: [youtube] ${idIn(url)}: Sign in to confirm you're not a bot\nYouTube wants a signed-in browser: let yt-dlp use your browser's cookies from the video Plugin's Setup, then resume.`,
  });

export const fakeYouTube = (beat: Duration.Input, seconds: number) =>
  Fake.make({
    name: 'video.youtube',
    state: FakeYouTube,
    initial: { installed: true, cookies: false, refuses: false },
    controls: {
      SetInstalled: Fake.control(
        FakeYouTube,
        Schema.Struct({ installed: Schema.Boolean }),
        ({ installed }, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, installed })),
      ),
      SetCookies: Fake.control(
        FakeYouTube,
        Schema.Struct({ cookies: Schema.Boolean }),
        ({ cookies }, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, cookies })),
      ),
      SetRefuses: Fake.control(
        FakeYouTube,
        Schema.Struct({ refuses: Schema.Boolean }),
        ({ refuses }, state) =>
          SubscriptionRef.update(state, (now) => ({ ...now, refuses })),
      ),
    },
    layer: (state) =>
      Layer.effect(
        YouTube,
        Effect.gen(function* () {
          const disk = yield* Disk;
          const now = SubscriptionRef.get(state);
          return YouTube.of({
            ready: Effect.flatMap(
              Effect.andThen(Effect.sleep(beat), now),
              ({ installed }) =>
                installed ? Effect.void : Effect.fail(YouTube.missing),
            ),
            cookies: Effect.map(now, ({ cookies }) => ({
              configured: cookies,
              file: cookies ? FAKE_CONFIG : null,
              browsers: ['chrome', 'firefox', 'safari'],
            })),
            useCookies: () =>
              Effect.as(
                SubscriptionRef.update(state, (was) => ({
                  ...was,
                  cookies: true,
                })),
                FAKE_CONFIG,
              ),
            info: (url) =>
              Effect.as(Effect.sleep(beat), {
                id: idIn(url),
                title: `How rivers shape a valley (${idIn(url)})`,
                channel: 'The fake channel',
                duration: seconds,
                description:
                  'A video made up by the fake video Plugin. Sponsored by Acme VPN: use code RIVER.',
                chapters: [
                  { title: 'Rivers', start: 0, end: 20 },
                  { title: 'Glaciers', start: 20, end: seconds },
                ],
                live: false,
                thumbnails: [
                  `https://i.ytimg.com/vi/${idIn(url)}/hqdefault.jpg`,
                ],
                height: 720,
                format: '22',
                parts: [3_000_000, 1_000_000],
              }),
            download: ({ url, folder, progress }) =>
              Effect.gen(function* () {
                if ((yield* now).refuses) return yield* refused(url);
                const steps = 10;
                for (let at = 0; at <= steps; at++) {
                  yield* Effect.sleep(beat);
                  yield* progress(
                    at / steps,
                    at === 0
                      ? { what: 'picture', bytes: 3_000_000 }
                      : at === 8
                        ? { what: 'sound', bytes: 1_000_000 }
                        : null,
                  );
                }
                const file = `${folder}/original.mp4`;
                yield* disk.write(file, new Uint8Array(4_000_000));
                return file;
              }),
            thumbnail: (_, out) => disk.write(out, new Uint8Array(20_000)),
          });
        }),
      ),
  });
