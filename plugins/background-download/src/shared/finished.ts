import type { DownloadState } from '../contract/index.ts';

/** A download that will not change any more. */
export const finished = (state: DownloadState): boolean =>
  state === 'done' || state === 'failed' || state === 'cancelled';
