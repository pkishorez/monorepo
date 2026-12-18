import type { InstanceOf } from '@kestack/kabuki/types';
import { inputOf, sentenceOf } from '../../../../logic/shared/index.ts';
import type { Fake, Told, WorldShape } from './shape.ts';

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
  model.fakes.length > 0 || model.stories.length > 0;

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
  const name = model.stories.find((story) => story.id === id)?.name;
  return name === undefined
    ? null
    : name.charAt(0).toUpperCase() + name.slice(1);
};

export const playingOf = (data: Data) =>
  nameIn(data, data.model.playing ?? data.model.played);

export const storiesOf = (data: Data): ReadonlyArray<Told> => {
  const { stories, playing, played, turned } = data.model;
  const under = (
    parent: string | null,
    guides: ReadonlyArray<boolean> | null,
  ): ReadonlyArray<Told> => {
    const here = stories.filter((story) => story.parent === parent);
    return here.flatMap(({ id }, at) => {
      const last = at === here.length - 1;
      const next = stories.some((story) => story.parent === id);
      const open = turned.includes(id);
      const below = guides === null ? [] : [...guides, !last];
      return [
        {
          id,
          name: nameIn(data, id) ?? id,
          guides,
          last,
          open: next ? open : null,
          playing: id === playing,
          played: id === played,
        },
        ...(open ? under(id, below) : []),
      ];
    });
  };
  return under(null, null);
};
