import type { ComponentType } from 'react';
import type { Colour } from '../../colours/index.ts';

export interface FilmProps {
  readonly reached: (cue: string) => boolean;
}

export interface Topic {
  readonly name: string;
  readonly colour: Colour;
  readonly film?: ComponentType<FilmProps>;
  readonly inside: readonly string[];
  readonly back?: string;
  readonly open?: string;
  readonly topics?: readonly Topic[];
  readonly deeper?: readonly Topic[];
  readonly isNotTaken?: boolean;
}

export interface Placed {
  readonly id: string;
  readonly topic: Topic;
  readonly above: Placed | undefined;
  readonly depth: number;
  readonly isDeeper: boolean;
  readonly topics: readonly Placed[];
  readonly deeper: readonly Placed[];
}

const idFor = (name: string) => name.toLowerCase().replaceAll(' ', '-');

export const placeTopics = (
  topic: Topic,
  above?: Placed,
  isDeeper = false,
): Placed => {
  const topics: Placed[] = [];
  const deeper: Placed[] = [];
  const placed: Placed = {
    id: idFor(topic.name),
    topic,
    above,
    depth: above ? above.depth + 1 : 0,
    isDeeper,
    topics,
    deeper,
  };
  for (const one of topic.topics ?? []) topics.push(placeTopics(one, placed));
  for (const one of topic.deeper ?? [])
    deeper.push(placeTopics(one, placed, true));
  return placed;
};

export const everyTopic = (root: Placed): readonly Placed[] => [
  root,
  ...[...root.deeper, ...root.topics].flatMap(everyTopic),
];

export const pathTo = (one: Placed | undefined): readonly Placed[] =>
  one ? [one, ...pathTo(one.above)] : [];

export const besides = (one: Placed): readonly Placed[] =>
  (one.isDeeper ? one.above?.deeper : one.above?.topics) ?? [];
