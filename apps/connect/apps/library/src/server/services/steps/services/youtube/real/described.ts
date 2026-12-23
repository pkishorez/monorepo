import { Option, Schema } from 'effect';
import type { Described } from '../contract/index.ts';

const Info = Schema.Struct({
  title: Schema.String,
  channel: Schema.optional(Schema.NullOr(Schema.String)),
  uploader: Schema.optional(Schema.NullOr(Schema.String)),
  duration: Schema.optional(Schema.NullOr(Schema.Finite)),
  language: Schema.optional(Schema.NullOr(Schema.String)),
  live_status: Schema.optional(Schema.NullOr(Schema.String)),
});

const NOT_YET = {
  is_live: 'This video is still live. Add it once it has ended.',
  is_upcoming: 'This video has not started yet. Add it once it has ended.',
  post_live:
    'This live video has just ended, and YouTube is not done with it. Retry later.',
};

const isNotYet = (status: string): status is keyof typeof NOT_YET =>
  status in NOT_YET;

const named = (...names: ReadonlyArray<string | null | undefined>) =>
  names.map((name) => name?.trim() ?? '').find((name) => name !== '');

export const describedIn = (
  json: unknown,
): Omit<Described, 'picture'> | { readonly why: string } => {
  const info = Option.getOrNull(Schema.decodeUnknownOption(Info)(json));
  if (info === null) return { why: 'YouTube said nothing about this video' };
  const status = info.live_status ?? '';
  if (isNotYet(status)) return { why: NOT_YET[status] };
  return {
    title: named(info.title) ?? 'Untitled',
    channel: named(info.channel, info.uploader) ?? 'Unknown channel',
    seconds: info.duration ?? null,
    language: named(info.language) ?? null,
  };
};
