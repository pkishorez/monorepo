import type { Moment } from './story.ts';
import { besides, pathTo, type Placed } from './topic.ts';

export interface Sight {
  readonly at: Placed;
  readonly around: readonly Placed[];
  readonly kind: 'alone' | 'inside' | 'around' | 'whole';
}

export const sightOn = ({ topic, place }: Moment): Sight => {
  if (place === 'whole') return { at: topic, around: [], kind: 'whole' };
  if (place === 'inside')
    return {
      at: topic,
      around: [],
      kind: topic.topic.film ? 'inside' : 'alone',
    };
  if (place === 'back' && topic.above)
    return { at: topic.above, around: besides(topic), kind: 'around' };
  return { at: topic, around: topic.topics, kind: 'around' };
};

export const isSameSight = (a: Sight, b: Sight) =>
  a.at === b.at && a.kind === b.kind;

const wayOut = ({ at, kind }: Sight): readonly Placed[] =>
  pathTo(kind === 'inside' ? at.above : at);

const around = (at: Placed, next: Sight): Sight => ({
  at,
  around: pathTo(next.at).some((one) => at.deeper.includes(one))
    ? at.deeper
    : at.topics,
  kind: 'around',
});

export const stopBetween = (from: Sight, to: Sight): Sight | undefined => {
  if (from.at === to.at || from.kind === 'whole' || to.kind === 'whole')
    return undefined;
  if (from.kind === 'alone' || to.kind === 'alone') return undefined;
  const out = wayOut(from);
  const into = wayOut(to);
  const shared = out.find((one) => into.includes(one));
  const isOnTheWay =
    (from.kind === 'around' && shared === from.at) ||
    (to.kind === 'around' && shared === to.at);
  return shared && !isOnTheWay ? around(shared, to) : undefined;
};
