import { useEffect } from 'react';
import type { FrameFills } from '@kestack/connect-protocol/frame';

const say = (fills: boolean) => {
  const said: FrameFills = { _tag: 'FrameFills', fills };
  if (window.parent !== window) window.parent.postMessage(said, '*');
};

export const useWholeScreen = (wanted: boolean): void =>
  useEffect(() => {
    if (!wanted) return;
    say(true);
    return () => say(false);
  }, [wanted]);
