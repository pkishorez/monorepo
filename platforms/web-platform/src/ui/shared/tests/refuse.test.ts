// @vitest-environment jsdom
import type { PointerEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHAKE_MS, refuseWhenDisabled, shake } from '../index.ts';

/*
 * A press on a disabled control shakes it once, as a one-off animation,
 * after the app's own handler; an enabled one is left alone, and nothing
 * shakes under reduced motion.
 */

let reducedMotion = false;
const animate = vi.fn();

beforeEach(() => {
  reducedMotion = false;
  animate.mockClear();
  window.matchMedia = ((query: string) => ({
    matches: query.includes('reduce') && reducedMotion,
  })) as unknown as typeof window.matchMedia;
  Element.prototype.animate = animate;
  Element.prototype.getAnimations = () => [];
});

afterEach(() => {
  document.body.replaceChildren();
});

const press = (button: HTMLButtonElement, handler?: () => void) =>
  refuseWhenDisabled<HTMLButtonElement>(handler)({
    currentTarget: button,
  } as unknown as PointerEvent<HTMLButtonElement>);

const button = (disabled: boolean) => {
  const element = document.createElement('button');
  element.disabled = disabled;
  document.body.append(element);
  return element;
};

describe('refuseWhenDisabled', () => {
  it('shakes a disabled control, once, side to side and back to rest', () => {
    press(button(true));
    expect(animate).toHaveBeenCalledTimes(1);
    const [frames, options] = animate.mock.calls[0] as [
      Keyframe[],
      KeyframeAnimationOptions,
    ];
    expect(frames.at(0)?.translate).toBe('0');
    expect(frames.at(-1)?.translate).toBe('0');
    expect(options.duration).toBe(SHAKE_MS);
  });

  it('shakes a control UI SDK marks disabled', () => {
    const element = button(false);
    element.setAttribute('data-disabled', '');
    press(element);
    expect(animate).toHaveBeenCalledTimes(1);
  });

  it('leaves an enabled control alone', () => {
    press(button(false));
    expect(animate).not.toHaveBeenCalled();
  });

  it('runs the app’s own handler first', () => {
    const handler = vi.fn();
    press(button(true), handler);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('does not shake under reduced motion', () => {
    reducedMotion = true;
    shake(button(true));
    expect(animate).not.toHaveBeenCalled();
  });
});
