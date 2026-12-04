import type { InstanceOf } from '@kestack/kabuki/types';
import type { ColumnShape } from './shape.ts';

type Data = InstanceOf<typeof ColumnShape>;

export const cardIdsOf = ({ props }: Data) => props.cards.map(({ id }) => id);

export const cardPropsOf = ({ model, props }: Data, id: string) => ({
  title: props.cards.find((card) => card.id === id)?.title ?? '',
  column: model.column,
  dragging: props.dragging === id,
});

export const isEmpty = ({ props }: Data) =>
  props.cards.length === 0 && !props.showsDrop;
