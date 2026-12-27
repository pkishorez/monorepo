import { GestureProvider } from '@kestack/use-gesture';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stack, StackNext, StackScreen, useStackOpen } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

const changes = vi.fn();
const SETTLED_MS = 500;
const DRAWN_MS = 50;

function Probe({ name }: { readonly name: string }) {
  return <input id={name} data-open={useStackOpen()} />;
}

function Kept() {
  const [at, setAt] = useState(2);
  const [isVideoOpen, setIsVideoOpen] = useState(true);
  const changed = (level: number) => (open: boolean) => {
    changes(level, open);
    setAt(open ? level : level - 1);
  };
  return (
    <GestureProvider>
      <Stack>
        <StackScreen>
          <p id="list" />
          <button id="close" onClick={() => setIsVideoOpen(false)} />
        </StackScreen>
        <StackNext open={at >= 1 && isVideoOpen} onOpenChange={changed(1)}>
          <Stack>
            <StackScreen>
              <Probe name="video" />
            </StackScreen>
            <StackNext open={at >= 2} onOpenChange={changed(2)}>
              <Probe name="transcript" />
            </StackNext>
          </Stack>
        </StackNext>
      </Stack>
    </GestureProvider>
  );
}

const get = (selector: string) => host.querySelector<HTMLElement>(selector)!;
const wait = (ms: number) =>
  act(() => new Promise<void>((done) => setTimeout(done, ms)));
const isOpen = (name: string) => get(`#${name}`).dataset.open === 'true';
const sheetOf = (name: string) =>
  get(`#${name}`).closest<HTMLElement>('[data-slot=stack-over]')!;
const escape = async () => {
  act(() => {
    dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }),
    );
  });
  await wait(SETTLED_MS);
};

const TOUCHES = { down: 'touchstart', move: 'touchmove', up: 'touchend' };
const finger = async (
  kind: keyof typeof TOUCHES,
  on: string,
  clientX: number,
) => {
  const target = get(on);
  const at = { bubbles: true, cancelable: true, clientX, clientY: 300 };
  const point = { identifier: 1, target, clientX, clientY: 300 };
  act(() => {
    target.dispatchEvent(
      Object.assign(new MouseEvent(`pointer${kind}`, at), {
        pointerId: 1,
        pointerType: 'touch',
      }),
    );
    target.dispatchEvent(
      Object.assign(new Event(TOUCHES[kind], at), {
        touches: kind === 'up' ? [] : [point],
        changedTouches: [point],
      }),
    );
  });
  await wait(DRAWN_MS);
};
const swipe = async (on: string, xs: ReadonlyArray<number>) => {
  await finger('down', on, xs[0]!);
  for (const x of xs.slice(1)) await finger('move', on, x);
  await finger('up', on, xs.at(-1)!);
  await wait(SETTLED_MS);
};
const RIGHT = [20, 60, 300, 700];
const LEFT = [700, 660, 400, 20];

beforeEach(() => {
  changes.mockReset();
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  act(() => root.render(<Kept />));
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

describe('Stack with screens that are kept', () => {
  it('closes them one by one with swipes right, and brings them back with swipes left', async () => {
    const video = get('#video');
    await swipe('#transcript', RIGHT);
    expect(isOpen('transcript')).toBe(false);
    expect(isOpen('video')).toBe(true);
    await swipe('#video', RIGHT);
    expect(isOpen('video')).toBe(false);
    await swipe('#list', LEFT);
    expect(isOpen('video')).toBe(true);
    expect(isOpen('transcript')).toBe(false);
    await swipe('#video', LEFT);
    expect(isOpen('transcript')).toBe(true);
    expect(sheetOf('transcript').style.transform).toBe('none');
    expect(get('#video')).toBe(video);
    expect(changes.mock.calls).toEqual([
      [2, false],
      [1, false],
      [1, true],
      [2, true],
    ]);
  });

  it('draws one in from its sliver under the finger, and back to it when let go of early', async () => {
    await escape();
    await wait(SETTLED_MS);
    const sheet = sheetOf('transcript');
    const sliver = `translateX(${innerWidth - 12}px)`;
    expect(sheet.style.transform).toBe(sliver);
    expect(sheet.style.visibility).toBe('inherit');
    await finger('down', '#video', 700);
    await finger('move', '#video', 660);
    await finger('move', '#video', 600);
    expect(sheet.style.transform).toBe(`translateX(${innerWidth - 112}px)`);
    expect(isOpen('transcript')).toBe(false);
    await finger('move', '#video', 640);
    await finger('up', '#video', 640);
    await wait(SETTLED_MS);
    expect(sheet.style.transform).toBe(sliver);
    expect(changes.mock.calls).toEqual([[2, false]]);
  });

  it('leaves no sliver on a wide screen', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    act(() => root.render(<Kept key="wide" />));
    await escape();
    expect(sheetOf('transcript').style.visibility).toBe('hidden');
  });

  it('leaves Esc to the newest that is open', async () => {
    await escape();
    await escape();
    await escape();
    expect(changes.mock.calls).toEqual([
      [2, false],
      [1, false],
    ]);
  });

  it('is closed for all in it when an earlier one closes', async () => {
    act(() => root.render(<Kept key="again" />));
    await wait(DRAWN_MS);
    expect(isOpen('transcript')).toBe(true);
    act(() => get('#close').click());
    await wait(SETTLED_MS);
    expect(isOpen('video')).toBe(false);
    expect(isOpen('transcript')).toBe(false);
  });
});
