import type { PointerEvent } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SHAKE_MS, answerPress, shake } from '../index.ts';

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

const press = (
  button: HTMLButtonElement,
  handler?: () => void,
  onPress?: () => void,
) =>
  answerPress<HTMLButtonElement>(
    handler,
    onPress,
  )({
    currentTarget: button,
    button: 0,
  } as unknown as PointerEvent<HTMLButtonElement>);

const button = (disabled: boolean) => {
  const element = document.createElement('button');
  element.disabled = disabled;
  document.body.append(element);
  return element;
};

describe('answerPress', () => {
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

  it('shows even the quickest tap, and lets go of a press that scrolls at once', () => {
    vi.useFakeTimers();
    const element = button(false);
    const isShown = () => element.hasAttribute('data-pressed');
    press(element);
    dispatchEvent(new Event('pointerup'));
    vi.advanceTimersByTime(50);
    expect(isShown()).toBe(true);
    vi.advanceTimersByTime(200);
    expect(isShown()).toBe(false);
    press(element);
    dispatchEvent(new Event('pointercancel'));
    vi.advanceTimersByTime(0);
    expect(isShown()).toBe(false);
    vi.useRealTimers();
  });

  it('tells of a press only when it will do something', () => {
    const onPress = vi.fn();
    const pending = button(false);
    pending.setAttribute('data-pending', '');
    press(pending, undefined, onPress);
    pending.click();
    expect(onPress).not.toHaveBeenCalled();
    const enabled = button(false);
    press(enabled, undefined, onPress);
    enabled.click();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('tells of no press for a finger that scrolls, and of one for the tap after it', () => {
    const onPress = vi.fn();
    const element = button(false);
    press(element, undefined, onPress);
    dispatchEvent(new Event('pointercancel'));
    expect(onPress).not.toHaveBeenCalled();
    dispatchEvent(new Event('pointerdown'));
    press(element, undefined, onPress);
    element.click();
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
