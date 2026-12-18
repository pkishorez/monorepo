import { MotionGlobalConfig } from 'motion/react';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Tray, TrayDrawer, TrayScroll, type TraySize } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

Object.assign(HTMLElement.prototype, {
  showPopover(this: HTMLElement) {
    this.style.display = 'block';
  },
});

let host: HTMLDivElement;
let root: Root;
let large = false;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  large = false;
  window.matchMedia = (query: string) =>
    ({
      matches:
        query.includes('reduced-motion') ||
        (large && query.includes('min-width')),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

function Tools() {
  const [size, setSize] = useState<TraySize>('min');
  const [drawn, setDrawn] = useState(false);
  return (
    <Tray
      label="Tools"
      size={size}
      onSizeChange={setSize}
      head="Tools"
      rest={<button onClick={() => setSize('half')}>Open tools</button>}
    >
      <TrayScroll>
        <button onClick={() => setDrawn(true)}>More</button>
      </TrayScroll>
      <TrayDrawer title="One tool" open={drawn} onClose={() => setDrawn(false)}>
        Its details
      </TrayDrawer>
    </Tray>
  );
}

const render = () => act(() => root.render(<Tools />));

const sheet = () =>
  document.querySelector<HTMLElement>('[data-slot="tray-sheet"]')!;

const press = (name: string) =>
  act(() => {
    const button = [...document.querySelectorAll('button')].find(
      (each) => (each.ariaLabel ?? each.textContent) === name,
    )!;
    button.focus();
    button.click();
  });

const escape = () =>
  act(() => {
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'Escape',
        bubbles: true,
        cancelable: true,
      }),
    );
  });

it('opens from its corner, grows, and minimizes, and the keyboard goes with it', () => {
  render();
  expect(sheet().hasAttribute('inert')).toBe(true);

  press('Open tools');
  expect(sheet().dataset['size']).toBe('half');
  expect(sheet().hasAttribute('inert')).toBe(false);
  expect(document.activeElement).toBe(sheet());

  press('Full height');
  expect(sheet().dataset['size']).toBe('full');

  press('Minimize');
  expect(sheet().hasAttribute('inert')).toBe(true);
  expect(document.activeElement?.textContent).toBe('Open tools');
});

it('minimizes on Escape from inside it, and leaves the Escape of the page alone', () => {
  render();
  press('Open tools');
  act(() => (document.activeElement as HTMLElement).blur());
  escape();
  expect(sheet().dataset['size']).toBe('half');

  act(() => sheet().focus());
  expect(document.activeElement).toBe(sheet());
  escape();
  expect(sheet().dataset['size']).toBe('min');
});

it('holds a drawer over it, which closes on its own and gives the keyboard back', () => {
  render();
  press('Open tools');
  press('More');
  const drawer = () => document.querySelector('[data-slot="tray-drawer"]');
  expect(drawer()?.textContent).toContain('Its details');
  expect(document.activeElement).toBe(drawer());

  escape();
  expect(drawer()).toBeNull();
  expect(sheet().dataset['size']).toBe('half');
  expect(document.activeElement?.textContent).toBe('More');

  press('More');
  press('Close');
  expect(drawer()).toBeNull();
  expect(sheet().dataset['size']).toBe('half');
});

it('is a column with one size on a desktop, and takes its room from the page only while it is open', () => {
  large = true;
  render();
  expect(document.body.style.paddingRight).toBe('');
  press('Open tools');
  expect(
    [...document.querySelectorAll('button')].map((each) => each.ariaLabel),
  ).not.toContain('Full height');
  expect(document.body.style.paddingRight).not.toBe('');
  press('Minimize');
  expect(document.body.style.paddingRight).toBe('');
});

it('keeps its list clear of the edge when the screen turns', () => {
  const under = () => sheet().style.getPropertyValue('--tray-under');
  const before = window.innerHeight;
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get: () => 600,
  });
  render();
  press('Open tools');
  const upright = under();
  window.innerHeight = before / 2;
  act(() => void dispatchEvent(new Event('resize')));
  expect(under()).not.toBe(upright);
  window.innerHeight = before;
  Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight');
});
