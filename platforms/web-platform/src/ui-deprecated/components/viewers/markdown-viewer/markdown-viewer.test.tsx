// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarkdownViewer } from './markdown-viewer.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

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

const button = (name: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);

const FENCED = '```ts\nconst a = 1;\nconst b = 2;\n```';

describe('a code block', () => {
  it('copies its code, without the newline that ends it', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    act(() => root.render(<MarkdownViewer>{FENCED}</MarkdownViewer>));
    await act(async () => button('Copy the code')!.click());
    expect(writeText).toHaveBeenCalledWith('const a = 1;\nconst b = 2;');
    expect(button('Copied')).not.toBeNull();
  });

  it('says so when the clipboard refuses', async () => {
    const writeText = vi.fn(() => Promise.reject(new Error('denied')));
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    act(() => root.render(<MarkdownViewer>{FENCED}</MarkdownViewer>));
    await act(async () => button('Copy the code')!.click());
    expect(button("Couldn't copy")).not.toBeNull();
  });

  it('says so where there is no clipboard', async () => {
    vi.stubGlobal('navigator', {});
    act(() => root.render(<MarkdownViewer>{FENCED}</MarkdownViewer>));
    await act(async () => button('Copy the code')!.click());
    expect(button("Couldn't copy")).not.toBeNull();
  });
});

describe('inline code', () => {
  it('has nothing to copy it', () => {
    act(() => root.render(<MarkdownViewer>{'Run `ls` first'}</MarkdownViewer>));
    expect(host.querySelector('code')?.textContent).toBe('ls');
    expect(host.querySelector('button')).toBeNull();
  });
});

describe('a link', () => {
  it('opens a page away in a new tab, telling it nothing', () => {
    act(() =>
      root.render(
        <MarkdownViewer>{'[Docs](https://example.com/d)'}</MarkdownViewer>,
      ),
    );
    const link = host.querySelector('a')!;
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });

  it('stays in the tab for a link within the app', () => {
    act(() => root.render(<MarkdownViewer>{'[Up](#top)'}</MarkdownViewer>));
    expect(host.querySelector('a')!.hasAttribute('target')).toBe(false);
  });

  it('leaves the click to the app when it takes it over', () => {
    const onLinkClick = vi.fn(() => true);
    act(() =>
      root.render(
        <MarkdownViewer onLinkClick={onLinkClick}>
          {'[Docs](https://example.com/d)'}
        </MarkdownViewer>,
      ),
    );
    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    act(() => host.querySelector('a')!.dispatchEvent(click));
    expect(onLinkClick).toHaveBeenCalledWith('https://example.com/d');
    expect(click.defaultPrevented).toBe(true);
  });
});

describe('a paragraph of bold words alone', () => {
  it('is drawn as a section label, and one with words after it is not', () => {
    act(() =>
      root.render(
        <MarkdownViewer>
          {'**Start here**\n\n**Order:** 1 then 2\n\n**Next**:'}
        </MarkdownViewer>,
      ),
    );
    const labels = [...host.querySelectorAll('p[data-label]')].map(
      (label) => label.textContent,
    );
    expect(labels).toEqual(['Start here', 'Next:']);
  });

  it('leads a list a model wrote straight under it', () => {
    act(() =>
      root.render(
        <MarkdownViewer>{'**Verifiability**\n2. one\n3. two'}</MarkdownViewer>,
      ),
    );
    expect(host.querySelector('ol')?.getAttribute('start')).toBe('2');
    expect(host.querySelectorAll('li')).toHaveLength(2);
  });
});
