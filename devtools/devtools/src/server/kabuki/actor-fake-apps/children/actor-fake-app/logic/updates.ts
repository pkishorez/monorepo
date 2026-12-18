import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';

import type { FakeAppShape } from './shared/index.js';

type Model = InstanceOf<typeof FakeAppShape>['model'];
type Shot = Model['stories'][number]['mobile'];

const ABSENT = { _tag: 'Absent' } as const;

const pictured = (shot: Shot | undefined) =>
  shot?._tag === 'Taken'
    ? { file: shot.file, at: shot.at }
    : shot?._tag === 'Waiting'
      ? shot.before
      : null;

const waiting = (shot: Shot | undefined): Shot => ({
  _tag: 'Waiting',
  before: pictured(shot),
});

const settled = (shot: Shot): Shot => {
  if (shot._tag !== 'Waiting') return shot;
  return shot.before === null ? ABSENT : { _tag: 'Taken', ...shot.before };
};

export const init: InitOf<typeof FakeAppShape> = (running) => ({
  model: { ...running, stories: [], refused: null },
  state: { _tag: 'Resting' },
});

export const updates: UpdatesOf<typeof FakeAppShape> = {
  Listed: ({ stories, sizes, all }, { model }) => {
    const listed = stories.map((story) => {
      const before = model.stories.find(({ id }) => id === story.id);
      return {
        ...story,
        mobile: sizes.includes('mobile')
          ? waiting(before?.mobile)
          : (before?.mobile ?? ABSENT),
        desktop: sizes.includes('desktop')
          ? waiting(before?.desktop)
          : (before?.desktop ?? ABSENT),
      };
    });
    if (all) return { model: { stories: listed, refused: null } };
    const kept = model.stories.map(
      (story) => listed.find(({ id }) => id === story.id) ?? story,
    );
    const added = listed.filter(
      ({ id }) => !model.stories.some((story) => story.id === id),
    );
    return { model: { stories: [...kept, ...added], refused: null } };
  },
  NotListed: ({ reason }, { model }) =>
    model.stories.length === 0 ? { model: { refused: reason } } : {},
  Pictured: ({ story, size, shot }, { model }) => ({
    model: {
      stories: model.stories.map((one) =>
        one.id === story ? { ...one, [size]: shot } : one,
      ),
    },
  }),
};

const ended = ({ stories }: Model, refused: string | null) => ({
  state: { _tag: 'Resting' as const },
  model: {
    refused,
    stories: stories.map((story) => ({
      ...story,
      mobile: settled(story.mobile),
      desktop: settled(story.desktop),
    })),
  },
});

export const resting: UpdatesOf<typeof FakeAppShape, 'Resting'> = {
  Asked: ({ story, alone }) => ({ state: { _tag: 'Taking', story, alone } }),
  EndAsked: (_, { model }) => ended(model, null),
  Left: (_, { model }) => ended(model, model.refused),
};

export const taking: UpdatesOf<typeof FakeAppShape, 'Taking'> = {
  EndAsked: (_, { model }) => ended(model, null),
  Ended: ({ refused }, { model }) => ended(model, refused),
};
