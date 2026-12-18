import type { InstanceOf } from '@kestack/kabuki/types';

import type {
  AppShots,
  ShotSize,
} from '../../../../../../rpc/contract/index.js';
import type { FakeAppShape } from './shape.js';

type Seen = Pick<InstanceOf<typeof FakeAppShape>, 'state' | 'model'>;
type Story = Seen['model']['stories'][number];

const shotOf = (id: string, story: Story, size: ShotSize) => {
  const shot = story[size];
  const urlOf = (at: number) => `/shots/${id}/${size}/${story.id}.png?at=${at}`;
  if (shot._tag === 'Taken')
    return { _tag: 'Taken' as const, url: urlOf(shot.at) };
  if (shot._tag === 'Waiting')
    return {
      _tag: 'Waiting' as const,
      before: shot.before && urlOf(shot.before.at),
    };
  return shot;
};

const isWaiting = ({ mobile, desktop }: Story) =>
  mobile._tag === 'Waiting' || desktop._tag === 'Waiting';

export const shotsOf = ({ state, model }: Seen): AppShots => ({
  taking: state._tag === 'Taking' || model.stories.some(isWaiting),
  refused: model.refused,
  stories: model.stories.map((story) => ({
    id: story.id,
    name: story.name,
    depth: story.depth,
    mobile: shotOf(model.app.id, story, 'mobile'),
    desktop: shotOf(model.app.id, story, 'desktop'),
  })),
});

export const pictureAt = (
  { stories }: Seen['model'],
  size: string,
  id: string,
) => {
  const story = stories.find((one) => one.id === id);
  const shot =
    size === 'mobile' || size === 'desktop' ? story?.[size] : undefined;
  if (shot?._tag === 'Taken') return shot.file;
  return shot?._tag === 'Waiting' ? (shot.before?.file ?? null) : null;
};
