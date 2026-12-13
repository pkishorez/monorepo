import type { Row } from '../../../../../services/shelf/contract/index.ts';

export const wantsTrim = (row: Row) =>
  row.state === 'ready' &&
  (row.edit?.state === 'queued' || row.edit?.state === 'working');
