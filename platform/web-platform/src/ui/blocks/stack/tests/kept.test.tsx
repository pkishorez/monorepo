import { GestureProvider } from '@kestack/use-gesture';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '../../../components/tabs/index.ts';
import {
  Stack,
  StackNext,
  StackOver,
  StackScreen,
  useStackOpen,
} from '../index.ts';

vi.hoisted(() =>
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'Date',
    ],
  }),
);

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
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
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
    await vi.waitFor(() =>
      expect(sheetOf('transcript').style.transform).toBe('none'),
    );
    expect(get('#video')).toBe(video);
    expect(changes.mock.calls).toEqual([
      [2, false],
      [1, false],
      [1, true],
      [2, true],
    ]);
  });

  it('draws one in under the finger, and hides it again when let go of early', async () => {
    await escape();
    const sheet = sheetOf('transcript');
    expect(sheet.style.visibility).toBe('hidden');
    await finger('down', '#video', 700);
    await finger('move', '#video', 660);
    await finger('move', '#video', 600);
    expect(sheet.style.visibility).toBe('inherit');
    expect(sheet.style.transform).toBe(`translateX(${innerWidth - 100}px)`);
    expect(isOpen('transcript')).toBe(false);
    await finger('move', '#video', 640);
    await finger('up', '#video', 640);
    await wait(SETTLED_MS);
    expect(sheet.style.visibility).toBe('hidden');
    expect(changes.mock.calls).toEqual([[2, false]]);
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

function Tabbed({ hasThing }: { readonly hasThing: boolean }) {
  const [over, setOver] = useState<HTMLElement | null>(null);
  return (
    <GestureProvider>
      <StackOver element={over}>
        <Stack>
          <StackScreen>
            <p id="header" />
            <Tabs defaultValue="chats" onValueChange={(tab) => tabs(tab)}>
              <TabsList>
                <TabsTab value="chats">Chats</TabsTab>
                <TabsTab value="memory">Memory</TabsTab>
              </TabsList>
              <TabsPanels anywhere>
                <TabsPanel value="chats">Chats</TabsPanel>
                <TabsPanel value="memory">Memory</TabsPanel>
              </TabsPanels>
            </Tabs>
          </StackScreen>
          <StackNext open={false} onOpenChange={(open) => changes(1, open)}>
            {hasThing && <Probe name="thing" />}
          </StackNext>
        </Stack>
      </StackOver>
      <div id="over" ref={setOver} />
    </GestureProvider>
  );
}

const tabs = vi.fn();

describe('Tabs of a Stack screen that swipe from anywhere on it', () => {
  const draw = async (hasThing: boolean) => {
    tabs.mockReset();
    act(() => root.render(<Tabbed hasThing={hasThing} />));
    await wait(DRAWN_MS);
    const panels = get('[data-slot=tabs-panels]');
    Object.defineProperty(panels, 'clientWidth', { value: innerWidth });
    Object.defineProperty(panels, 'scrollWidth', { value: innerWidth * 2 });
    return panels;
  };

  it('moves them with a swipe left on the header', async () => {
    const panels = await draw(false);
    await finger('down', '#header', 700);
    await finger('move', '#header', 660);
    await finger('move', '#header', 400);
    expect(panels.scrollLeft).toBeGreaterThan(0);
    await finger('up', '#header', 400);
    expect(changes).not.toHaveBeenCalled();
  });

  it('brings the closed screen back first, while one is kept', async () => {
    const panels = await draw(true);
    await swipe('#header', LEFT);
    expect(panels.scrollLeft).toBe(0);
    expect(tabs).not.toHaveBeenCalled();
    expect(changes.mock.calls).toEqual([[1, true]]);
  });

  it('draws the next screen over the element it is given', async () => {
    await draw(true);
    expect(get('#over').contains(get('#thing'))).toBe(true);
  });
});
