import { useRef } from 'react';

export const useKept = <A>(value: A | null): A | null => {
  const kept = useRef(value);
  if (value !== null) kept.current = value;
  return kept.current;
};
