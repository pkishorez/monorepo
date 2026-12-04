import { useCallback, useEffect, useRef } from 'react';

export function usePendingPress(pending: boolean) {
  const waiting = useRef<Array<() => void>>([]);
  useEffect(() => {
    if (pending) return;
    for (const done of waiting.current.splice(0)) done();
  }, [pending]);
  return useCallback(
    (act: () => void) => () =>
      new Promise<void>((done) => {
        waiting.current.push(done);
        act();
      }),
    [],
  );
}
