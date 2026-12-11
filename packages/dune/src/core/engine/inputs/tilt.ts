/** Whether this page may read the tilt. */
export type TiltState = 'unsupported' | 'prompt' | 'granted' | 'denied';

export type Tilt = { readonly beta: number; readonly gamma: number };

type Asking = { requestPermission?: () => Promise<'granted' | 'denied'> };

const asking = (): Asking | undefined =>
  typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
    ? (window.DeviceOrientationEvent as unknown as Asking)
    : undefined;

const first = (): TiltState => {
  const api = asking();
  if (!api) return 'unsupported';
  return typeof api.requestPermission === 'function' ? 'prompt' : 'granted';
};

let state: TiltState | undefined;
const watchers = new Set<() => void>();

const set = (next: TiltState) => {
  state = next;
  for (const watcher of watchers) watcher();
};

/** Whether this page may read the tilt, now. */
export const tiltState = (): TiltState => (state ??= first());

/** Calls `watcher` each time the state changes; returns the stop. */
export const watchTiltState = (watcher: () => void): (() => void) => {
  watchers.add(watcher);
  return () => watchers.delete(watcher);
};

/**
 * Asks to read the tilt.
 *
 * On iOS it must be called from a tap, and shows the system's prompt the
 * first time; elsewhere it answers at once.
 */
export const requestTilt = async (): Promise<TiltState> => {
  const now = tiltState();
  const ask = asking()?.requestPermission;
  if (now !== 'prompt' || !ask) return now;
  try {
    set((await ask()) === 'granted' ? 'granted' : 'denied');
  } catch {
    set('denied');
  }
  return tiltState();
};

export const listenTilt = (read: (tilt: Tilt) => void): (() => void) => {
  let stop = () => {};
  const start = () => {
    stop();
    if (tiltState() !== 'granted') return;
    const handler = (event: DeviceOrientationEvent) => {
      if (event.beta === null || event.gamma === null) return;
      read(upright(event.beta, event.gamma));
    };
    window.addEventListener('deviceorientation', handler);
    stop = () => window.removeEventListener('deviceorientation', handler);
  };
  start();
  const unwatch = watchTiltState(start);
  return () => {
    unwatch();
    stop();
  };
};

const upright = (beta: number, gamma: number): Tilt => {
  const angle = screen.orientation?.angle ?? 0;
  if (angle === 90) return { beta: -gamma, gamma: beta };
  if (angle === 270 || angle === -90) return { beta: gamma, gamma: -beta };
  return { beta, gamma };
};
