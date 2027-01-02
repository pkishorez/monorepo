import { GestureProvider } from '@kestack/use-gesture';
import { act, useState } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
  useTrailOpen,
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

const left = vi.fn();
const SETTLED_MS = 600;
const MEANT_MS = 150;

function Screens({
  first,
  align,
}: {
  readonly first: boolean;
  readonly align: 'start' | 'center';
}) {
  const [isOpen, setIsOpen] = useState(first);
  const [second, setSecond] = useState('Second');
  return (
    <GestureProvider>
      <Trail align={align}>
        <TrailScreen name="A screen">
          <button
            id="first"
            aria-current={isOpen ? 'page' : undefined}
            onClick={() => setIsOpen(true)}
          />
          <button id="another" onClick={() => setSecond('Another')} />
          <p id="text" />
        </TrailScreen>
        <TrailNext
          onOpenChange={() => {
            left();
            setIsOpen(false);
          }}
        >
          {isOpen && (
            <Trail>
              <TrailScreen name={second}>
                <div id="second">
                  <TrailBack label="Back to the list" />
                </div>
              </TrailScreen>
            </Trail>
          )}
        </TrailNext>
      </Trail>
    </GestureProvider>
  );
}

function Field() {
  return <input id="field" data-open={useTrailOpen()} />;
}

function Kept() {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <Trail>
      <TrailScreen name="A screen">
        <button id="open" onClick={() => setIsOpen(true)} />
      </TrailScreen>
      <TrailNext open={isOpen} onOpenChange={setIsOpen}>
        <Trail>
          <TrailScreen name="Kept">
            <TrailBack />
            <Field />
          </TrailScreen>
        </Trail>
      </TrailNext>
    </Trail>
  );
}

function Deep() {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <GestureProvider>
      <Trail>
        <TrailScreen name="A screen">
          <section id="part">
            <button id="open" onClick={() => setIsOpen(true)} />
            <TrailNext onOpenChange={setIsOpen}>
              {isOpen && (
                <Trail>
                  <TrailScreen name="Opened">
                    <div id="opened">
                      <TrailBack label="Back to the screen" />
                    </div>
                  </TrailScreen>
                </Trail>
              )}
            </TrailNext>
          </section>
        </TrailScreen>
      </Trail>
    </GestureProvider>
  );
}

const get = (selector: string) => host.querySelector<HTMLElement>(selector);
const later = () => get('[data-slot=stack-over]');
const shift = () => later()!.style.transform;
const wait = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const move = (to: string, clientX = 100) =>
  act(async () => {
    get(to)!.dispatchEvent(
      Object.assign(new MouseEvent('pointermove', { bubbles: true, clientX }), {
        pointerType: 'mouse',
      }),
    );
  });
const click = (selector: string) =>
  act(async () => {
    get(selector)!.click();
  });

const rightClick = (selector: string) =>
  act(async () =>
    get(selector)!.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true }),
    ),
  );

const show = async (
  width: number,
  { isWide = true, first = true, align = 'start' as 'start' | 'center' } = {},
) => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width')
      ? isWide
      : !query.includes('reduced-motion'),
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(width);
  act(() => root.render(<Screens first={first} align={align} />));
  await wait(0);
};

