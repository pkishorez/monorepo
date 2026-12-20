import type { InstanceOf } from '@kestack/kabuki/types';
import type { Card, ScenesShape, Told } from '../shape.ts';

type Data = InstanceOf<typeof ScenesShape>;

type Listed = NonNullable<Data['model']['scenes']>[number];

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const hereOf = ({ state }: Data): string | null =>
  state._tag === 'Fresh' ? null : state.id;

export const hasScenes = ({ model }: Data): boolean =>
  (model.scenes ?? []).length > 0;

export const scenesHeard = ({ model }: Data): boolean => model.scenes !== null;

export const isPlaying = ({ state }: Data): boolean => state._tag === 'Playing';

export const scenesOf = (data: Data): ReadonlyArray<Card> => {
  const { failures } = data.model;
  const scenes = data.model.scenes ?? [];
  const here = hereOf(data);
  const toldOf = ({ id, name }: Listed, depth: number): Told => ({
    id,
    name: capital(name),
    depth,
    here: id === here,
    reason: failures[id] ?? null,
  });
  const under = (id: string, depth: number): ReadonlyArray<Told> =>
    scenes
      .filter(({ parent }) => parent === id)
      .flatMap((scene) => [
        toldOf(scene, depth),
        ...under(scene.id, depth + 1),
      ]);
  return scenes
    .filter(({ parent }) => parent === null)
    .map((scene) => ({
      id: scene.id,
      head: toldOf(scene, 0),
      name: capital(scene.name),
      rows: under(scene.id, 0),
    }));
};
