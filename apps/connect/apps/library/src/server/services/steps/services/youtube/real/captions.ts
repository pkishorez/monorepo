import { Option, Schema } from 'effect';
import type { CaptionWord } from '../contract/index.ts';

const Tracks = Schema.Record(Schema.String, Schema.Unknown);

const Info = Schema.Struct({
  language: Schema.optional(Schema.NullOr(Schema.String)),
  subtitles: Schema.optional(Schema.NullOr(Tracks)),
  automatic_captions: Schema.optional(Schema.NullOr(Tracks)),
});

const Events = Schema.Struct({
  events: Schema.Array(
    Schema.Struct({
      tStartMs: Schema.optional(Schema.Finite),
      dDurationMs: Schema.optional(Schema.Finite),
      segs: Schema.optional(
        Schema.Array(
          Schema.Struct({
            utf8: Schema.optional(Schema.String),
            tOffsetMs: Schema.optional(Schema.Finite),
          }),
        ),
      ),
    }),
  ),
});

const PLAIN_TRACK = /^[A-Za-z0-9-]+$/;
const SPOKEN = '-orig';
const NOT_SPOKEN = /\[[^\]]*\]|♪+|>>/g;
const LONGEST_WORD = 1;

const spokenIn = (
  language: string | null | undefined,
  heard: ReadonlyArray<string>,
) =>
  language ??
  heard.find((track) => track.endsWith(SPOKEN))?.slice(0, -SPOKEN.length) ??
  (heard.length === 1 ? heard[0] : undefined);

export const captionTrack = (json: unknown): string | null => {
  const info = Option.getOrNull(Schema.decodeUnknownOption(Info)(json));
  if (info === null) return null;
  const written = Object.keys(info.subtitles ?? {});
  const heard = Object.keys(info.automatic_captions ?? {});
  const spoken = spokenIn(info.language, heard);
  if (spoken === undefined) return null;
  const [base = spoken] = spoken.split('-');
  const track =
    written.find((one) => one === spoken) ??
    written.find((one) => one.split('-')[0] === base) ??
    heard.find((one) => one === `${spoken}${SPOKEN}`) ??
    heard.find((one) => one === spoken || one === base);
  return track !== undefined && PLAIN_TRACK.test(track) ? track : null;
};

export const captionWords = (json: unknown): ReadonlyArray<CaptionWord> => {
  const found = Option.getOrNull(Schema.decodeUnknownOption(Events)(json));
  if (found === null) return [];
  const spoken = found.events.flatMap(
    ({ tStartMs = 0, dDurationMs = 0, segs = [] }) => {
      const timed = segs.flatMap(({ utf8 = '', tOffsetMs }) => {
        const texts = utf8
          .replace(NOT_SPOKEN, ' ')
          .split(/\s+/)
          .filter((text) => text !== '');
        return texts.map((text, at) => ({
          text,
          offset: at === 0 ? tOffsetMs : undefined,
        }));
      });
      const share = dDurationMs / Math.max(1, timed.length);
      let before = -share;
      return timed.map(({ text, offset }) => {
        before = offset ?? before + share;
        return { text, start: (tStartMs + before) / 1000 };
      });
    },
  );
  const inOrder = spoken.sort((one, other) => one.start - other.start);
  return inOrder.map(({ text, start }, at) => ({
    text,
    start,
    end: Math.max(
      start,
      Math.min(
        start + LONGEST_WORD,
        inOrder[at + 1]?.start ?? start + LONGEST_WORD,
      ),
    ),
  }));
};
