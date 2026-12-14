import type { Row } from '../../../services/shelf/contract/index.ts';

export interface Needs {
  readonly download: number | null;
  readonly read: number | null;
  readonly trim: number | null;
}

export const NOTHING: Needs = { download: null, read: null, trim: null };

export const needsOf = (row: Row): Needs => ({
  download:
    row.kind === 'video' &&
    (row.state === 'queued' || row.state === 'downloading')
      ? row.savedAt
      : null,
  read: row.kind === 'bookmark' && row.state === 'queued' ? row.savedAt : null,
  trim:
    row.state === 'ready' &&
    (row.edit?.state === 'queued' || row.edit?.state === 'working')
      ? row.edit.askedAt
      : null,
});

export const sameNeeds = (one: Needs, other: Needs) =>
  one.download === other.download &&
  one.read === other.read &&
  one.trim === other.trim;
