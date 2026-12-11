import { Schema } from 'effect';
import {
  type FrameInsets,
  FrameInsetsAsked,
} from '@kestack/connect-protocol/frame';
import { frameBehind, post } from './elements.ts';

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
): FrameInsets | null =>
  frame.right <= frame.left || frame.bottom <= frame.top
    ? null
    : {
        _tag: 'FrameInsets',
        top: Math.max(0, screen.top - frame.top),
        right: Math.max(0, screen.right - (view.width - frame.right)),
        bottom: Math.max(0, screen.bottom - (view.height - frame.bottom)),
        left: Math.max(0, screen.left - frame.left),
      };

export const giveSpace = () => {
  const followed = new Set<HTMLIFrameElement>();
  const tell = (frame: HTMLIFrameElement) => {
    const insets = insetsOf(screenInsets(), frame.getBoundingClientRect(), {
      width: innerWidth,
      height: innerHeight,
    });
    if (insets !== null) post(frame, insets);
  };
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const frame = target as HTMLIFrameElement;
      if (frame.isConnected) tell(frame);
      else {
        followed.delete(frame);
        sizes.unobserve(frame);
      }
    }
  });
  const heard = (event: MessageEvent) => {
    if (!asked(event.data)) return;
    const frame = frameBehind(event);
    if (frame === null) return;
    tell(frame);
    if (followed.has(frame)) return;
    followed.add(frame);
    sizes.observe(frame);
  };
  const resized = () => followed.forEach(tell);
  addEventListener('message', heard);
  addEventListener('resize', resized);
  return () => {
    removeEventListener('message', heard);
    removeEventListener('resize', resized);
    sizes.disconnect();
  };
};
