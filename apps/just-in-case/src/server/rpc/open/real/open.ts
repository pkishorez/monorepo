import type { VaultRecords } from '../../../db/index.ts';
import { OpenApi } from '../../contract/index.ts';

export const openHandlers = (records: VaultRecords) =>
  OpenApi.toLayer({ Open: ({ link }) => records.open(link) });
