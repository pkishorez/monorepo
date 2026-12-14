import type { InstanceOf } from '@kestack/kabuki/types';
import type { Row } from '../../../../../services/shelf/contract/index.ts';
import type { ItemShape } from './shape.ts';

type Asked = InstanceOf<typeof ItemShape>['model']['asked'];

export const wantsTrim = (row: Row) =>
  row.state === 'ready' &&
  (row.edit?.state === 'queued' || row.edit?.state === 'working');

export const stopping = (asked: Asked) =>
  asked.some((pending) => pending._tag !== 'Share');
