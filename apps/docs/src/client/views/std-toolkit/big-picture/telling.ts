import type { Line, Scene } from '../../shared/player/index.ts';
import { boxesIn, type Piece } from './pieces.ts';

interface Joining {
  readonly shows: Piece;
  readonly into: Readonly<Record<string, string>>;
}

export interface Moment {
  readonly line: string;
  readonly when: string;
  readonly shows: Piece;
  readonly into: Joining['into'];
}

const isJoining = (stage: Piece | Joining): stage is Joining =>
  'shows' in stage;

export const during = (
  line: string,
  stages: Readonly<Record<string, Piece | Joining>>,
): readonly Moment[] =>
  Object.entries(stages).map(([when, stage]) => ({
    line,
    when,
    ...(isJoining(stage) ? stage : { shows: stage, into: {} }),
  }));

const EARLY = 0.1;
const WHEN = /^([a-z0-9]+)(?::(\d))?([+-][\d.]+)?$/;

const cueTime = ({ line: id, when }: Moment, lines: readonly Line[]) => {
  const line = lines.find((each) => each.id === id);
  const [, word, nth = '1', later = '0'] = WHEN.exec(when) ?? [];
  const said =
    word === 'start'
      ? line?.at
      : line?.words.filter(([each]) => each === word)[Number(nth) - 1]?.[1];
  if (said === undefined) throw new Error(`"${id}" never says "${when}"`);
  return said - EARLY + Number(later);
};

export const toScenes = (
  moments: readonly Moment[],
  lines: readonly Line[],
): readonly Scene[] =>
  moments.map((moment) => ({
    at: cueTime(moment, lines),
    boxes: boxesIn(moment.shows),
    into: moment.into,
  }));
