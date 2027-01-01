import { Schema } from 'effect';
import { NoteNow } from '@kestack/plugin-voice';

export const TalkId = Schema.String.annotate({
  examples: ['a-talk', 'another-talk'],
});

export const Talk = Schema.Struct({
  talkId: TalkId,
  title: Schema.String,
  computerId: Schema.String,
  chatId: Schema.NullOr(Schema.String),
}).annotate({
  examples: [
    {
      talkId: 'a-talk',
      title: 'New chat',
      computerId: 'ada-macbook',
      chatId: null,
    },
    {
      talkId: 'another-talk',
      title: 'My todos',
      computerId: 'ada-macbook',
      chatId: 'a-chat',
    },
  ],
});

export type Talk = typeof Talk.Type;

const ms = NoteNow.fields.ms.annotate({ examples: [0, 90] });

const wave = NoteNow.fields.wave.annotate({
  examples: [{ from: 0, peaks: [0.2] }],
});

export const Heard = Schema.Struct({ talkId: TalkId, ms, wave });

export const TalkNow = Schema.Struct({
  ...Talk.fields,
  ms,
  wave,
  isDropped: Schema.Boolean,
});

export type TalkNow = typeof TalkNow.Type;

type Now = TalkNow | null;

export const began = (talk: Talk): TalkNow => ({
  ...talk,
  ms: 0,
  wave: { from: 0, peaks: [] },
  isDropped: false,
});

export const heard = (now: Now, { talkId, ms, wave }: typeof Heard.Type): Now =>
  now?.talkId === talkId ? { ...now, ms, wave } : now;

export const left = (now: Now, talkId: string): Now =>
  now?.talkId === talkId ? null : now;

export const lostTo = (now: Now, talkId: string) => {
  if (now === null) return null;
  if (now.talkId !== talkId) return 'Taken';
  return now.isDropped ? 'Dropped' : null;
};
