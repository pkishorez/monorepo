import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Context, Effect, Layer } from 'effect';
import { motionValue } from 'motion/react';
import { afterEach, expect, it } from 'vitest';
import { Host } from '../ui/services/host/contract/index.ts';
import { fakeHost } from '../ui/services/host/fake/index.ts';
import { HostContext } from '../ui/shared/index.ts';
import { PageContext } from '../ui/actor-page/view/shared/page-context.ts';
import { Watch } from '../ui/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

afterEach(() => {
  document.body.replaceChildren();
});

const hosted = () => {
  const { layer, host } = fakeHost({ framed: true });
  const service = Effect.runSync(
    Effect.scoped(Layer.build(layer).pipe(Effect.map(Context.get(Host)))),
  );
  return { host, service };
};

it('has the whole screen while it is a page, and gives it back minimized', () => {
  const { host, service } = hosted();
  const layers = document.createElement('div');
  document.body.append(layers);
  const box = document.createElement('div');
  const root = createRoot(box);
  const draw = (minimized: boolean) =>
    act(() =>
      root.render(
        <HostContext value={service}>
          <PageContext
            value={{
              end: null,
              layers,
              computer: null,
              slid: motionValue('0%'),
              scrolled: () => {},
              covered: () => {},
            }}
          >
            <Watch
              video={<video data-testid="video" />}
              title="How tides work"
              minimized={minimized}
              onClose={() => {}}
            />
          </PageContext>
        </HostContext>,
      ),
    );
  draw(false);
  const page = layers.querySelector<HTMLElement>('[data-slot="watch-page"]');
  expect(page?.className).toContain('[--safe-top:var(--screen-top)]');
  expect(host.fills).toEqual([true]);
  const video = layers.querySelector('[data-testid="video"]');
  draw(true);
  expect(host.fills).toEqual([true, false]);
  expect(layers.querySelector('[data-testid="video"]')).toBe(video);
  expect(
    layers.querySelector('[data-slot="watch-mini"]')?.className,
  ).not.toContain('--screen-bottom');
  act(() => root.unmount());
});
