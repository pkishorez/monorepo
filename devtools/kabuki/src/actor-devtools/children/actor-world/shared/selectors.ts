import type { InstanceOf } from '@kestack/kabuki/types';
import { inputOf, sentenceOf } from '../../../shared/index.ts';
import type { Fake, Grouped, Told, WorldShape } from '../shape.ts';

type Data = InstanceOf<typeof WorldShape>;

const LONGEST = 120;

const textOf = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length === 0) return 'none';
  const text = JSON.stringify(value) ?? 'undefined';
  return text.length > LONGEST ? `${text.slice(0, LONGEST)}…` : text;
};

const fieldsOf = (value: unknown): Fake['fields'] =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.entries(value).map(([name, one]) => [name, textOf(one)] as const)
    : [['value', textOf(value)]];

export const hasWorld = ({ model }: Data): boolean =>
  model.fakes.length > 0 || model.scenes.length > 0;

export const fakesOf = ({ model }: Data): ReadonlyArray<Fake> =>
  model.fakes.map(({ name, value, initial, controls }) => ({
    name,
    label: sentenceOf(name),
    changed: JSON.stringify(value) !== JSON.stringify(initial),
    open: model.open.includes(name),
    problem: name === model.at ? model.problem : null,
    fields: fieldsOf(value),
    controls: controls.map(({ name: id, description, payload }) => ({
      id,
      label: sentenceOf(id),
      description: description ?? null,
      input: inputOf(payload),
      can: true,
    })),
  }));

const nameIn = ({ model }: Data, id: string | null) => {
  const name = model.scenes.find((scene) => scene.id === id)?.name;
  return name === undefined
    ? null
    : name.charAt(0).toUpperCase() + name.slice(1);
};

export const playingOf = (data: Data) => {
  const { playing, played, results } = data.model;
  const name = nameIn(data, playing ?? played);
  const result = playing === null && played !== null ? results[played] : null;
  return name === null || !result ? name : `${result.ok ? '✓' : '✗'} ${name}`;
};

type Listed = Data['model']['scenes'][number];

export const scenesOf = (data: Data): Grouped => {
  const { scenes, playing, played, turned, results } = data.model;
  const under = (
    here: ReadonlyArray<Listed>,
    guides: ReadonlyArray<boolean> | null,
  ): ReadonlyArray<Told> =>
    here.flatMap(({ id }, at) => {
      const last = at === here.length - 1;
      const next = scenes.some((scene) => scene.parent === id);
      const open = turned.includes(id);
      const below = guides === null ? [] : [...guides, !last];
      const result = results[id];
      return [
        {
          id,
          name: nameIn(data, id) ?? id,
          guides,
          last,
          open: next ? open : null,
          playing: id === playing,
          played: id === played,
          ok: result?.ok ?? null,
          reason: result?.reason ?? null,
        },
        ...(open
          ? under(
              scenes.filter((scene) => scene.parent === id),
              below,
            )
          : []),
      ];
    });
  const tops = scenes.filter((scene) => scene.parent === null);
  const alone = tops.filter((scene) => scene.kind === 'isolated');
  const actors = [...new Set(alone.map(({ actor }) => actor))];
  return {
    app: under(
      tops.filter((scene) => scene.kind !== 'isolated'),
      null,
    ),
    actors: actors.map((actor) => ({
      actor,
      scenes: under(
        alone.filter((scene) => scene.actor === actor),
        null,
      ),
    })),
  };
};
