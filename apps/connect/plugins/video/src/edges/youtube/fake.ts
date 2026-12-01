import { type Duration, Effect, Layer } from 'effect';
import { Disk } from '../disk/contract.ts';
import { FAKE_SECONDS, paceOf } from '../script.ts';
import { YouTube } from './contract.ts';

const idIn = (url: string) =>
  /([A-Za-z0-9_-]{11})(?:[?&#/]|$)/.exec(url)?.[1] ?? 'fake-video0';

export const fakeYouTube = (beat: Duration.Input) =>
  Layer.effect(
    YouTube,
    Effect.gen(function* () {
      const disk = yield* Disk;
      return YouTube.of({
        info: (url) =>
          Effect.as(Effect.sleep(paceOf(beat, url)), {
            id: idIn(url),
            title: `How rivers shape a valley (${idIn(url)})`,
            channel: 'The fake channel',
            duration: FAKE_SECONDS,
            description:
              'A video made up by the fake video Plugin. Sponsored by Acme VPN: use code RIVER.',
            chapters: [
              { title: 'Rivers', start: 0, end: 20 },
              { title: 'Glaciers', start: 20, end: FAKE_SECONDS },
            ],
            live: false,
            thumbnails: [`https://i.ytimg.com/vi/${idIn(url)}/hqdefault.jpg`],
            height: 720,
            format: '22',
            parts: [3_000_000, 1_000_000],
          }),
        download: ({ url, folder, progress }) =>
          Effect.gen(function* () {
            const steps = 10;
            for (let at = 0; at <= steps; at++) {
              yield* Effect.sleep(paceOf(beat, url));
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
  );
