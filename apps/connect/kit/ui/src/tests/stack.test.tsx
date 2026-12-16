import { act, useContext, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MotionContext, useMotionValue } from 'motion/react';
import { GestureProvider } from '@kestack/use-gesture';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  Frame,
  PageContext,
  PageShell,
  PageStack,
} from '../actor-page/view/shared/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
});

const parents: Array<unknown> = [];

function MotionParent() {
  parents.push(useContext(MotionContext).visualElement?.parent);
  return null;
}

const onBack = vi.fn();
const onDeeperBack = vi.fn();

function App({
  open,
  deeper,
}: {
  readonly open: boolean;
  readonly deeper: boolean;
}) {
  const [end, setEnd] = useState<HTMLElement | null>(null);
  const [layers, setLayers] = useState<HTMLElement | null>(null);
  const [covered, setCovered] = useState(false);
  const slid = useMotionValue('0%');
  return (
    <GestureProvider>
      <PageContext
        value={{
          end,
          layers,
          slid,
          computer: null,
          scrolled: () => {},
          covered: setCovered,
          chat: null,
        }}
      >
        <Frame
          title={<h1>Shelf</h1>}
          end={setEnd}
          layers={setLayers}
          slid={slid}
          covered={covered}
        >
          <PageStack over={<button type="button">Delete</button>}>
            <PageShell end={<button type="button">Search</button>}>
              <button type="button">Open</button>
            </PageShell>
            {open && (
              <PageShell
                inner={{ title: 'A book', line: 'Read', back: 'Shelf', onBack }}
                end={<button type="button">More</button>}
              >
                Once upon a time
                <MotionParent />
              </PageShell>
            )}
            {deeper && (
              <PageShell
                inner={{
                  title: 'A chapter',
                  line: 'Read',
                  back: 'the book',
                  onBack: onDeeperBack,
                }}
              >
                It was a dark night
              </PageShell>
            )}
          </PageStack>
        </Frame>
      </PageContext>
    </GestureProvider>
  );
}

const draw = (open: boolean, deeper = false) =>
  act(async () => {
    root.render(<App open={open} deeper={deeper} />);
  });

const button = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (each) => (each.getAttribute('aria-label') ?? each.textContent) === name,
  );

it('opens a whole page over the one before, with its own title and buttons', async () => {
  await draw(false);
  expect(button('Search')).toBeDefined();
  await draw(true);
  const title = [...document.querySelectorAll('h1')].find(
    (each) => each.textContent === 'A book',
  )!;
  const page = title.closest('[tabindex="-1"]')!;
  expect(page.contains(button('More')!)).toBe(true);
  expect(page.textContent).toContain('Once upon a time');
  expect(page.contains(document.activeElement)).toBe(true);
  expect(button('Open')!.closest('[inert]')).not.toBeNull();
});

it('leaves what opens over the pages in reach, whichever page is open', async () => {
  await draw(false);
  expect(button('Delete')!.closest('[inert]')).toBeNull();
  await draw(true);
  expect(button('Delete')!.closest('[inert]')).toBeNull();
  expect(button('Open')!.closest('[inert]')).not.toBeNull();
});

it('goes back by its button and by Escape, unless something is open over it', async () => {
  onBack.mockClear();
  await draw(true);
  act(() => button('Back to Shelf')!.click());
  expect(onBack).toHaveBeenCalledTimes(1);
  const escape = () =>
    act(
      () =>
        void window.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape' }),
        ),
    );
  escape();
  expect(onBack).toHaveBeenCalledTimes(2);
  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  document.body.append(menu);
  escape();
  expect(onBack).toHaveBeenCalledTimes(2);
});

it('leaves, however it was closed, and gives the page below back at once', async () => {
  await draw(false);
  const open = button('Open')!;
  open.focus();
  await draw(true);
  await draw(false);
  expect(button('Open')!.closest('[inert]')).toBeNull();
  await vi.waitFor(async () => {
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(host.textContent).not.toContain('Once upon a time');
  });
  expect(document.activeElement).toBe(open);
});

const gonePast = (text: string) =>
  vi.waitFor(async () => {
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(host.textContent).not.toContain(text);
  });

it('gives the page below back while the one over it still leaves', async () => {
  onBack.mockClear();
  await draw(true, true);
  const below = button('Back to Shelf')!;
  expect(below.closest('[inert]')).not.toBeNull();
  await draw(true, false);
  expect(host.textContent).toContain('It was a dark night');
  expect(below.closest('[inert]')).toBeNull();
  expect(button('Back to the book')!.closest('[inert]')).not.toBeNull();
  act(
    () =>
      void window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape' }),
      ),
  );
  expect(onBack).toHaveBeenCalledTimes(1);
});

it('lets two pages leave at once', async () => {
  await draw(true, true);
  await draw(true, false);
  await draw(false, false);
  expect(host.textContent).toContain('Once upon a time');
  expect(host.textContent).toContain('It was a dark night');
  expect(button('Open')!.closest('[inert]')).toBeNull();
  await gonePast('It was a dark night');
  await gonePast('Once upon a time');
});

it('keeps a page clear of the slide of the page under it, so its rows never jump', async () => {
  parents.length = 0;
  await draw(true);
  expect(parents.length).toBeGreaterThan(0);
  expect(parents.every((parent) => parent === undefined)).toBe(true);
});
