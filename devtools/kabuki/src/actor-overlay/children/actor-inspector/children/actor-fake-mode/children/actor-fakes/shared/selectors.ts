import type { InstanceOf } from '@kestack/kabuki/types';
import { printLines } from '../../../../../../../../server/rpc/contract/index.ts';
import { inputOf, sentenceOf, wordsIn } from '../../../../../shared/index.ts';
import type { Card, CardGroup, FakesShape } from '../shape.ts';

const OWN = '';

const placeIn = (name: string): string =>
  name.slice(0, Math.max(name.lastIndexOf('.'), 0));

const cardIn = (
  { model }: InstanceOf<typeof FakesShape>,
  {
    name,
    value,
    controls,
  }: InstanceOf<typeof FakesShape>['props']['fakes'][number],
): Card => ({
  name,
  label: wordsIn(name.slice(name.lastIndexOf('.') + 1)),
  open: model.open.includes(name),
  problem: model.refusal?.fake === name ? model.refusal.why : null,
  state: printLines(value).map(({ indent, text }) => ({ indent, text })),
  controls: controls.map(({ name: id, description, payload }) => ({
    id,
    label: sentenceOf(id),
    description: description ?? null,
    input: inputOf(payload),
    can: true,
  })),
});

export const cardGroups = (
  data: InstanceOf<typeof FakesShape>,
): ReadonlyArray<CardGroup> => {
  const places = [
    ...new Set([OWN, ...data.props.fakes.map(({ name }) => placeIn(name))]),
  ];
  return places
    .map((place) => ({
      title: place === OWN ? 'The app' : wordsIn(place),
      cards: data.props.fakes
        .filter(({ name }) => placeIn(name) === place)
        .map((fake) => cardIn(data, fake)),
    }))
    .filter(({ cards }) => cards.length > 0);
};
