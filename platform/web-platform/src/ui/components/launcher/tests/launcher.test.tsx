import { MotionGlobalConfig } from 'motion/react';
import { act, createRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Launcher, type LauncherProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;
let large = false;
let coarse = false;
let reduced = true;

const touch = (type: string, target: Element, x: number, y: number) => {
  const event = new MouseEvent(type, {
    bubbles: true,
    cancelable: true,
    clientX: x,
    clientY: y,
    button: 0,
  });
  Object.assign(event, { pointerId: 1, pointerType: 'touch' });
  target.dispatchEvent(event);
};

const swipeDown = (target: Element, by: number, steps = 20) => {
  act(() => touch('pointerdown', target, 100, 20));
  for (let step = 1; step <= steps; step += 1) {
    act(() => vi.advanceTimersByTime(16));
    act(() => touch('pointermove', target, 100, 20 + (by * step) / steps));
  }
  act(() => touch('pointerup', target, 100, 20 + by));
};

const settle = () => act(async () => vi.advanceTimersByTimeAsync(1000));

const launcherButton = () =>
  document.querySelector<HTMLButtonElement>('[data-slot="launcher-button"]')!;

const panel = () =>
  document.querySelector<HTMLElement>('[data-slot="launcher-panel"]')!;

const named = (name: string) =>
  document.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;

const press = (key: string, shiftKey = false) =>
  act(() => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', {
        key,
        shiftKey,
        bubbles: true,
        cancelable: true,
      }),
    );
  });

const render = (props: Partial<LauncherProps> = {}) =>
  act(() =>
    root.render(
      <Launcher label="Chat" header={<span>Title</span>} {...props}>
        <button type="button">In the body</button>
      </Launcher>,
    ),
  );

beforeEach(() => {
  large = false;
  coarse = false;
  reduced = true;
  vi.useFakeTimers();
  MotionGlobalConfig.instantAnimations = true;
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('reduce')
        ? reduced
        : query.includes('min-width')
          ? large
          : query.includes('coarse')
            ? coarse
            : false,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
    function (this: Element) {
      const slot = this.getAttribute('data-slot');
      const rect =
        slot === 'launcher'
          ? { left: 0, top: 0, width: 400, height: 800 }
          : slot === 'launcher-button'
            ? { left: 328, top: 728, width: 56, height: 56 }
            : { left: 0, top: 0, width: 0, height: 0 };
      return {
        ...rect,
        x: rect.left,
        y: rect.top,
        right: rect.left + rect.width,
        bottom: rect.top + rect.height,
        toJSON: () => rect,
      } as DOMRect;
    },
  );
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  MotionGlobalConfig.instantAnimations = false;
});

describe('Launcher', () => {
  it('starts as a round button, with its panel out of reach', () => {
    render();
    expect(launcherButton().getAttribute('aria-label')).toBe('Chat');
    expect(launcherButton().getAttribute('aria-expanded')).toBe('false');
    expect(panel().getAttribute('role')).toBeNull();
    expect(panel().getAttribute('aria-hidden')).toBe('true');
  });

  it('opens as a modal dialog and focuses what it was asked to', () => {
    const field = createRef<HTMLTextAreaElement>();
    const changed = vi.fn();
    render({
      onOpenChange: changed,
      focusOnOpen: field,
      dock: <textarea ref={field} aria-label="Message" />,
    });
    act(() => launcherButton().click());
    expect(changed).toHaveBeenCalledWith(true);
    expect(panel().getAttribute('role')).toBe('dialog');
    expect(panel().getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(field.current);
  });

  it('closes on Escape and gives focus back to the button', () => {
    render();
    act(() => launcherButton().focus());
    act(() => launcherButton().click());
    press('Escape');
    expect(panel().getAttribute('role')).toBeNull();
    expect(document.activeElement).toBe(launcherButton());
  });

  it('closes from its close button', () => {
    const changed = vi.fn();
    render({ onOpenChange: changed });
    act(() => launcherButton().click());
    act(() => named('Close').click());
    expect(changed).toHaveBeenLastCalledWith(false);
  });

  it('keeps Tab inside while open', () => {
    render();
    act(() => launcherButton().click());
    const body = [...panel().querySelectorAll('button')].find(
      (each) => each.textContent === 'In the body',
    )!;
    act(() => body.focus());
    press('Tab');
    expect(document.activeElement).toBe(named('Close'));
    press('Tab', true);
    expect(document.activeElement).toBe(body);
  });

  it('says it fills the screen on a phone, and not on a desktop', () => {
    const fills = vi.fn();
    render({ onFillsScreen: fills });
    act(() => launcherButton().click());
    expect(fills).toHaveBeenLastCalledWith(true);
    press('Escape');
    expect(fills).toHaveBeenLastCalledWith(false);
    large = true;
    render({ onFillsScreen: fills, defaultOpen: false });
    act(() => launcherButton().click());
    expect(fills).toHaveBeenLastCalledWith(false);
  });

  it('grows to the whole window from its expand button on a desktop', () => {
    large = true;
    render();
    act(() => launcherButton().click());
    act(() => named('Expand').click());
    expect(named('Make smaller').getAttribute('aria-pressed')).toBe('true');
  });

  it('closes when its header is pulled down far enough on a phone', async () => {
    reduced = false;
    const changed = vi.fn();
    render({ onOpenChange: changed, defaultOpen: true });
    const head = panel().querySelector('[data-slot="gesture-zone"], .h-14')!;
    swipeDown(head, 30);
    await settle();
    expect(changed).not.toHaveBeenCalled();
    swipeDown(head, 600);
    await settle();
    expect(changed).toHaveBeenCalledWith(false);
  });
});
