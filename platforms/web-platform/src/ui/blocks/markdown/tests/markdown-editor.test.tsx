// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarkdownEditor } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * MarkdownEditor stands in as a plain textarea until TipTap is fetched,
 * then shows its Markdown formatted, with a toolbar, and gives back
 * Markdown as it changes.
 */

window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;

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
});

const draw = (value: string, onChange = vi.fn()) => {
  act(() =>
    root.render(
      <MarkdownEditor value={value} onChange={onChange} label="Letter" />,
    ),
  );
  return onChange;
};

/** Waits for TipTap to be fetched and drawn. */
const loaded = () =>
  act(async () => {
    await import('../editor/rich-editor.tsx');
    await new Promise((done) => setTimeout(done, 0));
  });

const words = () =>
  host.querySelector<HTMLElement>('[contenteditable][aria-label="Letter"]');

const button = (name: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);

describe('MarkdownEditor', () => {
  it('stands in as a textarea holding the Markdown, then formats it', async () => {
    draw('Some **bold**');
    await loaded();
    expect(words()?.querySelector('strong')?.textContent).toBe('bold');
    expect(host.querySelector('textarea')).toBeNull();
    expect(host.querySelector('[role="toolbar"]')).not.toBeNull();
  });

  it('gives back Markdown when the toolbar changes it', async () => {
    const onChange = draw('I love you');
    await loaded();
    act(() => button('Quote')!.click());
    expect(onChange).toHaveBeenLastCalledWith('> I love you');
    expect(button('Quote')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('loads a value given from outside in place of its own', async () => {
    draw('First');
    await loaded();
    draw('# Second');
    expect(words()?.querySelector('h1')?.textContent).toBe('Second');
  });
});
