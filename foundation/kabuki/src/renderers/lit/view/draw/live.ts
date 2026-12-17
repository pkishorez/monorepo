import { apps, nearest } from './around.ts';
import type { Self } from './place.ts';

/**
 * Whether the app is drawn as it is now, not at a past Snapshot, as Time
 * Travel shows it: what a View that touches the page around the app, like its
 * scroll, reads first.
 *
 * Outside an app, always; on a server, never.
 */
export const isLive = (self: Self): boolean =>
  self.place.read(
    [],
    () => nearest(apps, self.place.instance)?.live ?? true,
    () => false,
  );
