import type { DataOf } from '@kestack/kabuki/types';
import { isOnline } from '../../../../../logic/shared/index.ts';
import type { StatusShape } from './shape.ts';

type Data = DataOf<typeof StatusShape>;

export const statusOf = ({ model }: Data) =>
  model.live ?? model.row?.statuses[model.plugin] ?? null;

export const onlineOf = ({ model }: Data) =>
  model.row !== null && isOnline(model.row, model.at);

export const targetKey = ({ model }: Data) =>
  model.row === null || model.row.url === null
    ? []
    : [`${model.row.url} ${model.row.key}`];
