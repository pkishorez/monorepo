import type { DataOf } from '@kestack/kabuki/types';
import type { NewChatShape } from './shape.ts';

type Data = DataOf<typeof NewChatShape>;

export const asksComputer = ({ props }: Data) => props.computers.length > 1;

export const chosenOf = ({ model, props }: Data) => {
  const [only, ...others] = props.computers;
  if (model.picked !== null)
    return props.computers.find((each) => each.id === model.picked) ?? null;
  return others.length === 0 ? (only ?? null) : null;
};

export const firstReachableOf = ({ props }: Data) =>
  props.computers.find((each) => each.reachable)?.id ?? null;
