// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CopyButton, TOLD_MS } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * CopyButton copies its text and says for a moment how that went, in
 * its icon and its name, then is a copy button again.
 */

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const press = () =>
  act(async () => host.querySelector<HTMLButtonElement>('button')!.click());

const name = () => host.querySelector('button')!.getAttribute('aria-label');

describe('CopyButton', () => {
  it('copies, says Copied, then is a copy button again', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    act(() =>
      root.render(<CopyButton text="npm i" label="Copy the command" />),
    );
    expect(name()).toBe('Copy the command');
    await press();
    expect(writeText).toHaveBeenCalledWith('npm i');
    expect(name()).toBe('Copied');
    act(() => vi.advanceTimersByTime(TOLD_MS));
    expect(name()).toBe('Copy the command');
  });

  it('makes its text at the press when given a function', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    act(() => root.render(<CopyButton text={() => 'made'} label="Copy" />));
    await press();
    expect(writeText).toHaveBeenCalledWith('made');
  });

  it('says so where there is no clipboard', async () => {
    vi.stubGlobal('navigator', {});
    act(() => root.render(<CopyButton text="x" label="Copy" />));
    await press();
    expect(name()).toBe('Couldn’t copy');
  });

  it('shows its words, which turn to Copied, and needs no name then', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: () => Promise.resolve() },
    });
    act(() =>
      root.render(
        <CopyButton text="log" label="Copy the log">
          Copy the log
        </CopyButton>,
      ),
    );
    expect(name()).toBeNull();
    expect(host.textContent).toBe('Copy the log');
    await press();
    expect(host.textContent).toBe('Copied');
  });
});
