import { use, useSyncExternalStore } from 'react';
import { AppContext } from './view.tsx';

const never = () => false;
const none = () => () => {};

/**
 * Whether the app is drawn as it is now, not at a past Snapshot, as Time
 * Travel shows it: what an effect that touches the page around the app, like
 * its scroll, reads first.
 *
 * Outside an app, always; on a server, never.
 */
export const useLive = (): boolean => {
  const live = use(AppContext)?.live ?? true;
  return useSyncExternalStore(none, () => live, never);
};
