// @vitest-environment jsdom
import { MotionGlobalConfig } from 'motion/react';
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dock, Stack, StackBack, StackScreen, useStack } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

const draw = (node: ReactNode) => act(() => root.render(node));
const layer = (name: string) =>
  host.querySelector<HTMLElement>(`[data-stack-layer="${name}"]`);

// jsdom has no PointerEvent: a MouseEvent with a pointer id stands in.
const pointer = (type: string, x: number) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: 300,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  layer('top')?.parentElement?.dispatchEvent(event);
};

// A swipe right across most of the screen, let go at once.
const swipeRight = () => {
  act(() => pointer('pointerdown', 50));
  for (const x of [150, 300, 450, 600, 750]) {
    act(() => vi.advanceTimersByTime(16));
    act(() => pointer('pointermove', x));
  }
  act(() => pointer('pointerup', 750));
  // The click a swipe's release would make is swallowed until a timer runs.
  act(() => vi.runOnlyPendingTimers());
};

// A swipe left across most of the screen, let go at once.
const swipeLeft = () => {
  const from = innerWidth - 20;
  act(() => pointer('pointerdown', from));
  for (const step of [1, 2, 3, 4, 5]) {
    act(() => vi.advanceTimersByTime(16));
    act(() => pointer('pointermove', from - step * 150));
  }
  act(() => pointer('pointerup', from - 750));
  act(() => vi.runOnlyPendingTimers());
};

const scroller = (name: string) =>
  layer(name)?.querySelector<HTMLElement>('[data-stack-scroll]');

/** An app with a history, as a router keeps one: back keeps what is ahead, a push drops it. */
function History({ start }: { readonly start: ReadonlyArray<string> }) {
  const [entries, setEntries] = useState(start);
  const [at, setAt] = useState(start.length - 1);
  const [move, setMove] = useState<'push' | 'back' | 'none'>('none');
  const screen = (name: string) => (
    <StackScreen title={name}>
      <p>{name}</p>
      {entries.indexOf(name) < entries.length - 1 || name === 'home' ? (
        <button
          type="button"
          onClick={() => {
            setMove('push');
            setEntries((all) => [...all.slice(0, at + 1), `${name}+`]);
            setAt((now) => now + 1);
          }}
        >
          open
        </button>
      ) : null}
    </StackScreen>
  );
  const top = entries[at]!;
  const below = entries[at - 1];
  const ahead = entries[at + 1];
  return (
    <Stack
      screen={top}
      move={move}
      below={below && screen(below)}
      ahead={ahead && screen(ahead)}
      onBack={() => {
        setMove('back');
        setAt((now) => now - 1);
      }}
      onForward={() => {
        setMove('push');
        setAt((now) => now + 1);
      }}
    >
      {screen(top)}
    </Stack>
  );
}

describe('StackScreen', () => {
  it('names the screen with the bar title when it has no large title', () => {
    draw(<StackScreen title="Connect">Body</StackScreen>);
    expect(host.querySelector('h1')?.textContent).toBe('Connect');
  });

  it('names it with the large title, and hides the bar title until it scrolls away', () => {
    draw(
      <StackScreen title="Ada-MacBook" largeTitle="Ada-MacBook">
        Body
      </StackScreen>,
    );
    const headings = host.querySelectorAll('h1');
    expect(headings).toHaveLength(1);
    const bar = host.querySelector('header [aria-hidden]') as HTMLElement;
    expect(bar.style.opacity).toBe('0');
  });

  it('puts the dock under the scroller, with the reason under its action', () => {
    draw(
      <StackScreen
        dock={
          <Dock reason="You’re offline.">
            <button type="button">Add</button>
          </Dock>
        }
      >
        Body
      </StackScreen>,
    );
    expect(host.textContent).toContain('You’re offline.');
    const scroller = host.querySelector('[data-stack-scroll]');
    expect(scroller?.nextElementSibling?.textContent).toContain('Add');
  });
});

