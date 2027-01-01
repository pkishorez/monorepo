import { type Line, readLine } from './line.ts';
import { besides, pathTo, type Placed } from './topic.ts';

export type Place = 'inside' | 'back' | 'open' | 'whole';

export interface Moment {
  readonly topic: Placed;
  readonly place: Place;
  readonly line: Line;
}

const said = (
  topic: Placed,
  place: Place,
  line: string | undefined,
): readonly Moment[] =>
  line === undefined ? [] : [{ topic, place, line: readLine(line) }];

const about = (placed: Placed): readonly Moment[] => [
  ...placed.topic.inside.flatMap((line) => said(placed, 'inside', line)),
  ...said(placed, 'back', placed.topic.back),
  ...said(placed, 'open', placed.topic.open),
];

const withTopics = (placed: Placed): readonly Moment[] => [
  ...about(placed),
  ...placed.topics.flatMap(withTopics),
];

export const mainStory = (root: Placed, end: string): readonly Moment[] => [
  ...withTopics(root),
  ...said(root, 'whole', end),
];

export const storyStartingAt = (
  root: Placed,
  end: string,
  topic: Placed,
): readonly Moment[] => {
  const main = mainStory(root, end);
  const { above } = topic;
  if (!topic.isDeeper || !above)
    return main.slice(main.findIndex((moment) => moment.topic === topic));
  const told = main.findLastIndex(
    ({ topic: one, place }) => one === above && place === 'inside',
  );
  return [
    ...above.deeper.slice(above.deeper.indexOf(topic)).flatMap(about),
    ...main.slice(told + 1),
  ];
};

export const cuesReached = (
  story: readonly Moment[],
  at: number,
  word: number,
  topic: Placed,
): ReadonlySet<string> => {
  const now = story[at];
  const isInside = now?.topic === topic && now.place === 'inside';
  return new Set(
    topic.topic.inside.flatMap((written) => {
      const { says, cues } = readLine(written);
      const spoken = story.findIndex(({ line }) => line.says === says);
      const upTo =
        !isInside || (spoken >= 0 && spoken < at)
          ? Infinity
          : spoken === at
            ? word
            : -1;
      return [...cues].filter(([, on]) => on <= upTo).map(([cue]) => cue);
    }),
  );
};

export const shareTold = (
  story: readonly Moment[],
  at: number,
  word: number,
): number => {
  const now = story[at];
  let told = 0;
  let all = 0;
  story.forEach(({ topic, line: { words } }, i) => {
    if (topic !== now?.topic || now.place === 'whole') return;
    all += words.length;
    told += i < at ? words.length : i === at ? word + 1 : 0;
  });
  return all ? told / all : 1;
};

export const isSettled = (now: Moment, topic: Placed): boolean => {
  if (!topic.topic.isNotTaken) return false;
  if (now.place === 'whole') return true;
  const taken = besides(topic).filter((one) => !one.topic.isNotTaken);
  return pathTo(now.topic).some(
    (one) =>
      taken.includes(one) && !(one === now.topic && now.place === 'inside'),
  );
};
