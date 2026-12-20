import type { DownloadState } from '../contract/index.ts';

export const finished = (state: DownloadState): boolean =>
  state === 'done' || state === 'failed' || state === 'cancelled';
