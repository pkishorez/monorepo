import type { InstanceOf } from '@kestack/kabuki/types';
import { printLines } from '../../../../../../../../server/rpc/contract/index.ts';
import { inputOf, sentenceOf } from '../../../../../shared/index.ts';
import type { Card, FakesShape } from '../shape.ts';

export const cardsOf = ({
  model,
  props,
}: InstanceOf<typeof FakesShape>): ReadonlyArray<Card> =>
  props.fakes.map(({ name, value, controls }) => ({
    name,
    label: sentenceOf(name),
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
  }));
