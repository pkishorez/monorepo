import { Effect, Layer } from 'effect';
import type {
  Found,
  Step,
  VideoFacts,
} from '../../../rpc/library/contract/index.ts';
import { Files } from '../../files/contract/index.ts';
import { StepFailed, Steps } from '../contract/index.ts';
import type { Progress } from '../contract/index.ts';
import { Editor } from '../services/editor/contract/index.ts';
import { Media } from '../services/media/contract/index.ts';
import { Speech } from '../services/speech/contract/index.ts';
import { Youtube } from '../services/youtube/contract/index.ts';
import { cutsAt } from './edit/cuts.ts';
import { plan } from './edit/plan.ts';
import { sentences, soundsEnglish } from './edit/words.ts';
import { languageProblem } from './language.ts';
import { Cuts, FoundCuts, Summary, Words } from './notes.ts';

const WORTH_CUTTING = 0.03;
const WORDS_A_MINUTE = 20;
const SOUND_SHARE = 0.1;

const failed = (why: string) => new StepFailed({ why });

const orFail = <A>(note: Effect.Effect<A | null>, why: string) =>
  Effect.flatMap(note, (found) =>
    found === null ? Effect.fail(failed(why)) : Effect.succeed(found),
  );

export const stepsLayer = Layer.effect(Steps)(
  Effect.gen(function* () {
    const files = yield* Files;
    const youtube = yield* Youtube;
    const media = yield* Media;
    const speech = yield* Speech;
    const editor = yield* Editor;

    const readWords = ({ videoId }: VideoFacts) =>
      files.readNote(files.path(videoId, 'words.json'), Words);

    const readTold = (video: VideoFacts) =>
      Effect.map(
        orFail(readWords(video), 'The transcript of this video is gone'),
        ({ words }) => ({
          title: video.title ?? '',
          channel: video.channel ?? '',
          sentences: sentences(words),
        }),
      );

    const findOriginal = ({ original }: VideoFacts) =>
      original === null
        ? Effect.fail(failed('This video is not downloaded yet'))
        : Effect.succeed(files.onDisk(original.path));

    const fromCaptions = (video: VideoFacts, folder: string) =>
      Effect.gen(function* () {
        const words = yield* youtube
          .captions(video.youtubeId, folder)
          .pipe(
            Effect.catchTag('YoutubeFailed', ({ why }) =>
              Effect.as(Effect.logWarning('No captions', why), []),
            ),
          );
        const minutes = (video.seconds ?? 0) / 60;
        return words.length > 0 && words.length >= minutes * WORDS_A_MINUTE
          ? words
          : null;
      });

    const fromSpeech = (
      video: VideoFacts,
      folder: string,
      progress: Progress,
    ) =>
      Effect.gen(function* () {
        const problem = languageProblem(video.language);
        if (problem !== null) return yield* failed(problem);
        const file = yield* findOriginal(video);
        const probe = yield* media.probe(file);
        if (!probe.hasSound)
          return yield* failed(
            'This video has no sound, so there is nothing to listen to',
          );
        const sound = `${folder}/sound.s16`;
        const levels = yield* media.sound(
          { file, probe, out: sound },
          (fraction) => progress(fraction * SOUND_SHARE),
        );
        const words = yield* speech.hear(
          { file: sound, levels },
          {
            getting: (fraction) => progress(fraction, 'SpeechModel'),
            hearing: (fraction) =>
              progress(SOUND_SHARE + (1 - SOUND_SHARE) * fraction),
          },
        );
        if (words.length === 0)
          return yield* failed('Nobody speaks in this video');
        if (!soundsEnglish(words))
          return yield* failed(
            'This video does not sound like English, and only English can be listened to for now',
          );
        return words;
      });

    const listen = (video: VideoFacts, folder: string, progress: Progress) =>
      Effect.gen(function* () {
        const captions =
          video.settings.shorten === 'None'
            ? yield* fromCaptions(video, folder)
            : null;
        const words = captions ?? (yield* fromSpeech(video, folder, progress));
        yield* files.writeNote(files.path(video.videoId, 'words.json'), {
          words,
        });
        return {
          transcript: captions === null ? 'Speech' : 'Captions',
        } as const;
      });

    const cut = (video: VideoFacts, folder: string, progress: Progress) =>
      Effect.gen(function* () {
        const { videoId, settings } = video;
        const { shorten } = settings;
        if (shorten === 'None') {
          yield* files.removeShorts(videoId, shorten);
          return { short: null };
        }
        const file = yield* findOriginal(video);
        const { sentences: all } = yield* readTold(video);
        const { words } = yield* orFail(
          readWords(video),
          'The transcript of this video is gone',
        );
        const found =
          shorten === 'Fillers'
            ? { cuts: [] }
            : yield* orFail(
                files.readNote(
                  files.path(videoId, 'found-cuts.json'),
                  FoundCuts,
                ),
                'What Claude found to cut is gone',
              );
        const probe = yield* media.probe(file);
        const levels = yield* media.sound({ file, probe, out: null }, (part) =>
          progress(part * SOUND_SHARE),
        );
        const pictureEnd =
          probe.videoStart + (probe.videoDuration ?? probe.duration);
        const duration = Math.min(probe.duration, pictureEnd);
        const made = plan({
          words: words.filter(({ start }) => start < duration),
          sentences: all,
          cuts: cutsAt(found.cuts, shorten),
          levels,
          choice: shorten,
          duration,
          fps: probe.fps,
          origin: probe.videoStart,
        });
        if (made.kept.length === 0)
          return yield* failed(
            'Shortened this much, nothing of the video would be left',
          );
        const isWorthIt = duration - made.length >= duration * WORTH_CUTTING;
        const removed = isWorthIt ? made.removed : [];
        const short = isWorthIt
          ? yield* Effect.gen(function* () {
              const path = files.path(videoId, `short-${shorten}.mp4`);
              const rendered = yield* media.cut(
                { file, probe, plan: made, folder },
                (part) => progress(SOUND_SHARE + (1 - SOUND_SHARE) * part),
              );
              const { size } = yield* files.keep(rendered.file, path);
              return { path, size, seconds: rendered.seconds };
            })
          : null;
        yield* files.writeNote(files.path(videoId, `cuts-${shorten}.json`), {
          cuts: removed.map(({ start, end, kind, reason, text }) => ({
            start,
            end,
            kind,
            reason: reason ?? null,
            text: text ?? null,
          })),
        });
        yield* files.removeShorts(videoId, shorten);
        return { short: { shorten, cuts: removed.length, file: short } };
      });

    const summarise = (video: VideoFacts, progress: Progress) =>
      Effect.gen(function* () {
        const told = yield* readTold(video);
        const { overview, points, chapters } = yield* editor.summarise(
          told,
          progress,
        );
        const at = (sentence: number) =>
          told.sentences[sentence - 1]?.start ?? 0;
        yield* files.writeNote(files.path(video.videoId, 'summary.json'), {
          overview,
          points: points.map(({ text, sentence }) => ({
            text,
            at: at(sentence),
          })),
          chapters: chapters
            .map(({ title, sentence }) => ({ text: title, at: at(sentence) }))
            .sort((one, other) => one.at - other.at),
        });
        return { summary: true };
      });

    const describe = ({ videoId, youtubeId }: VideoFacts, folder: string) =>
      Effect.gen(function* () {
        const { picture, ...described } = yield* youtube.describe(
          youtubeId,
          folder,
        );
        const path = files.path(videoId, 'picture.jpg');
        if (picture !== null) yield* files.keep(picture, path);
        return { ...described, picture: picture === null ? null : path };
      });

    const download = (video: VideoFacts, folder: string, progress: Progress) =>
      Effect.gen(function* () {
        const path = files.path(video.videoId, 'original.mp4');
        const known = yield* files.readSize(path);
        const size =
          known ??
          (yield* files.keep(
            yield* youtube.download(video.youtubeId, folder, progress),
            path,
          )).size;
        const { duration } = yield* media.probe(files.onDisk(path));
        return { original: { path, size, seconds: duration } };
      });

    const findCuts = (video: VideoFacts, progress: Progress) =>
      Effect.gen(function* () {
        const cuts = yield* editor.findCuts(yield* readTold(video), progress);
        yield* files.writeNote(files.path(video.videoId, 'found-cuts.json'), {
          cuts,
        });
        return { cutsFound: true };
      });

    const run = (step: Step, video: VideoFacts, progress: Progress) =>
      Effect.scoped(
        Effect.gen(function* () {
          const folder = yield* files.workFolder(video.videoId);
          switch (step) {
            case 'Describe':
              return yield* describe(video, folder);
            case 'Download':
              return yield* download(video, folder, progress);
            case 'Listen':
              return yield* listen(video, folder, progress);
            case 'FindCuts':
              return yield* findCuts(video, progress);
            case 'Cut':
              return yield* cut(video, folder, progress);
            case 'Summarise':
              return yield* summarise(video, progress);
          }
        }).pipe(Effect.map((found): Partial<Found> => found)),
      );

    return {
      run: (step, video, progress) =>
        Effect.mapError(run(step, video, progress), (error) =>
          error._tag === 'ToolGone' ? error : failed(error.why),
        ),
      notes: (video) =>
        Effect.gen(function* () {
          const words = yield* readWords(video);
          const cuts =
            video.short === null
              ? null
              : yield* files.readNote(
                  files.path(video.videoId, `cuts-${video.short.shorten}.json`),
                  Cuts,
                );
          return {
            version: video.notes,
            transcript: sentences(words?.words ?? []).map(
              ({ start, end, text }) => ({ start, end, text }),
            ),
            cuts: cuts?.cuts ?? [],
            summary: yield* files.readNote(
              files.path(video.videoId, 'summary.json'),
              Summary,
            ),
          };
        }),
    };
  }),
);
