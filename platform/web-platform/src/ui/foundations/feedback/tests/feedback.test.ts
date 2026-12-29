import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOMENTS, feedback, onFeedback } from '../index.ts';

const vibrate = vi.fn();

afterEach(() => {
  vi.unstubAllGlobals();
  vibrate.mockClear();
});

describe('feedback', () => {
  it('leaves every moment to the app that listens, and buzzes only when none does', () => {
    vi.stubGlobal('navigator', { vibrate });
    const heard = vi.fn();
    const stop = onFeedback(heard);
    for (const moment of MOMENTS) feedback(moment);
    expect(heard.mock.calls.flat()).toEqual([...MOMENTS]);
    expect(vibrate).not.toHaveBeenCalled();
    stop();
    for (const moment of MOMENTS) feedback(moment);
    expect(heard).toHaveBeenCalledTimes(MOMENTS.length);
    expect(vibrate).toHaveBeenCalledTimes(1);
  });
});
