import { Clock, Effect } from 'effect';
import type { Range } from '../../../../../../../../../../../contract/index.ts';
import { Disk } from '../../../../../../../../../../services/disk/contract/index.ts';
import { Media } from '../../../../../../../../../../services/media/contract/index.ts';
import {
  type HeardWord,
  type Recognizer,
  Speech,
} from '../../../../../../../../../../services/speech/contract/index.ts';
import {
  type Info,
  YouTube,
} from '../../../../../../../../../../services/youtube/contract/index.ts';
import { pieces, quietest, toFloat } from '../edit/audio.ts';
import type { Word } from '../edit/words.ts';
import { count, length, shorten, size, stamp, took } from '../text/format.ts';
import { fail, filesOf, type Job, readJson, since, writeJson } from './job.ts';

export const info = (job: Job) =>
  Effect.gen(function* () {
    const youtube = yield* YouTube;
    const details = yield* youtube.info(job.url);
    if (details.live)
      return yield* fail(
        `${job.id} is live or has not started yet. Resume it once the stream has ended.`,
      );
    const files = filesOf(job.id);
    yield* writeJson(files.info, details);
    yield* job.update({
      title: details.title,
      channel: details.channel,
      duration: details.duration,
    });
    yield* keepThumbnail(job, details.thumbnails);
    const chapters = details.chapters.length;
    yield* job.say(
      `"${details.title}", ${length(details.duration)}, ${chapters === 0 ? 'no' : count(chapters)} chapter${chapters === 1 ? '' : 's'}`,
    );
  });

const keepThumbnail = (job: Job, candidates: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const youtube = yield* YouTube;
    const files = filesOf(job.id);
    let why = 'YouTube named none';
    for (const url of candidates) {
      const out = files.thumbnail(extensionOf(url));
      const kept = yield* youtube.thumbnail(url, out).pipe(
        Effect.as(true),
        Effect.catch((error) =>
          Effect.sync(() => {
            why = error.message;
            return false;
          }),
        ),
      );
      if (kept)
        return yield* job.update({ assets: { thumbnail: job.ref(out) } });
    }
    yield* job.say(`warning: no thumbnail: ${why}`);
  });

const extensionOf = (url: string) =>
  /\.(jpe?g|png|webp)(?:[?#]|$)/i.exec(url)?.[1]?.toLowerCase() ?? 'jpg';

export const download = (job: Job) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const youtube = yield* YouTube;
    const files = filesOf(job.id);
    const details = yield* readJson<Info>(files.info);
    const sizes = details.parts.filter((p): p is number => p !== null);
    yield* job.say(
      [
        details.height === null ? null : `${details.height}p`,
        sizes.length === details.parts.length && sizes.length > 0
          ? size(sizes.reduce((a, b) => a + b, 0))
          : null,
      ]
        .filter((part) => part !== null)
        .join(', ') || 'starting',
    );
    const started = yield* Clock.currentTimeMillis;
    const file = yield* youtube.download({
      url: job.url,
      format: details.format,
      parts: details.parts,
      folder: files.download,
      progress: (fraction, part) =>
        part === null
          ? job.progress(fraction)
          : job.progress(
              fraction,
              `${part.what}${part.bytes === null ? '' : `: ${size(part.bytes)}`}`,
            ),
    });
    yield* disk.move(file, files.original);
    yield* disk.remove(files.download);
    yield* job.update({ assets: { original: job.ref(files.original) } });
    yield* job.progress(1, `done in ${took(yield* since(started))}`);
  });

export const audio = (job: Job) =>
  Effect.gen(function* () {
    const media = yield* Media;
    const files = filesOf(job.id);
    const found = yield* media.audio({
      original: files.original,
      out: files.audio,
      progress: (fraction) => job.progress(fraction),
    });
    yield* writeJson(files.silences, found);
    yield* job.say(
      `sound ready for listening, ${count(found.length)} pause${found.length === 1 ? '' : 's'} found`,
    );
  });

interface Piece {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  readonly words: ReadonlyArray<Word>;
}

const samplesOf = (bytes: Uint8Array) =>
  bytes.byteOffset % 2 === 0
    ? new Int16Array(
        bytes.buffer,
        bytes.byteOffset,
        Math.floor(bytes.byteLength / 2),
      )
    : new Int16Array(bytes.slice().buffer, 0, Math.floor(bytes.byteLength / 2));

const close = (a: number, b: number) => Math.abs(a - b) < 1e-6;

const heardBefore = (file: string, start: number, end: number) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    if (!(yield* disk.exists(file))) return null;
    const piece = yield* readJson<Piece>(file).pipe(
      Effect.orElseSucceed(() => null),
    );
    return piece !== null && close(piece.start, start) && close(piece.end, end)
      ? piece
      : null;
  });

const wordsAt = (
  words: ReadonlyArray<HeardWord>,
  start: number,
  end: number,
): ReadonlyArray<Word> => {
  const at = (time: number) => Math.min(end, Math.max(start, start + time));
  return words
    .filter((word) => word.text.trim() !== '')
    .map((word) => ({
      text: word.text.trim(),
      start: at(word.start),
      end: at(word.end),
    }));
};

export const transcribe = (job: Job) =>
  Effect.gen(function* () {
    const disk = yield* Disk;
    const media = yield* Media;
    const speech = yield* Speech;
    const files = filesOf(job.id);
    const started = yield* Clock.currentTimeMillis;
    const original = yield* media.probe(files.original);
    const offset = original.audioStart;
    const samples = samplesOf(yield* disk.read(files.audio));
    const duration = samples.length / Media.AUDIO_RATE;
    const silences = yield* readJson<ReadonlyArray<Range>>(files.silences);
    const cuts = pieces(
      duration,
      silences.map((s) => ({ start: s.start - offset, end: s.end - offset })),
      (from, to) => quietest(samples, Media.AUDIO_RATE, from, to),
    );
    let listener: Recognizer | null = null;
    const words: Array<Word> = [];
    for (const [index, cut] of cuts.entries()) {
      const file = `${files.pieces}/${String(index + 1).padStart(5, '0')}.json`;
      const start = cut.start + offset;
      const end = cut.end + offset;
      let piece = yield* heardBefore(file, start, end);
      if (piece === null) {
        listener ??= yield* speech.load;
        const heard = yield* listener.hear(
          toFloat(
            samples.subarray(
              Math.round(cut.start * Media.AUDIO_RATE),
              Math.round(cut.end * Media.AUDIO_RATE),
            ),
          ),
        );
        piece = {
          start,
          end,
          text: heard.text,
          words: wordsAt(heard.words, start, end),
        };
        yield* writeJson(file, piece);
        const text = piece.text.trim();
        yield* text === ''
          ? job.progress(cut.end / duration)
          : job.progress(
              cut.end / duration,
              `[${stamp(start)}] ${shorten(text)}`,
            );
      }
      words.push(...piece.words);
    }
    yield* writeJson(files.words, words);
    yield* job.say(
      `${count(words.length)} words in ${took(yield* since(started))}`,
    );
  }).pipe(Effect.scoped);
