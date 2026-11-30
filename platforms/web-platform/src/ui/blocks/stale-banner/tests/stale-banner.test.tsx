// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { StaleBanner } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

describe('StaleBanner', () => {
  it('is a status region with its sentence, and runs its one action', () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    const retry = vi.fn();
    act(() =>
      root.render(
        <StaleBanner
          variant="failed"
          action={{ label: 'Retry', onClick: retry }}
        >
          Couldn’t refresh your Computers.
        </StaleBanner>,
      ),
    );
    const banner = host.querySelector('[role="status"]') as HTMLElement;
    expect(banner.dataset.variant).toBe('failed');
    expect(banner.textContent).toContain('Couldn’t refresh your Computers.');
    act(() => host.querySelector('button')?.click());
    expect(retry).toHaveBeenCalledOnce();
    act(() => root.unmount());
  });
});
