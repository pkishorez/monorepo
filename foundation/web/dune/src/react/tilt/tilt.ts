import { useSyncExternalStore } from 'react';
import {
  requestTilt,
  tiltState,
  watchTiltState,
  type TiltState,
} from '../../core/index.ts';

/**
 * Whether the light may follow the phone's tilt, and the way to ask.
 *
 * On iOS the person must allow it, from a tap.
 *
 * @example
 * const tilt = useTilt();
 * tilt.state === 'prompt' && <button onClick={tilt.request}>Tilt</button>;
 */
export const useTilt = (): {
  readonly state: TiltState;
  readonly request: () => Promise<TiltState>;
} => {
  const state = useSyncExternalStore(
    watchTiltState,
    tiltState,
    () => 'unsupported' as const,
  );
  return { state, request: requestTilt };
};