describe('Stack', () => {
  it('draws the screen below inert, under the top one', () => {
    draw(
      <Stack screen="b" below={<p>Home</p>} onBack={() => {}}>
        <p>Computer</p>
      </Stack>,
    );
    expect(layer('below')?.hasAttribute('inert')).toBe(true);
    expect(layer('below')?.textContent).toBe('Home');
    expect(layer('top')?.textContent).toBe('Computer');
  });

  it('draws no layer below on the first screen', () => {
    draw(
      <Stack screen="a" onBack={() => {}}>
        <p>Home</p>
      </Stack>,
    );
    expect(layer('below')).toBeNull();
  });

  it('takes the top screen off and goes back when its back button is pressed', async () => {
    const onBack = vi.fn();
    draw(
      <Stack screen="b" below={<p>Home</p>} onBack={onBack}>
        <StackScreen start={<StackBack>Connect</StackBack>} />
      </Stack>,
    );
    await act(async () => {
      host.querySelector('button')?.click();
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('goes up through the app when nothing is below', () => {
    const onUp = vi.fn();
    draw(
      <Stack screen="b" onBack={() => {}}>
        <StackScreen start={<StackBack onUp={onUp}>Connect</StackBack>} />
      </Stack>,
    );
    act(() => host.querySelector('button')?.click());
    expect(onUp).toHaveBeenCalledOnce();
  });

  it('goes back the moment a swipe lets go, so the next screen can be taken at once', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    function App() {
      const [screens, setScreens] = useState(['home', 'computer', 'instance']);
      const top = screens[screens.length - 1]!;
      return (
        <Stack
          screen={top}
          move="back"
          below={<p>{screens[screens.length - 2]}</p>}
          onBack={() => setScreens((all) => all.slice(0, -1))}
        >
          <p>{top}</p>
        </Stack>
      );
    }
    draw(<App />);
    swipeRight();
    expect(layer('top')?.textContent).toBe('computer');
    expect(layer('leaving')?.textContent).toBe('instance');
    vi.useRealTimers();
  });

  it('draws the screen below scrolled where it was left, and opens it there again on back', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    draw(<History start={['home']} />);
    const list = scroller('top')!;
    act(() => {
      list.scrollTop = 300;
      list.dispatchEvent(new Event('scroll'));
    });
    act(() => layer('top')?.querySelector('button')?.click());
    expect(layer('top')?.textContent).toContain('home+');
    expect(scroller('top')?.scrollTop).toBe(0);
    expect(scroller('below')?.scrollTop).toBe(300);
    swipeRight();
    expect(layer('top')?.textContent).toContain('home');
    expect(scroller('top')?.scrollTop).toBe(300);
    vi.useRealTimers();
  });

  it('brings the screen just gone back from back in with a swipe left', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    draw(<History start={['home', 'computer']} />);
    expect(layer('ahead')).toBeNull();
    swipeRight();
    expect(layer('top')?.textContent).toContain('home');
    expect(layer('ahead')?.textContent).toContain('computer');
    expect(layer('ahead')?.hasAttribute('inert')).toBe(true);
    swipeLeft();
    expect(layer('top')?.textContent).toContain('computer');
    expect(layer('below')?.textContent).toContain('home');
    expect(layer('ahead')).toBeNull();
    vi.useRealTimers();
  });

  it('leaves a swipe left alone without a screen ahead', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const onForward = vi.fn();
    draw(
      <Stack
        screen="b"
        below={<p>Home</p>}
        onBack={() => {}}
        onForward={onForward}
      >
        <p>Top</p>
      </Stack>,
    );
    swipeLeft();
    expect(onForward).not.toHaveBeenCalled();
    expect(layer('top')?.textContent).toBe('Top');
    vi.useRealTimers();
  });

  it('goes back once for two quick swipes while the app is still moving', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    const onBack = vi.fn();
    draw(
      <Stack screen="c" below={<p>b</p>} onBack={onBack}>
        <p>c</p>
      </Stack>,
    );
    swipeRight();
    swipeRight();
    expect(onBack).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('drops the screen still sliding off when a push comes', () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'performance'] });
    draw(<History start={['home', 'computer']} />);
    swipeRight();
    expect(layer('leaving')?.textContent).toContain('computer');
    act(() => layer('top')?.querySelector('button')?.click());
    expect(layer('top')?.textContent).toContain('home+');
    expect(layer('leaving')?.textContent).toBe('');
    vi.useRealTimers();
  });

  it('knows a move back to a screen it has seen, though the app calls it none', () => {
    const names = ['a', 'b', 'c'];
    let go: (at: number, move: 'push' | 'none') => void = () => {};
    function Plain() {
      const [state, setState] = useState<{
        at: number;
        move: 'push' | 'none';
      }>({ at: 0, move: 'none' });
      go = (at, move) => setState({ at, move });
      const screen = (name: string) => (
        <StackScreen title={name}>
          <p>{name}</p>
        </StackScreen>
      );
      const { at, move } = state;
      return (
        <Stack
          screen={names[at]!}
          move={move}
          below={at > 0 && screen(names[at - 1]!)}
          onBack={() => {}}
        >
          {screen(names[at]!)}
        </Stack>
      );
    }
    const scrollTo = (top: number) =>
      act(() => {
        const list = scroller('top')!;
        list.scrollTop = top;
        list.dispatchEvent(new Event('scroll'));
      });
    draw(<Plain />);
    scrollTo(50);
    act(() => go(1, 'push'));
    scrollTo(120);
    act(() => go(2, 'push'));
    act(() => go(1, 'none'));
    expect(scroller('top')?.scrollTop).toBe(120);
    expect(scroller('below')?.scrollTop).toBe(50);
  });

  it('lets a screen go forward without a swipe', () => {
    const onForward = vi.fn();
    function Ahead() {
      const stack = useStack();
      return (
        <button
          type="button"
          disabled={!stack?.hasAhead}
          onClick={stack?.forward}
        >
          next
        </button>
      );
    }
    draw(
      <Stack
        screen="a"
        onBack={() => {}}
        ahead={<p>b</p>}
        onForward={onForward}
      >
        <Ahead />
      </Stack>,
    );
    act(() => layer('top')?.querySelector('button')?.click());
    expect(onForward).toHaveBeenCalledOnce();
  });

  it('keeps the screen below from steering the stack', () => {
    const onBack = vi.fn();
    draw(
      <Stack
        screen="b"
        below={<StackScreen start={<StackBack>Up</StackBack>} />}
        onBack={onBack}
      >
        <p>Top</p>
      </Stack>,
    );
    act(() => layer('below')?.querySelector('button')?.click());
    expect(onBack).not.toHaveBeenCalled();
  });
});
