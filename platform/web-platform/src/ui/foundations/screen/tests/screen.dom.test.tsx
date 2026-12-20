import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useLarge } from '../../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const screenOf = (wide: boolean) => {
  const list = Object.assign(new EventTarget(), { matches: wide });
  vi.stubGlobal('matchMedia', () => list);
  return (next: boolean) => {
    list.matches = next;
    list.dispatchEvent(new Event('change'));
  };
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useLarge', () => {
  it('is whether the screen is md or wider, and follows it as it changes', () => {
    const resize = screenOf(false);
    const seen: Array<boolean> = [];
    function Probe() {
      seen.push(useLarge());
      return null;
    }
    const root = createRoot(document.createElement('div'));
    act(() => root.render(<Probe />));
    act(() => resize(true));
    act(() => root.unmount());
    expect(seen).toEqual([false, true]);
  });
});
