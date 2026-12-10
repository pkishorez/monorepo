import { useEffect, useRef } from 'react';
import { Schema } from 'effect';
import {
  type FrameInsets,
  FrameInsetsAsked,
} from '@kestack/connect-protocol/forward';

const asked = Schema.is(FrameInsetsAsked);

const screenInsets = () => {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(probe);
  const style = getComputedStyle(probe);
  const found = {
    top: parseFloat(style.paddingTop) || 0,
    right: parseFloat(style.paddingRight) || 0,
    bottom: parseFloat(style.paddingBottom) || 0,
    left: parseFloat(style.paddingLeft) || 0,
  };
  probe.remove();
  return found;
};

export const insetsOf = (
  screen: Omit<FrameInsets, '_tag'>,
  frame: {
    readonly top: number;
    readonly right: number;
    readonly bottom: number;
    readonly left: number;
  },
  view: { readonly width: number; readonly height: number },
): FrameInsets => ({
  _tag: 'FrameInsets',
  top: Math.max(0, screen.top - frame.top),
  right: Math.max(0, screen.right - (view.width - frame.right)),
  bottom: Math.max(0, screen.bottom - (view.height - frame.bottom)),
  left: Math.max(0, screen.left - frame.left),
});

export function useFrameInsets(url: string | null) {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    if (url === null) return;
    const origin = new URL(url).origin;
    const tell = () => {
      const target = frame.current;
      if (target?.contentWindow == null) return;
      const insets = insetsOf(screenInsets(), target.getBoundingClientRect(), {
        width: innerWidth,
        height: innerHeight,
      });
      target.contentWindow.postMessage(insets, origin);
    };
    const heard = (event: MessageEvent) => {
      if (event.source === frame.current?.contentWindow && asked(event.data))
        tell();
    };
    addEventListener('message', heard);
    addEventListener('resize', tell);
    return () => {
      removeEventListener('message', heard);
      removeEventListener('resize', tell);
    };
  }, [url]);
  return frame;
}
