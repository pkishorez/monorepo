import {
  type Detail,
  STEPS,
  type Video,
} from '@kestack/connect-plugin-video/api';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { Prefs, Watched } from '../../../../../logic/shared/index.ts';
import type { VideoScreenShape } from '../../../logic/shared/index.ts';

export type Data = InstanceOf<typeof VideoScreenShape>;

export const KEY = 'ada/default';
export const ID = 'seedDone001';

export const ORIGINS = { ada: 'https://ada.example' };

export const doneVideo = (patch: Partial<Video> = {}): Video => ({
  id: ID,
  url: `https://www.youtube.com/watch?v=${ID}`,
  title: 'A river valley, walked',
  channel: 'Walks',
  duration: 2530,
  strength: 'normal',
  state: 'done',
  waiting: null,
  steps: STEPS.map((step) => ({ step, state: 'done', progress: null })),
  latest: null,
  error: null,
  result: {
    duration: 1675,
    removed: { silence: 300, fillers: 200, ads: 255, fillerTalk: 100 },
    cuts: 4,
  },
  assets: {
    thumbnail: null,
    video: '/plugin-assets/ada/video/default/videos/seedDone001/short.mp4',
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

export const detail = (patch: Partial<Detail> = {}): Detail => ({
  id: ID,
  transcript: {
    full: [],
    trimmed: [
      { start: 0, end: 4, text: 'Welcome to the valley.' },
      { start: 4, end: 9, text: 'The river runs north from here.' },
      { start: 12, end: 20, text: 'We walk along its bank.' },
    ],
  },
  summary: {
    overview: 'A walk along a river, from its source to the sea.',
    points: [{ text: 'The river runs north.', at: 4, atOriginal: 6 }],
    chapters: [
      { title: 'The source', at: 0, atOriginal: 0 },
      { title: 'The bank', at: 12, atOriginal: 30 },
    ],
  },
  cuts: {
    kept: [],
    removed: [
      { start: 10, end: 12.5, kind: 'silence' },
      { start: 60, end: 120, kind: 'ad', reason: 'A sponsor read.' },
      { start: 200, end: 201, kind: 'fillers', reason: 'Um, uh.' },
      { start: 300, end: 330, kind: 'ad', reason: 'Another sponsor.' },
    ],
  },
  updatedAt: 1,
  ...patch,
});

const rows = <R>(value: ReadonlyArray<R> | null) =>
  value === null
    ? { value: { _tag: 'Pending' as const } }
    : {
        value: {
          _tag: 'Success' as const,
          value,
          fetching: false,
          placeholder: false,
          stale: false,
          at: 1,
        },
      };

export type Given = {
  readonly video?: Video | null;
  readonly detail?: Detail | null;
  readonly watched?: Watched | null | 'pending';
  readonly prefs?: Prefs | null;
  readonly block?: Data['props']['block'];
  readonly model?: Partial<Data['model']>;
};

export const dataWith = ({
  video = doneVideo(),
  detail: shown = detail(),
  watched = null,
  prefs = null,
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
      origins: ORIGINS,
      online: block !== 'Offline',
      savedAt: null,
    },
    data: {
      video: rows(video === null ? [] : [video]),
      detail: rows(shown === null ? [] : [shown]),
      watched: rows(
        watched === 'pending' ? null : watched === null ? [] : [watched],
      ),
      prefs: rows(prefs === null ? [] : [prefs]),
    },
  }) as unknown as Data;
