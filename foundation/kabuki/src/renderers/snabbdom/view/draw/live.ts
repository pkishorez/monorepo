import type { Drawing } from '../../../../shared/app/index.ts';
import { keyFor, partOf } from '../shared/index.ts';
import type { Part, Self } from '../shared/index.ts';

export const DRAWING = keyFor<Drawing>('drawing');

export const livePart = (part: Part): boolean =>
  part.settled && (part.find(DRAWING)?.live ?? true);

/**
 * Whether the app is drawn as it is now, not at a past Snapshot, as Time
 * Travel shows it: what touches the page around the app, like its scroll,
 * reads it first.
 *
 * Outside an app, always; on a server, never.
 */
export const isLive = (self: Self): boolean => livePart(partOf(self));
