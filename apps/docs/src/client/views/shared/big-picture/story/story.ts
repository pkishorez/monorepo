import { type Line, readLine } from './line.ts';
import { type Placed, toldTopics } from './topic.ts';

export type Place = 'inside' | 'back' | 'open' | 'whole';

export interface Moment {
  readonly topic: Placed;
  readonly place: Place;
  readonly line: Line;
  readonly next?: Placed;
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

const leadingOn = (
  moment: Moment,
  i: number,
  story: readonly Moment[],
): Moment => {
  const next = story[i + 1]?.topic;
  return moment.place === 'back' && next && next !== moment.topic
    ? { ...moment, next }
    : moment;
};

export const mainStory = (root: Placed, end: string): readonly Moment[] => [
  ...withTopics(root).map(leadingOn),
  ...said(root, 'whole', end),
];

export const storyStartingAt = (
  root: Placed,
  end: string,
  topic: Placed,
): readonly Moment[] => {
  const main = mainStory(root, end);
  const { above } = topic;
  if (!topic.isNested || !above)
    return main.slice(main.findIndex((moment) => moment.topic === topic));
  const told = main.findLastIndex(
    ({ topic: one, place }) => one === above && place === 'inside',
  );
  return [
    ...above.nested.slice(above.nested.indexOf(topic)).flatMap(about),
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

export const isSeen = (root: Placed, now: Moment, topic: Placed): boolean => {
  const { above } = topic;
  if (!above || now.place === 'whole') return true;
  const order = toldTopics(root);
  const here = now.topic.isNested ? now.topic.above : now.topic;
  if (!here) return false;
  return above === here && !now.topic.isNested
    ? now.place !== 'inside'
    : order.indexOf(above) < order.indexOf(here);
};

export const isLit = (
  root: Placed,
  now: Moment,
  word: number,
  topic: Placed,
): boolean => {
  if (topic.isNested) return false;
  if (now.place === 'whole') return true;
  const order = toldTopics(root);
  const here = now.topic.isNested ? now.topic.above : now.topic;
  if (here && order.indexOf(topic) <= order.indexOf(here)) return true;
  const named = now.line.cues.get(topic.id);
  return now.place !== 'inside' && named !== undefined && named <= word;
};
