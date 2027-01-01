import type { Moment } from './story.ts';
import { pathTo, type Placed } from './topic.ts';

export interface Sight {
  readonly open: Placed | undefined;
  readonly lifted: Placed | undefined;
  readonly around: readonly Placed[];
  readonly isWhole: boolean;
}

export const sightOn = ({ topic, place, next }: Moment): Sight => {
  const onMap = { open: undefined, lifted: undefined, isWhole: false };
  if (place === 'whole') return { ...onMap, around: [], isWhole: true };
  if (place === 'inside')
    return topic.isNested && topic.above
      ? { ...onMap, open: topic.above, lifted: topic, around: [topic.above] }
      : { ...onMap, open: topic, around: [topic] };
  if (place === 'back' && next?.above) {
    const from = pathTo(topic).find((one) => one.above === next.above);
    return { ...onMap, around: [next.above, ...(from ? [from] : []), next] };
  }
  if (place === 'back' && topic.above)
    return { ...onMap, around: [topic.above, ...topic.above.topics] };
  return { ...onMap, around: [topic, ...topic.topics] };
};

export const isSameSight = (a: Sight, b: Sight) =>
  a.open === b.open &&
  a.lifted === b.lifted &&
  a.isWhole === b.isWhole &&
  a.around.length === b.around.length &&
  a.around.every((one, i) => one === b.around[i]);
