import { hostname } from 'node:os';
import { Effect } from 'effect';
import { computerNamed } from '../shared/index.ts';

export const computerLayer = computerNamed(
  Effect.sync(() => hostname().replace(/\.local$/, '')),
);
