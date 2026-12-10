import { Option, Schema } from 'effect';
import {
  FrameInsets,
  type FrameInsetsAsked,
} from '@kestack/connect-protocol/forward';

const EDGES = ['top', 'right', 'bottom', 'left'] as const;

const MOST = 200;

const decode = Schema.decodeUnknownOption(FrameInsets);

const room = (value: number) => Math.min(MOST, Math.max(0, value));

export const followFrameInsets = (): (() => void) => {
  if (typeof window === 'undefined' || window.parent === window)
    return () => {};
  const heard = (event: MessageEvent) => {
    if (event.source !== window.parent) return;
    const insets = decode(event.data);
    if (Option.isNone(insets)) return;
    const style = document.documentElement.style;
    for (const edge of EDGES)
      style.setProperty(`--safe-${edge}`, `${room(insets.value[edge])}px`);
  };
  addEventListener('message', heard);
  const asked: FrameInsetsAsked = { _tag: 'FrameInsetsAsked' };
  window.parent.postMessage(asked, '*');
  return () => removeEventListener('message', heard);
};
