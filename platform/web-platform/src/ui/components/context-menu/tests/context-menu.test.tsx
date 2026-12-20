import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GestureProvider } from '@kestack/use-gesture';
import { SwipeRow } from '../../../blocks/swipe-row/index.ts';
import { Button } from '../../button/index.ts';
import { MenuItem, MenuTrigger } from '../../menu/index.ts';
import { ContextMenu } from '../index.ts';
import type { ContextMenuProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia ??= (query: string) =>
  ({
    matches: query.includes('pointer: coarse'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};

let host: HTMLDivElement;
let root: Root;
const opened = vi.fn();
const ran = vi.fn();
const buzz = vi.fn();

const draw = (props: Partial<ContextMenuProps> = {}) =>
  act(() =>
    root.render(
      <ContextMenu
        label="A note"
        items={<MenuItem value="rename">Rename</MenuItem>}
        onAction={ran}
        {...props}
      >
        <button type="button" onClick={opened}>
          A note
        </button>
        <MenuTrigger render={<Button size="icon" aria-label="More" />} />
      </ContextMenu>,
    ),
  );

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(navigator, { vibrate: buzz });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.clearAllMocks();
});

const area = () =>
  host.querySelector<HTMLElement>('[data-slot="menu-context-trigger"]')!;
const thing = () => host.querySelector('button')!;
const menu = () => document.querySelector('[data-slot="menu-content"]');

const touch = (type: string, x = 20) =>
  act(() => {
    const event = new MouseEvent(type, {
      bubbles: true,
      cancelable: true,
      clientX: x,
      clientY: 20,
    });
    Object.assign(event, {
      pointerId: 1,
      pointerType: 'touch',
      isPrimary: true,
    });
    thing().dispatchEvent(event);
  });

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const dragged = () => {
  const move = new Event('touchmove', { bubbles: true, cancelable: true });
  thing().dispatchEvent(move);
  return move.defaultPrevented;
};

describe('ContextMenu', () => {
  it('opens on a right-click', () => {
    draw();
    act(
      () =>
        void thing().dispatchEvent(
          new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            button: 2,
          }),
        ),
    );
    expect(menu()?.textContent).toBe('Rename');
    expect(menu()?.getAttribute('aria-label')).toBe('A note');
    expect(buzz).not.toHaveBeenCalled();
  });

  it('lines the menu up with the end of its "⋯" when asked', () => {
    draw({ align: 'end' });
    act(() => host.querySelector<HTMLElement>('[aria-label="More"]')!.click());
    expect(menu()?.getAttribute('data-align')).toBe('end');
  });

  it('shows it is being held, then opens and buzzes once', async () => {
    draw();
    touch('pointerdown');
    expect(area().hasAttribute('data-holding')).toBe(true);
    await wait(450);
    expect(menu()).toBeNull();
    await wait(100);
    expect(menu()).not.toBeNull();
    expect(buzz).toHaveBeenCalledTimes(1);
  });

  it('is let go by a finger that moves on, as a scroll or a swipe does', async () => {
    draw();
    touch('pointerdown');
    touch('pointermove', 40);
    expect(area().hasAttribute('data-holding')).toBe(false);
    await wait(600);
    expect(menu()).toBeNull();
  });

  it('keeps the finger that opened it from scrolling or pressing what is under it', async () => {
    draw();
    touch('pointerdown');
    expect(dragged()).toBe(false);
    await wait(600);
    expect(dragged()).toBe(true);
    touch('pointerup');
    act(() => thing().click());
    expect(opened).not.toHaveBeenCalled();
    expect(dragged()).toBe(false);
  });

  describe('when the finger that opened it slides', () => {
    const over = (element: Element | null) => {
      document.elementFromPoint = () => element;
    };
    const item = () => document.querySelector('[data-slot="menu-item"]');
    const hold = async () => {
      draw();
      touch('pointerdown');
      await wait(600);
    };

    it('marks the action under it, and runs it as the finger lifts', async () => {
      await hold();
      over(item());
      touch('pointermove', 60);
      expect(item()?.hasAttribute('data-under-finger')).toBe(true);
      expect(ran).not.toHaveBeenCalled();
      touch('pointerup', 60);
      expect(ran.mock.calls[0]?.[0]).toBe('rename');
      await wait(1000);
      expect(menu()).toBeNull();
    });

    it('closes, and runs nothing, as it lifts anywhere else', async () => {
      await hold();
      over(item());
      touch('pointermove', 60);
      over(document.body);
      touch('pointermove', 300);
      expect(item()?.hasAttribute('data-under-finger')).toBe(false);
      touch('pointerup', 300);
      await wait(1000);
      expect(menu()).toBeNull();
      expect(ran).not.toHaveBeenCalled();
    });

    it('keeps the page still though the thing it was focused on lost it', async () => {
      draw();
      act(() => area().setAttribute('tabindex', '0'));
      act(() => area().focus());
      touch('pointerdown');
      await wait(600);
      act(() => area().dispatchEvent(new FocusEvent('blur')));
      expect(dragged()).toBe(true);
      touch('pointerup');
      expect(dragged()).toBe(false);
    });

    it('stays open when the finger never slid', async () => {
      await hold();
      over(document.body);
      touch('pointerup');
      await wait(1000);
      expect(menu()).not.toBeNull();
    });
  });

  it('keeps a row that had begun to move from being swiped once it opens', async () => {
    const onSwipe = vi.fn();
    act(() =>
      root.render(
        <GestureProvider>
          <SwipeRow direction="right" onSwipe={onSwipe}>
            <ContextMenu label="A note" items={<MenuItem>Rename</MenuItem>}>
              <button type="button">A note</button>
            </ContextMenu>
          </SwipeRow>
        </GestureProvider>,
      ),
    );
    touch('pointerdown', 100);
    touch('pointermove', 102);
    await wait(600);
    expect(menu()).not.toBeNull();
    for (let x = 120; x <= 400; x += 20) {
      await wait(16);
      touch('pointermove', x);
    }
    touch('pointerup', 400);
    await wait(1000);
    expect(onSwipe).not.toHaveBeenCalled();
    act(() => thing().click());
  });

  it('opens the same menu from a button inside', () => {
    draw();
    act(() => host.querySelector<HTMLElement>('[aria-label="More"]')!.click());
    act(() =>
      document.querySelector<HTMLElement>('[data-slot="menu-item"]')!.click(),
    );
    expect(ran.mock.calls[0]?.[0]).toBe('rename');
  });

  it('does nothing while disabled', async () => {
    draw({ disabled: true });
    touch('pointerdown');
    expect(area().hasAttribute('data-holding')).toBe(false);
    await wait(600);
    expect(menu()).toBeNull();
  });
});
