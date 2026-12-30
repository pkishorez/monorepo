import { createContext, useCallback, useContext } from 'react';

export const ReducedMotion = createContext<boolean | undefined>(undefined);

export const useIsMotionReduced = () => {
  const given = useContext(ReducedMotion);
  return useCallback(
    () =>
      given ??
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true,
    [given],
  );
};
