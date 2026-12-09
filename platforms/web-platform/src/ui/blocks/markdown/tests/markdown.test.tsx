// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Markdown } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Markdown draws calm prose a block at a time: code through the Code
 * block, highlighted once its block has finished arriving; pictures that
 * open in the Gallery; videos that play in place; links that leave the
 * app in a new tab; and a paragraph of bold words as a section's label.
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
  vi.unstubAllGlobals();
});

const draw = (text: string, props: { streaming?: boolean } = {}) =>
  act(() => root.render(<Markdown {...props}>{text}</Markdown>));

const button = (name: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`);

/** Waits for a language's parser to load and the code to be drawn again. */
const settle = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 50));
  });

const FENCED = '```ts\nconst a = 1;\nconst b = 2;\n```';

describe('a code block', () => {
  it('is the Code block, and copies its code without the newline that ends it', async () => {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    draw(FENCED);
    expect(host.querySelector('[data-slot="code"]')).not.toBeNull();
    await act(async () => button('Copy the code')!.click());
    expect(writeText).toHaveBeenCalledWith('const a = 1;\nconst b = 2;');
    expect(button('Copied')).not.toBeNull();
  });

  it('is highlighted once its block has finished arriving', async () => {
    draw(FENCED.slice(0, -4), { streaming: true });
    await settle();
    expect(host.querySelector('code span span')).toBeNull();
    draw(FENCED, { streaming: false });
    await settle();
    expect(host.querySelector('code span span')?.textContent).toBe('const');
  });

  it('highlights the blocks before the one still arriving', async () => {
    draw(`${FENCED}\n\nMore words`, { streaming: true });
    await settle();
    expect(host.querySelector('code span span')?.textContent).toBe('const');
  });
});

describe('inline code', () => {
  it('has nothing to copy it', () => {
    draw('Run `ls` first');
    expect(host.querySelector('code')?.textContent).toBe('ls');
    expect(host.querySelector('button')).toBeNull();
  });
});

describe('a picture', () => {
  it('opens in the gallery, out of a paragraph of its own', () => {
    draw('![The river](/river.jpg)');
    const item = host.querySelector('[role="button"][aria-label="The river"]');
    expect(item?.querySelector('img')?.getAttribute('src')).toBe('/river.jpg');
    expect(host.querySelector('p')).toBeNull();
  });

  it('plays in place when it is a video', () => {
    draw('![A demo](/demo.mp4)');
    const video = host.querySelector('video')!;
    expect(video.getAttribute('src')).toBe('/demo.mp4');
    expect(video.hasAttribute('controls')).toBe(true);
    expect(host.querySelector('[role="button"]')).toBeNull();
  });
});

describe('a link', () => {
  it('opens a page away in a new tab, telling it nothing', () => {
    draw('[Docs](https://example.com/d)');
    const link = host.querySelector('a')!;
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noreferrer');
  });

  it('stays in the tab for a link within the app', () => {
    draw('[Up](#top)');
    expect(host.querySelector('a')!.hasAttribute('target')).toBe(false);
  });

  it('leaves the click to the app when it takes it over', () => {
    const onLinkClick = vi.fn(() => true);
    act(() =>
      root.render(
        <Markdown onLinkClick={onLinkClick}>
          {'[Docs](https://example.com/d)'}
        </Markdown>,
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
    draw('**Start here**\n\n**Order:** 1 then 2\n\n**Next**:');
    const labels = [...host.querySelectorAll('p[data-label]')].map(
      (label) => label.textContent,
    );
    expect(labels).toEqual(['Start here', 'Next:']);
  });

  it('leads a list a model wrote straight under it', () => {
    draw('**Verifiability**\n2. one\n3. two');
    expect(host.querySelector('ol')?.getAttribute('start')).toBe('2');
    expect(host.querySelectorAll('li')).toHaveLength(2);
  });
});

describe('its blocks', () => {
  it('are each wrapped, from the first asked for', () => {
    act(() =>
      root.render(
        <Markdown
          from={1}
          block={(at, drawn) => <section data-at={at}>{drawn}</section>}
        >
          {'One.\n\nTwo.\n\nThree.'}
        </Markdown>,
      ),
    );
    const sections = [...host.querySelectorAll('section')];
    expect(sections.map((each) => each.dataset.at)).toEqual(['1', '2']);
    expect(sections.map((each) => each.textContent)).toEqual([
      'Two.',
      'Three.',
    ]);
  });

  it('leave nothing after the last, so its margin is the one taken away', () => {
    draw('One.\n\nTwo.');
    const prose = host.firstElementChild!;
    expect(prose.lastElementChild?.textContent).toBe('Two.');
  });
});

describe('a single newline', () => {
  it('runs on as a space, and breaks the line with breaks', () => {
    draw('Dear Sam,\nI hope');
    expect(host.querySelector('br')).toBeNull();
    act(() => root.render(<Markdown breaks>{'Dear Sam,\nI hope'}</Markdown>));
    expect(host.querySelector('p br')).not.toBeNull();
  });
});
