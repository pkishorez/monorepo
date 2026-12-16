import { MotionGlobalConfig } from 'motion/react';
import { act, createRef, useState } from 'react';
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

const swipe = (target: Element, by: number, steps = 20) => {
  act(() => touch('pointerdown', target, 100, 420));
  for (let step = 1; step <= steps; step += 1) {
    act(() => vi.advanceTimersByTime(16));
    act(() => touch('pointermove', target, 100, 420 + (by * step) / steps));
  }
  act(() => touch('pointerup', target, 100, 420 + by));
};

const settle = () => act(async () => vi.advanceTimersByTimeAsync(1000));

const panel = () =>
  document.querySelector<HTMLElement>('[data-slot="launcher-panel"]')!;

const head = () =>
  panel().querySelector<HTMLElement>('[data-slot="gesture-zone"]')!;

const detent = () => panel().dataset['detent'];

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

function Page({
  changed,
  ...props
}: Partial<LauncherProps> & { readonly changed?: (open: boolean) => void }) {
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Ask
      </button>
      <Launcher
        label="Chat"
        header={<span>Title</span>}
        {...props}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          changed?.(next);
        }}
      >
        <button type="button">In the body</button>
      </Launcher>
    </>
  );
}

const asker = () =>
  [...document.querySelectorAll('button')].find(
    (each) => each.textContent === 'Ask',
  )!;

const render = (
  props: Partial<LauncherProps> & {
    readonly changed?: (open: boolean) => void;
  } = {},
) => act(() => root.render(<Page {...props} />));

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
        slot === 'launcher' || slot === 'launcher-room'
          ? { left: 0, top: 0, width: 400, height: 800 }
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
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  MotionGlobalConfig.instantAnimations = false;
});

describe('Launcher', () => {
  it('draws no button of its own, and keeps its panel out of reach until opened', () => {
    render();
    expect(document.querySelector('[data-slot="launcher-button"]')).toBeNull();
    expect(panel().getAttribute('role')).toBeNull();
    expect(panel().getAttribute('aria-hidden')).toBe('true');
  });

  it('opens as a modal dialog and focuses what it was asked to', () => {
    const field = createRef<HTMLTextAreaElement>();
    const changed = vi.fn();
    render({
      changed,
      focusOnOpen: field,
      dock: <textarea ref={field} aria-label="Message" />,
    });
    act(() => asker().click());
    expect(panel().getAttribute('role')).toBe('dialog');
    expect(panel().getAttribute('aria-modal')).toBe('true');
    expect(document.activeElement).toBe(field.current);
  });

  it('closes on Escape and gives focus back to what opened it', () => {
    render();
    act(() => asker().focus());
    act(() => asker().click());
    press('Escape');
    expect(panel().getAttribute('role')).toBeNull();
    expect(document.activeElement).toBe(asker());
  });

  it('closes from its close button', () => {
    const changed = vi.fn();
    render({ changed });
    act(() => asker().click());
    act(() => named('Close').click());
    expect(changed).toHaveBeenLastCalledWith(false);
  });

  it('keeps Tab inside while open', () => {
    render();
    act(() => asker().click());
    const body = [...panel().querySelectorAll('button')].find(
      (each) => each.textContent === 'In the body',
    )!;
    act(() => body.focus());
    press('Tab');
    expect(document.activeElement).toBe(named('Close'));
    press('Tab', true);
    expect(document.activeElement).toBe(body);
  });

  it('grows to the whole window from its expand button on a desktop', () => {
    large = true;
    render();
    act(() => asker().click());
    act(() => named('Expand').click());
    expect(named('Make smaller').getAttribute('aria-pressed')).toBe('true');
  });

  it('opens half the page high on a phone, and fills it when pulled up', async () => {
    reduced = false;
    render({ defaultOpen: true });
    await settle();
    expect(detent()).toBe('half');
    swipe(head(), -300);
    await settle();
    expect(detent()).toBe('full');
  });

  it('fills the page before its dock is typed in, so the keyboard never squeezes it', async () => {
    render({ defaultOpen: true, dock: <textarea aria-label="Message" /> });
    await settle();
    expect(detent()).toBe('half');
    act(() =>
      touch('pointerdown', document.querySelector('textarea')!, 10, 780),
    );
    await settle();
    expect(detent()).toBe('full');
  });

  it('closes when it is pulled down far enough on a phone', async () => {
    reduced = false;
    const changed = vi.fn();
    render({ changed, defaultOpen: true });
    await settle();
    swipe(head(), 30);
    await settle();
    expect(changed).not.toHaveBeenCalled();
    swipe(head(), 600);
    await settle();
    expect(changed).toHaveBeenCalledWith(false);
  });
});
