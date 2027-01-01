import type { ComponentType } from 'react';
import type { Colour } from '../../colours/index.ts';

export interface FilmProps {
  readonly reached: (cue: string) => boolean;
}

export interface Topic {
  readonly name: string;
  readonly colour: Colour;
  readonly film: ComponentType<FilmProps>;
  readonly inside: readonly string[];
  readonly back?: string;
  readonly open?: string;
  readonly topics?: readonly Topic[];
  readonly nested?: readonly Topic[];
}

export interface Placed {
  readonly id: string;
  readonly topic: Topic;
  readonly above: Placed | undefined;
  readonly depth: number;
  readonly isNested: boolean;
  readonly topics: readonly Placed[];
  readonly nested: readonly Placed[];
}

const idFor = (name: string) => name.toLowerCase().replaceAll(' ', '-');

export const placeTopics = (
  topic: Topic,
  above?: Placed,
  isNested = false,
): Placed => {
  const topics: Placed[] = [];
  const nested: Placed[] = [];
  const placed: Placed = {
    id: idFor(topic.name),
    topic,
    above,
    depth: above ? above.depth + 1 : 0,
    isNested,
    topics,
    nested,
  };
  for (const one of topic.topics ?? []) topics.push(placeTopics(one, placed));
  for (const one of topic.nested ?? [])
    nested.push(placeTopics(one, placed, true));
  return placed;
};

export const everyTopic = (root: Placed): readonly Placed[] => [
  root,
  ...[...root.nested, ...root.topics].flatMap(everyTopic),
];

export const pathTo = (one: Placed | undefined): readonly Placed[] =>
  one ? [one, ...pathTo(one.above)] : [];

export const toldTopics = (root: Placed): readonly Placed[] =>
  everyTopic(root).filter((one) => !one.isNested);

export const rowsUnder = (
  root: Placed,
): readonly (readonly [Placed, ...Placed[]])[] => {
  const below = (one: Placed): readonly (readonly Placed[])[] => [
    one.topics,
    ...one.topics.flatMap(below),
  ];
  return [[root], ...below(root)].flatMap(([first, ...rest]) =>
    first ? [[first, ...rest] as const] : [],
  );
};