beforeEach(() => {
  left.mockReset();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  );
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const slid = () => get('[data-slot=trail-screens]')!.style.transform;
const Levels = ({
  from = 1,
  to,
}: {
  readonly from?: number;
  readonly to: number;
}): ReactNode => (
  <Trail>
    <TrailScreen name={`Level ${from}`}>
      <div id={`level-${from}`} />
    </TrailScreen>
    <TrailNext onOpenChange={left}>
      {from < to && <Levels from={from + 1} to={to} />}
    </TrailNext>
  </Trail>
);
const showLevels = async (width: number, to: number) => {
  await show(width);
  act(() =>
    root.render(
      <GestureProvider key="levels">
        <Levels to={to} />
      </GestureProvider>,
    ),
  );
  await wait(SETTLED_MS);
};
const strips = () =>
  [...host.querySelectorAll('[data-slot=trail-strip][data-shown]')].map(
    ({ textContent }) => textContent,
  );
const front = () => get('[data-front]')?.getAttribute('data-level');

describe('Trail', () => {
  it('lays the opened screen in front, and the first smaller behind it', async () => {
    await show(1200);
    await wait(SETTLED_MS);
    expect(front()).toBe('1');
    const first = get('[data-level="0"]')!;
    expect(first.hasAttribute('data-front')).toBe(false);
    expect(first.style.transform).toBe('scale(0.95)');
    expect(get('[data-level="1"]')!.style.transform).toBe('none');
  });

  it('draws a screen at its full size from the moment it opens', async () => {
    await show(1200, { first: false });
    await wait(SETTLED_MS);
    const drawn: Array<string> = [];
    const seen = new MutationObserver(() => {
      drawn.push(get('[data-level="1"]')?.style.transform ?? 'none');
    });
    seen.observe(host, { subtree: true, childList: true, attributes: true });
    await click('#first');
    await wait(SETTLED_MS);
    seen.disconnect();
    expect(new Set(drawn)).toEqual(new Set(['none']));
  });

  it('brings a screen to the front only for a cursor that rests on it', async () => {
    await show(1000);
    await move('#second', 700);
    await move('#first');
    await wait(10);
    await move('#second', 700);
    await wait(MEANT_MS);
    expect(front()).toBe('1');
    await move('#first');
    await wait(MEANT_MS);
    expect(front()).toBe('0');
    await move('#second', 900);
    await wait(MEANT_MS);
    expect(front()).toBe('1');
  });

  it('keeps the opened screen in front while the cursor is still where it was clicked', async () => {
    await show(1000, { first: false });
    await move('#first', 300);
    await click('#first');
    await move('#first', 310);
    await wait(MEANT_MS);
    expect(front()).toBe('1');
    await move('#second', 700);
    await move('#first', 300);
    await wait(MEANT_MS);
    expect(front()).toBe('0');
  });

  it('slides the newest aside for the first, and back for the row that is open', async () => {
    await show(1000);
    await wait(SETTLED_MS);
    const rest = shift();
    await move('#first');
    await wait(MEANT_MS);
    await wait(SETTLED_MS);
    expect(front()).toBe('0');
    expect(shift()).toBe('translateX(523px)');
    await click('#first');
    await wait(SETTLED_MS);
    expect(shift()).toBe(rest);
  });

  it('fades in what replaces the content of an open screen', async () => {
    await show(1000);
    await wait(SETTLED_MS);
    const content = () =>
      Number(get('[data-level="1"] [data-slot=trail-content]')!.style.opacity);
    expect(content()).toBe(1);
    await click('#another');
    await wait(60);
    expect(content()).toBeLessThan(1);
    await wait(SETTLED_MS);
    expect(content()).toBe(1);
  });

  it('brings the newest back to the front when a row is opened, another or the open one', async () => {
    await show(1000);
    for (const row of ['#another', '#first']) {
      await move('#second', 700);
      await move('#first');
      await wait(MEANT_MS);
      expect(front(), `before ${row}`).toBe('0');
      await click(row);
      expect(front(), `after ${row}`).toBe('1');
    }
  });

  it('closes what was opened from a screen for a right-click on it', async () => {
    await show(1000);
    await rightClick('#text');
    await wait(SETTLED_MS);
    expect(left).toHaveBeenCalledTimes(1);
    expect(later()).toBeNull();
  });

  it('closes nothing for a click, nor for a right-click on the newest', async () => {
    await show(1000);
    await click('#text');
    await click('#another');
    expect(await rightClick('#second')).toBe(true);
    await wait(SETTLED_MS);
    expect(left).not.toHaveBeenCalled();
  });

  it('stays as it is when the cursor leaves it', async () => {
    await show(1000);
    await move('#first');
    await wait(MEANT_MS);
    await act(async () => {
      get('#first')!.dispatchEvent(
        Object.assign(
          new MouseEvent('pointerout', {
            bubbles: true,
            relatedTarget: document.body,
          }),
          { pointerType: 'mouse' },
        ),
      );
    });
    await wait(MEANT_MS);
    expect(front()).toBe('0');
  });

  it('fades in what was opened while the Trail was hidden', async () => {
    let resized = () => {};
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    await show(0, { first: false });
    await wait(50);
    await click('#first');
    await wait(50);
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200);
    act(() => resized());
    await wait(SETTLED_MS);
    expect(later()!.style.opacity).toBe('1');
  });

  it('is there at once when the page opens with it', async () => {
    await show(1000);
    await wait(50);
    expect(later()!.style.opacity).toBe('1');
    const now = shift();
    await wait(SETTLED_MS);
    expect(shift()).toBe(now);
  });

  it('opens with a click, and is closed once its cross has faded it out', async () => {
    await show(1000, { first: false });
    await click('#first');
    await wait(SETTLED_MS);
    expect(later()!.style.opacity).toBe('1');
    await click('button[aria-label=Close]');
    await wait(SETTLED_MS);
    expect(left).toHaveBeenCalledTimes(1);
    expect(later()).toBeNull();
  });

  it('takes the keyboard into what Enter opened, and back to where it was', async () => {
    await show(1000, { first: false });
    get('#first')!.focus();
    await click('#first');
    expect(document.activeElement).toBe(later());
    await click('button[aria-label=Close]');
    await wait(SETTLED_MS);
    expect(document.activeElement).toBe(get('#first'));
  });

  it('goes back at once with Esc', async () => {
    await show(1000);
    await act(async () => {
      dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }),
      );
    });
    expect(left).toHaveBeenCalledTimes(1);
  });

  it('clips what lies past its edge, so focus can never scroll it aside', async () => {
    await act(async () =>
      root.render(<Screens first={false} align="center" />),
    );
    const trail = host.querySelector('[data-slot="trail"]');
    expect(trail?.classList.contains('overflow-clip')).toBe(true);
  });

  it('is a Stack on a phone', async () => {
    await show(390, { isWide: false });
    expect(get('[data-slot=trail]')).toBeNull();
    expect(get('#first')!.closest('[inert]')).not.toBeNull();
    expect(get('button[aria-label="Back to the list"]')).not.toBeNull();
  });

  it.each([
    { width: 1200, isWide: true },
    { width: 390, isWide: false },
  ])(
    'opens the next beside the screen from deep inside it, at $width',
    async ({ width, isWide }) => {
      await show(width, { isWide });
      act(() => root.render(<Deep key="deep" />));
      await click('#open');
      await wait(SETTLED_MS);
      expect(get('#opened')).not.toBeNull();
      expect(get('#part')!.contains(get('#opened'))).toBe(false);
      expect(get('#opened')!.closest('[inert]')).toBeNull();
      await click('#opened button');
      await wait(SETTLED_MS);
      expect(get('#opened')).toBeNull();
      expect(get('#open')!.closest('[inert]')).toBeNull();
    },
  );

  it('moves the first a little left for the second, and back once alone', async () => {
    await show(1600, { first: false, align: 'center' });
    expect(slid()).toBe('translateX(420px)');
    await click('#first');
    await wait(SETTLED_MS);
    expect(slid()).toBe('translateX(167px)');
    await click('button[aria-label=Close]');
    await wait(SETTLED_MS);
    expect(slid()).toBe('translateX(420px)');
  });

  it('folds those far off to strips with their names, on both sides', async () => {
    await showLevels(1000, 7);
    expect(strips()).toContain('Level 1');
    expect(strips()).not.toContain('Level 6');
    await move('#level-3');
    await wait(MEANT_MS);
    expect(front()).toBe('2');
    expect(strips()).toContain('Level 1');
    expect(strips()).toContain('Level 4');
  });

  it('keeps a closed screen as it is, and opens the same one again', async () => {
    await show(1000);
    act(() =>
      root.render(
        <GestureProvider key="kept">
          <Kept />
        </GestureProvider>,
      ),
    );
    await wait(SETTLED_MS);
    const field = get('#field') as HTMLInputElement;
    field.value = 'written';
    await click('button[aria-label=Close]');
    await wait(SETTLED_MS);
    expect(get('#field')).toBe(field);
    expect(field.dataset.open).toBe('false');
    expect(later()!.hasAttribute('inert')).toBe(true);
    expect(later()!.style.visibility).toBe('hidden');
    expect(front()).toBeUndefined();
    await click('#open');
    await wait(SETTLED_MS);
    expect(get('#field')).toBe(field);
    expect(field.value).toBe('written');
    expect(field.dataset.open).toBe('true');
    expect(later()!.style.opacity).toBe('1');
    expect(later()!.style.visibility).toBe('inherit');
    expect(front()).toBe('1');
  });
});
