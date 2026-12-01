import { STEPS, type Video } from '@kestack/connect-plugin-video/api';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { Watched } from '../../../logic/shared/index.ts';
import type { VideoScreenShape } from '../logic/shared/index.ts';

export type Data = InstanceOf<typeof VideoScreenShape>;

export const KEY = 'ada/default';
export const ID = 'riverValley';

export const videoWith = (patch: Partial<Video> = {}): Video => ({
  id: ID,
  url: `https://www.youtube.com/watch?v=${ID}`,
  title: 'A river valley, walked',
  channel: 'Walks',
  duration: 2530,
  strength: 'normal',
  state: 'running',
  waiting: null,
  steps: STEPS.map((step, n) => ({
    step,
    state: n < 3 ? 'done' : n === 3 ? 'running' : 'pending',
    progress: n === 3 ? 0.42 : null,
  })),
  latest: 'Transcribing 12:03 of 42:10',
  error: null,
  result: null,
  assets: {
    thumbnail: null,
    video: null,
    original: null,
    transcript: null,
    transcriptFull: null,
    summary: null,
  },
  bytes: 0,
  createdAt: 1,
  updatedAt: 1,
  ...patch,
});

const rows = <R>(value: ReadonlyArray<R> | null) =>
  value === null
    ? { value: { _tag: 'Pending' as const } }
    : { value: { _tag: 'Success' as const, value } };

export type Given = {
  readonly video?: Video | null | 'pending';
  readonly watched?: Watched | null;
  readonly block?: Data['props']['block'];
  readonly model?: Partial<Data['model']>;
};

export const dataWith = ({
  video = videoWith(),
  watched = null,
  block = null,
  model = {},
}: Given = {}): Data =>
  ({
    _tag: 'VideoScreen',
    model: {
      key: KEY,
      id: ID,
      tab: null,
      filter: null,
      playing: null,
      sheet: 'none',
      busy: null,
      problem: null,
      ...model,
    },
    props: {
      computerName: 'Ada-MacBook',
      name: 'default',
      block,
      status: { _tag: 'Ready' },
      origins: {},
      online: block !== 'Offline',
      savedAt: null,
    },
    data: {
      video: rows(video === 'pending' ? null : video === null ? [] : [video]),
      detail: rows([]),
      watched: rows(watched === null ? [] : [watched]),
      prefs: rows([]),
    },
  }) as unknown as Data;
