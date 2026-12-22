import type { InstanceOf } from '@kestack/kabuki/types';
import { printLines } from '../../../../../../server/rpc/contract/index.ts';
import { inputOf, sentenceOf } from '../../../shared/index.ts';
import type { Card, Fake, FakesShape, Told } from '../shape.ts';

type Data = InstanceOf<typeof FakesShape>;

type Listed = NonNullable<Data['model']['scenes']>[number];

const capital = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

const hereOf = ({ state }: Data): string | null =>
  state._tag === 'Fresh' ? null : state.id;

export const hasScenes = ({ model }: Data): boolean =>
  (model.scenes ?? []).length > 0;

export const hasFakes = ({ model }: Data): boolean =>
  (model.fakes ?? []).length > 0;

export const fakesHeard = ({ model }: Data): boolean =>
  model.scenes !== null && model.fakes !== null;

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

export const fakesOf = ({ model }: Data): ReadonlyArray<Fake> =>
  (model.fakes ?? []).map(({ name, value, controls }) => ({
    name,
    label: sentenceOf(name),
    open: model.open.includes(name),
    problem: name === model.ranOn ? model.refused : null,
    state: printLines(value).map(({ indent, text }) => ({ indent, text })),
    controls: controls.map(({ name: id, description, payload }) => ({
      id,
      label: sentenceOf(id),
      description: description ?? null,
      input: inputOf(payload),
      can: true,
    })),
  }));
