import type { InstanceOf } from '@kestack/kabuki/types';
import type { NewChatShape } from './shape.ts';

type Data = InstanceOf<typeof NewChatShape>;

export const asksComputer = ({ props }: Data) => props.computers.length > 1;

export const chosenOf = ({ model, props }: Data) =>
  props.computers.find((each) => each.id === model.picked) ??
  props.computers.find((each) => each.reachable) ??
  props.computers[0] ??
  null;

export const computerItemsOf = ({ props }: Data) =>
  props.computers.map((computer) => ({
    value: computer.id,
    label: computer.reachable ? computer.name : `${computer.name} · offline`,
    disabled: !computer.reachable,
  }));
