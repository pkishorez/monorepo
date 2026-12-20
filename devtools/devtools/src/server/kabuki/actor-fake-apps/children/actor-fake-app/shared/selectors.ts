import type { InstanceOf } from '@kestack/kabuki/types';

import type { AppShots, ShotSize } from '../../../../../rpc/contract/index.js';
import type { FakeAppShape } from '../shape.js';

type Seen = Pick<InstanceOf<typeof FakeAppShape>, 'state' | 'model'>;
type Scene = Seen['model']['scenes'][number];

const shotOf = (id: string, scene: Scene, size: ShotSize) => {
  const shot = scene[size];
  const urlOf = (at: number) => `/shots/${id}/${size}/${scene.id}.png?at=${at}`;
  if (shot._tag === 'Taken')
    return { _tag: 'Taken' as const, url: urlOf(shot.at) };
  if (shot._tag === 'Waiting')
    return {
      _tag: 'Waiting' as const,
      before: shot.before && urlOf(shot.before.at),
    };
  return shot;
};

const isWaiting = ({ mobile, desktop }: Scene) =>
  mobile._tag === 'Waiting' || desktop._tag === 'Waiting';

export const shotsOf = ({ state, model }: Seen): AppShots => ({
  taking: state._tag === 'Taking' || model.scenes.some(isWaiting),
  refused: model.refused,
  scenes: model.scenes.map((scene) => ({
    id: scene.id,
    name: scene.name,
    depth: scene.depth,
    ...(scene.kind && { kind: scene.kind }),
    mobile: shotOf(model.app.id, scene, 'mobile'),
    desktop: shotOf(model.app.id, scene, 'desktop'),
  })),
});

export const pictureAt = (
  { scenes }: Seen['model'],
  size: string,
  id: string,
) => {
  const scene = scenes.find((one) => one.id === id);
  const shot =
    size === 'mobile' || size === 'desktop' ? scene?.[size] : undefined;
  if (shot?._tag === 'Taken') return shot.file;
  return shot?._tag === 'Waiting' ? (shot.before?.file ?? null) : null;
};
