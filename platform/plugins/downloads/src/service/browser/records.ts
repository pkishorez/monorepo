import type { DownloadState } from '../../contract/index.ts';

export interface Kept {
  readonly id: string;
  readonly url: string;
  readonly title: string;
  readonly sha256: string | null;
  readonly state: DownloadState;
  readonly done: number;
  readonly total: number | null;
  readonly why: string | null;
  readonly edition: string | null;
  readonly type: string;
  readonly startedAt: number;
}

export interface Records {
  readonly all: () => ReadonlyArray<Kept>;
  readonly get: (id: string) => Kept | null;
  readonly put: (kept: Kept) => void;
  readonly drop: (id: string) => void;
  readonly onOtherTab: (heard: () => void) => void;
}

const PREFIX = 'kestack.downloads/';

const parsed = (text: string | null): Kept | null => {
  if (text === null) return null;
  try {
    return JSON.parse(text) as Kept;
  } catch {
    return null;
  }
};

export const recordsIn = (
  storage: Storage,
  tab: Pick<Window, 'addEventListener'>,
): Records => ({
  all: () =>
    Array.from({ length: storage.length }, (_, at) => storage.key(at))
      .flatMap((key) => {
        const kept = key?.startsWith(PREFIX)
          ? parsed(storage.getItem(key))
          : null;
        return kept === null ? [] : [kept];
      })
      .sort((one, other) => other.startedAt - one.startedAt),
  get: (id) => parsed(storage.getItem(PREFIX + id)),
  put: (kept) => storage.setItem(PREFIX + kept.id, JSON.stringify(kept)),
  drop: (id) => storage.removeItem(PREFIX + id),
  onOtherTab: (heard) =>
    tab.addEventListener('storage', ({ key }) => {
      if (key === null || key.startsWith(PREFIX)) heard();
    }),
});
