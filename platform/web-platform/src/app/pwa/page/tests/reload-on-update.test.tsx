import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PwaPrompts } from '../page.tsx';

const applyUpdate = vi.fn(() => Promise.resolve());
const seen = { status: { _tag: 'Ready' } as { _tag: string } };

vi.mock('@kestack/kabuki/pwa', async (actual) => ({
  ...(await actual<object>()),
  pwaIncluded: () => true,
  pwaName: () => 'Test',
}));

vi.mock('@kestack/kabuki/react/pwa', async (actual) => ({
  ...(await actual<object>()),
  useInstall: () => undefined,
  PwaProvider: (props: { readonly children?: unknown }) => props.children,
  usePwa: () => ({
    status: seen.status,
    version: { buildId: 'build-a', builtAt: null, commit: null },
    checkForUpdate: () => Promise.resolve(),
    applyUpdate,
  }),
}));

const { Pwa } = await import('../page.tsx');

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  applyUpdate.mockClear();
  sessionStorage.clear();
  seen.status = { _tag: 'Ready' };
});

const open = (prompts: PwaPrompts = { update: 'reload', install: 'off' }) => {
  const host = document.createElement('div');
  const root = createRoot(host);
  const render = () =>
    act(() =>
      root.render(
        <Pwa prompts={prompts}>
          <p>app</p>
        </Pwa>,
      ),
    );
  render();
  return {
    host,
    render,
    close: () => act(() => root.unmount()),
  };
};

describe("Pwa with prompts.update 'reload'", () => {
  it('takes a new version as soon as it is ready, and asks nothing', () => {
    const page = open();
    expect(applyUpdate).not.toHaveBeenCalled();
    seen.status = { _tag: 'UpdateReady' };
    page.render();
    expect(applyUpdate).toHaveBeenCalledTimes(1);
    expect(page.host.textContent).toBe('app');
    expect(document.body.textContent).not.toContain('Reload');
    page.close();
  });

  it('does not take it again when the page comes back on the same build with the update still waiting', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    seen.status = { _tag: 'UpdateReady' };
    const first = open();
    first.close();
    expect(applyUpdate).toHaveBeenCalledTimes(1);
    const reloaded = open();
    expect(applyUpdate).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    reloaded.close();
    warn.mockRestore();
  });
});

describe('Pwa with no update prompt asked for', () => {
  it('neither asks nor reloads when a new version is ready', () => {
    const page = open({ install: 'off' });
    seen.status = { _tag: 'UpdateReady' };
    page.render();
    expect(applyUpdate).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain('A new version');
    page.close();
  });
});
