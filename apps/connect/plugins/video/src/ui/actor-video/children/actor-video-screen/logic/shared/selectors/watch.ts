import { Schema } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { CutKind, Removal } from '@kestack/connect-plugin-video/api';
import {
  assetOf,
  clock,
  shorterOf,
  Tab,
} from '../../../../../logic/shared/index.ts';
import type { Place, VideoScreenShape } from '../index.ts';
import {
  detailOf,
  screenPrefsOf,
  tabOf,
  videoOf,
  watchedOf,
} from './screen.ts';

type Data = InstanceOf<typeof VideoScreenShape>;

const ENDING = 10;
const STARTING = 5;

export const resumeAt = (time: number | undefined, duration: number) =>
  time !== undefined &&
  Number.isFinite(time) &&
  Number.isFinite(duration) &&
  time >= STARTING &&
  time < duration - ENDING
    ? time
    : null;

export const speedOf = (speed: number | undefined) =>
  speed !== undefined && speed >= 0.25 && speed <= 4 ? speed : null;

export const keptTimeOf = (time: number, duration: number) =>
  resumeAt(time, duration) ?? 0;

export const lineAt = (
  lines: ReadonlyArray<{ readonly start: number }>,
  time: number,
) => {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle]!.start <= time) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
};

export const startsOf = (
  moments: ReadonlyArray<{ readonly at: number }>,
): ReadonlyArray<{ readonly start: number }> =>
  moments.map(({ at }) => ({ start: at }));

export const chapterAt = (
  chapters: ReadonlyArray<{ readonly at: number }>,
  time: number,
) => lineAt(startsOf(chapters), time);

export const CUT_LABEL: Readonly<Record<CutKind, string>> = {
  ad: 'Ad',
  ask: 'Ask',
  'filler-talk': 'Filler talk',
  fillers: 'Fillers',
  silence: 'Silence',
};

const KINDS: ReadonlyArray<{ readonly kind: CutKind; readonly label: string }> =
  [
    { kind: 'ad', label: 'Ads' },
    { kind: 'ask', label: 'Asks' },
    { kind: 'filler-talk', label: 'Filler talk' },
    { kind: 'fillers', label: 'Fillers' },
    { kind: 'silence', label: 'Silence' },
  ];

export const ALL = 'all';

export const isTab = Schema.is(Tab);

export const layoutOf = (data: Data) => screenPrefsOf(data).layout;

const unplayableOf = ({ props }: Data) => {
  switch (props.block) {
    case null:
      return null;
    case 'Offline':
      return 'You’re offline, so this video can’t play. The summary and transcript are what this phone saved.';
    case 'Away':
      return `${props.computerName} is offline, so this video can’t play. The summary and transcript are what this phone saved.`;
    case 'NotRunning':
      return `Video isn’t running on ${props.computerName}, so this video can’t play. The summary and transcript are what this phone saved.`;
  }
};

export const playerOf = (data: Data) => {
  const video = videoOf(data);
  const prefs = screenPrefsOf(data);
  const url = assetOf(data.props.origins, video?.assets.video ?? null);
  const unplayable = unplayableOf(data);
  return {
    url: unplayable === null ? url : null,
    poster: assetOf(data.props.origins, video?.assets.thumbnail ?? null),
    unplayable:
      unplayable ??
      (url === null ? 'The short video isn’t on this Computer.' : null),
    speed: speedOf(prefs.speed) ?? 1,
    volume: Math.min(1, Math.max(0, prefs.volume)),
    muted: prefs.muted,
  };
};

export const placeOf = (data: Data): Place | null => {
  if (data.data.watched.value._tag === 'Pending') return null;
  const watched = watchedOf(data);
  return {
    time: watched?.time ?? 0,
    following: watched?.following ?? true,
    transcriptRow: watched?.transcriptRow ?? 0,
    cutsRow: watched?.cutsRow ?? 0,
  };
};

const durationOf = (data: Data) =>
  videoOf(data)?.result?.duration ?? Number.NaN;

export const resumeAtOf = (data: Data) =>
  resumeAt(placeOf(data)?.time, durationOf(data));

export const metaLineOf = (data: Data) => {
  const video = videoOf(data);
  if (video?.result == null) return null;
  const shorter = shorterOf(video);
  return [
    clock(video.result.duration),
    shorter,
    `${video.result.cuts} ${video.result.cuts === 1 ? 'cut' : 'cuts'}`,
  ]
    .filter((part) => part !== null)
    .join(' · ');
};

export const summaryOf = (data: Data) => detailOf(data)?.summary ?? null;

export const transcriptOf = (data: Data) =>
  detailOf(data)?.transcript?.trimmed ?? [];

export const cutsOf = (data: Data) => detailOf(data)?.cuts?.removed ?? [];

export const shownTabOf = (data: Data, wide: boolean): Tab => {
  const tab = tabOf(data);
  return wide && tab === 'summary' ? 'transcript' : tab;
};

export type ShownCut = { readonly cut: Removal; readonly n: number };

export const cutsShownOf = (data: Data): ReadonlyArray<ShownCut> => {
  const { filter } = data.model;
  return cutsOf(data).flatMap((cut, n) =>
    filter === null || cut.kind === filter ? [{ cut, n }] : [],
  );
};

export const kindsOf = (data: Data) => {
  const cuts = cutsOf(data);
  return KINDS.map(({ kind, label }) => ({
    kind,
    label,
    count: cuts.filter((cut) => cut.kind === kind).length,
  })).filter(({ count }) => count > 0);
};

export const filterLabelOf = (data: Data) => {
  const { filter } = data.model;
  if (filter === null) return `All ${cutsOf(data).length}`;
  const kind = KINDS.find((each) => each.kind === filter);
  return `${kind?.label ?? CUT_LABEL[filter]} ${cutsShownOf(data).length}`;
};

export const removedLineOf = (data: Data) => {
  const seconds = cutsShownOf(data).reduce(
    (sum, { cut }) => sum + Math.max(0, cut.end - cut.start),
    0,
  );
  return `${clock(seconds)} removed`;
};

export const cutSpanOf = (cut: Removal) => {
  const start = clock(cut.start);
  const end = clock(cut.end);
  return start === end ? start : `${start}–${end}`;
};
