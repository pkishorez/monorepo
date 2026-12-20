import type { InstanceOf } from '@kestack/kabuki/types';
import type { Card, ScenesShape, Told, Where } from '../shape.ts';

type Data = InstanceOf<typeof ScenesShape>;

type Listed = Data['model']['scenes'][number];

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const hereOf = ({ state }: Data): string | null =>
  state._tag === 'Fresh' ? null : state.id;

export const hasScenes = ({ model }: Data): boolean => model.scenes.length > 0;

export const whereOf = (data: Data): Where => {
  const { state, model } = data;
  const name = model.scenes.find(({ id }) => id === hereOf(data))?.name;
  const shown = name === undefined ? null : capital(name);
  switch (state._tag) {
    case 'Fresh':
      return { said: null, name: null, playing: false };
    case 'Playing':
      return { said: 'Playing', name: shown, playing: true };
    case 'At':
      return { said: 'At', name: shown, playing: false };
    case 'MovedOn':
      return { said: 'Moved on from', name: shown, playing: false };
  }
};

export const scenesOf = (data: Data): ReadonlyArray<Card> => {
  const { scenes, failures } = data.model;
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
