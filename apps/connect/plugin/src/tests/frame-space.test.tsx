import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Context, Effect, Layer } from 'effect';
import { afterEach, expect, it } from 'vitest';
import { Host } from '../ui/services/host/contract/index.ts';
import { fakeHost } from '../ui/services/host/fake/index.ts';
import {
  applyInsets,
  HostContext,
  useWholeScreen,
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
});

it('asks the Host for the whole screen, and gives it back when it leaves', () => {
  const { layer, host } = fakeHost({ framed: true });
  const service = Effect.runSync(
    Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
  );
  const Filling = ({ on }: { readonly on: boolean }) => {
    useWholeScreen(on);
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
