import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Context, Effect, Layer } from 'effect';
import { afterEach, expect, it } from 'vitest';
import { Host } from '../ui/services/host/contract/index.ts';
import { fakeHost } from '../ui/services/host/fake/index.ts';
import {
  applyInsets,
  HostContext,
  Immersive,
  useImmersive,
} from '../ui/shared/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  document.documentElement.removeAttribute('style');
});

it('applies safe-area insets to the root CSS variables and clamps them', () => {
  applyInsets({ top: 62, right: -4, bottom: 34, left: 999 });
  const style = document.documentElement.style;
  expect(style.getPropertyValue('--safe-top')).toBe('62px');
  expect(style.getPropertyValue('--safe-right')).toBe('0px');
  expect(style.getPropertyValue('--safe-bottom')).toBe('34px');
  expect(style.getPropertyValue('--safe-left')).toBe('200px');
  expect(style.getPropertyValue('--screen-bottom')).toBe('34px');
});

it('lets the bottom room reach as far as the software keyboard does, but no further than the page', () => {
  applyInsets({ top: 0, right: 0, bottom: 336, left: 0 });
  const style = document.documentElement.style;
  expect(style.getPropertyValue('--safe-bottom')).toBe('336px');
  applyInsets({ top: 0, right: 0, bottom: 99999, left: 0 });
  expect(style.getPropertyValue('--safe-bottom')).toBe(`${innerHeight}px`);
});

it('keeps the room a page leaves apart from the screen’s own edges, which an immersive view uses', () => {
  applyInsets(
    { top: 0, right: 0, bottom: 106, left: 0 },
    { top: 0, right: 0, bottom: 34, left: 0 },
  );
  const style = document.documentElement.style;
  expect(style.getPropertyValue('--safe-bottom')).toBe('106px');
  expect(style.getPropertyValue('--screen-bottom')).toBe('34px');
});

it('asks the Host for the whole screen, and gives it back when it leaves', () => {
  const { layer, host } = fakeHost({ framed: true });
  const service = Effect.runSync(
    Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
  );
  const Filling = ({ on }: { readonly on: boolean }) => {
    useImmersive(on);
    return null;
  };
  const root = createRoot(document.createElement('div'));
  act(() =>
    root.render(
      <HostContext value={service}>
        <Filling on={false} />
      </HostContext>,
    ),
  );
  expect(host.fills).toEqual([]);
  act(() =>
    root.render(
      <HostContext value={service}>
        <Filling on />
      </HostContext>,
    ),
  );
  act(() => root.unmount());
  expect(host.fills).toEqual([true, false]);
});

it('draws an immersive view over the page on the screen’s own edges, and asks for the whole screen while it shows', () => {
  const { layer, host } = fakeHost({ framed: true });
  const service = Effect.runSync(
    Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
  );
  const box = document.createElement('div');
  const root = createRoot(box);
  const draw = (shown: boolean) =>
    act(() =>
      root.render(
        <HostContext value={service}>
          <Immersive shown={shown} aria-label="Player" />
        </HostContext>,
      ),
    );
  draw(true);
  const view = box.querySelector('[aria-label="Player"]') as HTMLElement;
  expect(view.className).toContain('fixed');
  expect(view.className).toContain('[--safe-bottom:var(--screen-bottom)]');
  draw(false);
  expect(host.fills).toEqual([true, false]);
  act(() => root.unmount());
});
