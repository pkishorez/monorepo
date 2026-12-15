import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';

import { ReadShots } from '../../../../../../replica/index.js';
import {
  sizes,
  withListed,
  type ShotEvent,
  type StoryShots,
} from '../../../../../../server/rpc/shots/contract/index.js';
import {
  isAddress,
  seenOf,
  shotKey,
  type Model,
  type ShotsShape,
} from './shared/index.js';

const without = (
  running: Model['running'],
  story: string,
  size: (typeof sizes)[number],
): Model['running'] =>
  running === null
    ? null
    : {
        ...running,
        waiting: running.waiting.filter((key) => key !== shotKey(story, size)),
      };

const listed = (
  running: Model['running'],
  stories: ReadonlyArray<StoryShots>,
  found: Extract<ShotEvent, { _tag: 'Listed' }>['stories'],
): Partial<Model> => {
  const before = new Map(stories.map((story) => [story.id, story]));
  const known = (story: (typeof found)[number]): StoryShots => ({
    runs: { mobile: null, desktop: null },
    pictures: { mobile: null, desktop: null },
    ...before.get(story.id),
    ...story,
  });
  const waiting = found.flatMap(({ id }) =>
    sizes.map((size) => shotKey(id, size)),
  );
  const again = found.map(known);
  return {
    stories: running?.story === null ? again : withListed(stories, again),
    running:
      running === null ? null : { ...running, of: waiting.length, waiting },
  };
};

const happened = (
  event: ShotEvent,
  running: Model['running'],
  stories: ReadonlyArray<StoryShots>,
): Partial<Model> => {
  if (event._tag === 'Listed') return listed(running, stories, event.stories);
  return {
    stories: stories.map((story) =>
      story.id === event.story
        ? {
            ...story,
            runs: { ...story.runs, [event.size]: event.run },
            pictures: {
              ...story.pictures,
              [event.size]: event._tag === 'Taken' ? event.picture : null,
            },
          }
        : story,
    ),
    running: without(running, event.story, event.size),
  };
};

const lookAgain = ({ root, branch, path }: Model) =>
  ReadShots.refresh({ root, branch, path });

export const init: InitOf<typeof ShotsShape> = (place) => ({
  model: {
    ...place,
    url: null,
    stories: null,
    size: 'mobile',
    asking: null,
    running: null,
    runProblem: null,
    opened: null,
    output: null,
  },
});

export const updates: UpdatesOf<typeof ShotsShape> = {
  Retried: (_, { model }) => ({ command: lookAgain(model) }),
  RunAsked: ({ story }, held) => {
    const { model } = held;
    const { url } = seenOf(held);
    if (model.running !== null) return {};
    if (url === null)
      return { model: { asking: { story, url: 'http://localhost:' } } };
    return {
      model: {
        running: { story, url, of: 0, waiting: [] },
        runProblem: null,
        output: null,
      },
    };
  },
  UrlAsked: (_, held) => ({
    model: {
      asking: { story: null, url: seenOf(held).url ?? 'http://localhost:' },
    },
  }),
  UrlTyped: ({ url }, { model }) =>
    model.asking === null
      ? {}
      : { model: { asking: { ...model.asking, url } } },
  UrlChosen: (_, { model }) =>
    model.asking === null || !isAddress(model.asking.url)
      ? {}
      : {
          model: {
            url: model.asking.url,
            asking: null,
            runProblem: null,
            running: { ...model.asking, of: 0, waiting: [] },
          },
        },
  UrlLeft: () => ({ model: { asking: null } }),
  Happened: ({ event }, held) => ({
    model: happened(event, held.model.running, seenOf(held).stories),
  }),
  RunEnded: (_, { model }) => ({
    model: { running: null },
    command: lookAgain(model),
  }),
  RunRefused: ({ problem }) => ({
    model: { running: null, runProblem: problem },
  }),
  Stopped: () => ({ model: { running: null } }),
  SizeChosen: ({ size }) => ({ model: { size, opened: null } }),
  PictureOpened: ({ story }) => ({ model: { opened: story } }),
  OutputChosen: ({ story }) => ({ model: { output: story } }),
  Left: () => ({ emit: { _tag: 'Left' } }),
};
