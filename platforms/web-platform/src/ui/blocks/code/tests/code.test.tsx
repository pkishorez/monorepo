// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Code, Diff } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Code draws source in a quiet box with a way to copy it, highlighted
 * once on screen and finished; Diff draws a change a row per line, each
 * marked and numbered.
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
});

const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 50));
  });

describe('Code', () => {
  it('shows its source whole, a newline at its end left off', async () => {
    act(() => root.render(<Code language="ts">{'let a = 1;\nlet b;\n'}</Code>));
    await settle();
    expect(host.querySelector('code')?.textContent).toBe('let a = 1;\nlet b;');
    expect(host.querySelector('code span span')?.className).toBe(
      'text-(--code-keyword)',
    );
  });

  it('stays plain while it streams, and with no language it knows', async () => {
    act(() =>
      root.render(
        <>
          <Code language="ts" streaming>
            {'let a'}
          </Code>
          <Code language="nonsense">{'let a'}</Code>
        </>,
      ),
    );
    await settle();
    expect(host.querySelector('code span span')).toBeNull();
  });

  it('copies its source, and says when the clipboard refuses', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('denied')));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    act(() => root.render(<Code>{'echo hi\n'}</Code>));
    await act(async () =>
      host.querySelector<HTMLButtonElement>('button')!.click(),
    );
    expect(writeText).toHaveBeenCalledWith('echo hi');
    expect(host.querySelector('button')?.getAttribute('aria-label')).toBe(
      'Couldn’t copy',
    );
  });

  it('has no copy button when asked', () => {
    act(() => root.render(<Code copy={false}>{'x'}</Code>));
    expect(host.querySelector('button')).toBeNull();
  });
});

describe('Diff', () => {
  const rows = () =>
    [...host.querySelectorAll<HTMLElement>('[data-kind]')].map(
      (row) => `${row.dataset.kind} ${row.firstElementChild?.textContent}`,
    );

  it('draws a row per line, numbered in the text it is in', () => {
    act(() =>
      root.render(<Diff before={'a\nb\nc'} after={'a\nB\nc'} language="ts" />),
    );
    expect(rows()).toEqual(['context 1', 'removed 2', 'added 2', 'context 3']);
  });

  it('reads a patch, with a gap between its hunks', () => {
    act(() =>
      root.render(<Diff patch={'@@ -1 +1 @@\n-a\n+b\n@@ -9 +9 @@\n-y\n+z'} />),
    );
    expect(rows()).toEqual(['removed 1', 'added 1', 'removed 9', 'added 9']);
    expect(
      host.querySelector('[aria-label="Unchanged lines left out"]'),
    ).not.toBeNull();
  });

  it('says so when nothing changed', () => {
    act(() => root.render(<Diff before="same" after="same" />));
    expect(host.textContent).toBe('No changes.');
  });
});
