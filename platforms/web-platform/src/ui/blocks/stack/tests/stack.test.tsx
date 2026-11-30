// @vitest-environment jsdom
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dock, Stack, StackBack, StackScreen } from '../index.ts';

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
