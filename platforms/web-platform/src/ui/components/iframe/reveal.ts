import { useEffect, useRef, useState } from 'react';

/** How long a page may take to be ready before the fallback shows. */
export const FALLBACK_AFTER_MS = 100;

/** How long the fallback stays once it shows, so it never blinks. */
export const FALLBACK_LEAST_MS = 300;

/** How long the page takes to fade in, and the fallback to fade out. */
export const FADE_MS = 200;

type Phase = 'waiting' | 'loading' | 'shown' | 'settled';

/**
 * What the box shows as its page becomes ready. A page ready within
 * `FALLBACK_AFTER_MS` just fades in. Past that the fallback shows, for
 * `FALLBACK_LEAST_MS` at least, and then gives way to the page. A page no
 * longer ready, as one that reloads, starts again. `settled` is after the
 * fade, when the fallback can go.
 */
export function useReveal(ready: boolean): Phase {
  const [phase, setPhase] = useState<Phase>('waiting');
  const since = useRef(0);

  useEffect(() => {
    if (!ready) {
      since.current = 0;
      setPhase('waiting');
      const timer = setTimeout(() => {
        since.current = Date.now();
        setPhase('loading');
      }, FALLBACK_AFTER_MS);
      return () => {
        clearTimeout(timer);
      };
    }
    const shownFor =
      since.current === 0 ? Infinity : Date.now() - since.current;
    const left = Math.max(0, FALLBACK_LEAST_MS - shownFor);
    const show = setTimeout(() => setPhase('shown'), left);
    const settle = setTimeout(() => setPhase('settled'), left + FADE_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(settle);
    };
  }, [ready]);

  return !ready && (phase === 'shown' || phase === 'settled')
    ? 'waiting'
    : phase;
}
