import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  isMotionReduced,
  setReduceMotion,
  useReduceMotion,
} from '../../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const deviceSays = (reduced: boolean) => {
  const list = Object.assign(new EventTarget(), { matches: reduced });
  vi.stubGlobal('matchMedia', () => list);
  return (next: boolean) => {
    list.matches = next;
    list.dispatchEvent(new Event('change'));
  };
};

afterEach(() => {
  setReduceMotion('system');
  vi.unstubAllGlobals();
});

describe('reduced motion', () => {
  it.each([
    ['system', false, false],
    ['system', true, true],
    ['on', false, true],
    ['off', true, false],
  ] as const)(
    'with %s chosen, on a device that says %s, is %s',
    (choice, device, reduced) => {
      deviceSays(device);
      setReduceMotion(choice);
      expect(isMotionReduced()).toBe(reduced);
    },
  );

  it('redraws what reads it when the choice or the device changes', async () => {
    const change = deviceSays(false);
    const seen: Array<boolean> = [];
    function Probe() {
      seen.push(useReduceMotion());
      return null;
    }
    const root = createRoot(document.createElement('div'));
    act(() => root.render(<Probe />));
    act(() => change(true));
    await act(async () => setReduceMotion('off'));
    act(() => root.unmount());
    expect(seen).toEqual([false, true, false]);
  });
});
