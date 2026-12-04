import { VideoNotFound } from '../../../contract/index.ts';
import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { initialSetup, type LibraryShape } from './shared/index.ts';

type Model = InstanceOf<typeof LibraryShape>['model'];

export const init: InitOf<typeof LibraryShape> = () => ({
  state: { _tag: 'Opening' },
  model: {
    setup: initialSetup,
    asked: { retry: 0, cookies: 0, browser: null },
    cookies: { n: 0, refused: null },
    clips: [],
    removing: [],
  },
});

const withAsker = (clips: Model['clips'], key: string) =>
  clips.some((clip) => clip.key === key)
    ? clips.map((clip) =>
        clip.key === key ? { ...clip, askers: clip.askers + 1 } : clip,
      )
    : [...clips, { key, askers: 1, outcome: null }];

const withoutAsker = (clips: Model['clips'], key: string) =>
  clips.flatMap((clip) =>
    clip.key !== key
      ? [clip]
      : clip.askers > 1
        ? [{ ...clip, askers: clip.askers - 1 }]
        : [],
  );

export const updates: UpdatesOf<typeof LibraryShape> = {
  SetupChanged: ({ setup, cookies }) => ({ model: { setup, cookies } }),
  RetryAsked: (_, { model }) => ({
    model: { asked: { ...model.asked, retry: model.asked.retry + 1 } },
  }),
  CookiesAsked: ({ browser }, { model }) => ({
    model: {
      asked: { ...model.asked, cookies: model.asked.cookies + 1, browser },
    },
  }),
  ClipAsked: ({ key }, { model }) => ({
    model: { clips: withAsker(model.clips, key) },
  }),
  ClipMade: ({ key, outcome }, { model }) => ({
    model: {
      clips: model.clips.map((clip) =>
        clip.key === key ? { ...clip, outcome } : clip,
      ),
    },
  }),
  ClipTaken: ({ key }, { model }) => ({
    model: { clips: withoutAsker(model.clips, key) },
  }),
  Deleted: ({ id }, { model }) => ({
    model: {
      removing: model.removing.includes(id)
        ? model.removing
        : [...model.removing, id],
      clips: model.clips.map((clip) =>
        clip.key.startsWith(`${id}/`)
          ? {
              ...clip,
              outcome: { _tag: 'Refused', error: new VideoNotFound({ id }) },
            }
          : clip,
      ),
    },
  }),
  FilesRemoved: ({ id }, { model }) => ({
    model: { removing: model.removing.filter((each) => each !== id) },
  }),
};

export const openingUpdates: UpdatesOf<typeof LibraryShape, 'Opening'> = {
  Opened: () => ({ state: { _tag: 'Open' } }),
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};
