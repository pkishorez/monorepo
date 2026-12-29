import type { Film } from '@kestack/film-toolkit';
import confession from './confession.ts';
import hundred from './hundred.ts';
import marbleRun from './marble-run.ts';
import oneLine from './one-line.ts';
import rewind from './rewind.ts';
import threeDoors from './three-doors.ts';

/** One small idea each, and each told in its own way. To choose from. */
export const STORIES: Readonly<Record<string, Film>> = {
  'story-marble-run': marbleRun,
  'story-one-line': oneLine,
  'story-three-doors': threeDoors,
  'story-hundred': hundred,
  'story-rewind': rewind,
  'story-confession': confession,
};
