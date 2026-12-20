import type { InstanceOf } from '@kestack/kabuki/types';
import { printLines } from '../../../../server/rpc/contract/index.ts';
import { inputOf, sentenceOf } from '../../../shared/index.ts';
import type { Fake, WorldShape } from '../shape.ts';

type Data = InstanceOf<typeof WorldShape>;

export const hasFakes = ({ model }: Data): boolean =>
  (model.fakes ?? []).length > 0;

export const fakesHeard = ({ model }: Data): boolean => model.fakes !== null;

export const fakesOf = ({ model }: Data): ReadonlyArray<Fake> =>
  (model.fakes ?? []).map(({ name, value, controls }) => ({
    name,
    label: sentenceOf(name),
    open: model.open.includes(name),
    problem: name === model.at ? model.problem : null,
    state: printLines(value).map(({ indent, text }) => ({ indent, text })),
    controls: controls.map(({ name: id, description, payload }) => ({
      id,
      label: sentenceOf(id),
      description: description ?? null,
      input: inputOf(payload),
      can: true,
    })),
  }));
