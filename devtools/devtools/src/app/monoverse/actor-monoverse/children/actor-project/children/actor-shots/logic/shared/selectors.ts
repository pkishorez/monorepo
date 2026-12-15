import type { InstanceOf } from '@kestack/kabuki/types';

import { answerOf } from '../../../../../../../replica/index.js';
import type {
  ShotSize,
  StoryShots,
} from '../../../../../../../server/rpc/shots/contract/index.js';
import type { Model, ShotsShape } from './shape.js';

export const seenOf = ({
  model,
  data,
}: Pick<InstanceOf<typeof ShotsShape>, 'model' | 'data'>) => {
  const { value, problem, waiting } = answerOf(data.looked);
  return {
    problem: value === null ? problem : null,
    waiting: value === null && waiting,
    onDisk: value?.onDisk ?? true,
    url: model.url ?? value?.url ?? null,
    stories: model.stories ?? value?.stories ?? [],
  };
};
export type Seen = ReturnType<typeof seenOf>;

export const shotKey = (story: string, size: ShotSize) => `${size} ${story}`;

export const isWaiting = (
  { running }: Pick<Model, 'running'>,
  story: string,
  size: ShotSize,
): boolean => running?.waiting.includes(shotKey(story, size)) ?? false;

export const isAddress = (text: string): boolean =>
  URL.canParse(text) &&
  /^https?:$/.test(new URL(text).protocol) &&
  !text.endsWith(':');

export const picturedIn = ({
  stories,
  size,
}: Pick<Seen, 'stories'> & Pick<Model, 'size'>): ReadonlyArray<string> =>
  stories.flatMap(({ id, pictures }) => (pictures[size] === null ? [] : [id]));

export const progressOf = ({ running }: Pick<Model, 'running'>) =>
  running === null
    ? null
    : { done: running.of - running.waiting.length, of: running.of };

export interface Group {
  readonly opening: StoryShots;
  readonly stories: ReadonlyArray<StoryShots>;
}

export const groupsOf = (
  stories: ReadonlyArray<StoryShots>,
): ReadonlyArray<Group> => {
  const groups: Array<{ opening: StoryShots; stories: Array<StoryShots> }> = [];
  for (const story of stories) {
    const last = groups.at(-1);
    if (story.depth === 0 || last === undefined)
      groups.push({ opening: story, stories: [story] });
    else last.stories.push(story);
  }
  return groups;
};
