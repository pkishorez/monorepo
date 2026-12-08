import type { VaultRecords } from '../../../db/index.ts';
import { SharedApi } from '../../contract/index.ts';

export const sharedHandlers = (records: VaultRecords, reader: string) =>
  SharedApi.toLayer({
    Shared: ({ account }) => records.sharedWith(account, reader),
    Whereabouts: ({ account }) => records.whereabouts(account),
  });
