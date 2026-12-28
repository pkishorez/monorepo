import { useRef } from 'react';

export const useKept = <T>(value: T | undefined): T | undefined => {
  const last = useRef(value);
  if (value !== undefined) last.current = value;
  return value ?? last.current;
};
