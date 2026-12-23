import type { InstanceOf } from '@kestack/kabuki/types';
import {
  originalTime,
  shortTime,
} from '../../../../../server/rpc/library/contract/index.ts';
import type { Notes } from '../../../../../server/rpc/library/contract/index.ts';
import {
  isOnDevice,
  keptFile,
  secondsCut,
  spell,
} from '../../../shared/index.ts';
import type { Version, VideoShape } from '../shape.ts';

type Seen = InstanceOf<typeof VideoShape>;

type Props = Pick<Seen, 'props'>;

export const FIRST_TRIES = 2;

const EMPTY: Notes = { transcript: [], cuts: [], summary: null };

export const notesOf = ({ data }: Pick<Seen, 'data'>): Notes | null => {
  const read = data.notes.value;
  return read._tag === 'Pending' ? null : read.value;
};

const cutsOf = (seen: Pick<Seen, 'data'>) => (notesOf(seen) ?? EMPTY).cuts;

const fileOf = ({ props: { video } }: Props, version: Version) =>
  version === 'Short' ? (video.short?.file ?? null) : video.original;

export const versions = (seen: Props) =>
  (['Short', 'Original'] as const).flatMap((version) => {
    const file = fileOf(seen, version);
    return file === null
      ? []
      : [{ version, seconds: file.seconds, canPlay: canPlay(seen, version) }];
  });

const canPlay = (seen: Props, version: Version) => {
  const { computer, files } = seen.props;
  return (
    computer.reachable || isOnDevice(files, computer, fileOf(seen, version))
  );
};

export const versionShown = (
  seen: Pick<Seen, 'props' | 'model'>,
): Version | null => {
  const there = versions(seen);
  const picked = there.find(({ version }) => version === seen.model.picked);
  const best = there.find(({ canPlay }) => canPlay) ?? there[0];
  return (picked ?? best)?.version ?? null;
};

export const fileShown = (seen: Pick<Seen, 'props' | 'model'>) => {
  const version = versionShown(seen);
  return version === null ? null : fileOf(seen, version);
};

export const keptNow = (seen: Pick<Seen, 'props' | 'model'>) =>
  keptFile(seen.props.files, seen.props.computer, fileShown(seen))?.status ??
  null;

export const sourceWanted = (seen: Seen): ReadonlyArray<string> => {
  const version = versionShown(seen);
  const file = fileShown(seen);
  if (version === null || file === null || !canPlay(seen, version)) return [];
  if (seen.model.opening.triesLeft === 0) return [];
  const knowsCuts = notesOf(seen) !== null || !seen.props.computer.reachable;
  if (version === 'Short' && !knowsCuts) return [];
  return [`${seen.model.opening.count}|${version}|${file.path}`];
};

export const readSource = (key: string) => {
  const [, version = '', path = ''] = key.split('|');
  return {
    version: version === 'Short' ? ('Short' as const) : ('Original' as const),
    path,
  };
};

export const playerProblem = (seen: Seen): 'away' | 'broken' | null => {
  const version = versionShown(seen);
  if (version === null) return null;
  if (seen.model.opening.triesLeft === 0) return 'broken';
  return seen.model.source === null && !canPlay(seen, version) ? 'away' : null;
};

export const inVersion = (
  seen: Pick<Seen, 'data'>,
  version: Version,
  time: number,
) => (version === 'Short' ? shortTime(cutsOf(seen), time) : time);

export const inOriginal = (
  seen: Pick<Seen, 'data'>,
  version: Version,
  time: number,
) => (version === 'Short' ? originalTime(cutsOf(seen), time) : time);

export const lineNow = (seen: Seen) => {
  const { time } = seen.model;
  if (time === null) return -1;
  const lines = (notesOf(seen) ?? EMPTY).transcript;
  return lines.findLastIndex(({ start }) => start <= time + 0.05);
};

export const chapterNow = (seen: Seen) => {
  const { time } = seen.model;
  if (time === null || time === 0) return -1;
  const chapters = notesOf(seen)?.summary?.chapters ?? [];
  return chapters.findLastIndex(({ at }) => at <= time + 0.05);
};

const SMALL: ReadonlyArray<Notes['cuts'][number]['kind']> = ['Pause', 'Filler'];

export const cutsTold = (seen: Pick<Seen, 'data' | 'props'>) => ({
  total: secondsCut(seen.props.video),
  parts: cutsOf(seen)
    .filter(({ kind }) => !SMALL.includes(kind))
    .toSorted((one, other) => one.start - other.start),
});

const counted = (count: number, one: string, many: string) =>
  count === 0 ? [] : [`${count} ${count === 1 ? one : many}`];

export const smallCutsLine = (seen: Pick<Seen, 'data'>) => {
  const small = cutsOf(seen).filter(({ kind }) => SMALL.includes(kind));
  if (small.length === 0) return null;
  const pauses = small.filter(({ kind }) => kind === 'Pause').length;
  const seconds = small.reduce((sum, { start, end }) => sum + end - start, 0);
  const what = [
    ...counted(pauses, 'pause', 'pauses'),
    ...counted(small.length - pauses, 'filler word', 'filler words'),
  ].join(' and ');
  return `${what}, ${spell(seconds)} together.`;
};

export const awaySays = ({ props: { computer } }: Props) =>
  computer.reachable ? null : `${computer.name} can’t be reached`;
