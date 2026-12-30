import { Effect } from 'effect';
import { gated } from '../../../shared/index.ts';
import { Youtube, YoutubeFailed } from '../contract/index.ts';
import type { CaptionWord } from '../contract/index.ts';
import { beePicture } from './picture.ts';

const failed = (why: string) => new YoutubeFailed({ why });

export const youtube = ({
  language = 'en',
  captions = [],
}: {
  readonly language?: string | null;
  readonly captions?: ReadonlyArray<CaptionWord>;
} = {}) =>
  gated({
    name: 'youtube',
    service: Youtube,
    make: (pass, write) => ({
      describe: (_, folder) =>
        Effect.gen(function* () {
          yield* pass('describe', failed);
          const picture = `${folder}/picture.jpg`;
          yield* write(picture, beePicture);
          return {
            title: 'Keeping bees',
            channel: 'The Bee Channel',
            seconds: 40,
            language,
            picture,
          };
        }),
      download: (_, folder, progress) =>
        Effect.gen(function* () {
          yield* progress(0.5);
          yield* pass('download', failed);
          const file = `${folder}/video.mp4`;
          yield* write(file, 'the original video');
          yield* progress(1);
          return file;
        }),
      captions: () => Effect.as(pass('captions', failed), captions),
    }),
  });
