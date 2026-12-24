import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Effect, Layer, Stream } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudUi } from '../cloud-ui.ts';
import { ComputersButton } from '../computers/index.ts';
import type { AppComputers } from '../computers/index.ts';
import { safeAreaLayer } from '../device/index.ts';

const MACBOOK = {
  computerId: 'ada-macbook',
  name: 'Ada-MacBook',
  reachable: true,
};
const MINI = { computerId: 'ada-mini', name: 'Ada-Mini', reachable: false };

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);
  Element.prototype.getAnimations ??= () => [];
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

const drawn = async (computers: AppComputers | null) => {
  const chosen: Array<string | null> = [];
  const root = createRoot(
    document.body.appendChild(document.createElement('div')),
  );
  await act(async () =>
    root.render(
      <ComputersButton
        computers={computers}
        onChoose={(computerId) => chosen.push(computerId)}
      />,
    ),
  );
  const click = async (text: string) => {
    const button = [...document.querySelectorAll('button')].find((one) =>
      one.textContent?.includes(text),
    );
    if (button === undefined) throw new Error(`No button says ${text}`);
    await act(async () => button.click());
  };
  return { chosen, click };
};

describe('ComputersButton', () => {
  it('draws nothing until Connect says which Computers there are', async () => {
    await drawn(null);
    expect(document.querySelector('button')).toBeNull();
  });

  it('opens the list, says who is away, and picks one', async () => {
    const { chosen, click } = await drawn({
      all: [MACBOOK, MINI],
      chosen: null,
    });
    await click('All Computers');
    expect(document.body.textContent).toContain('Ada-Mini can’t be reached');
    await click('Ada-MiniCan’t be reached');
    expect(chosen).toEqual(['ada-mini']);
  });

  it('shows the one chosen, and goes back to all', async () => {
    const { chosen, click } = await drawn({
      all: [MACBOOK, MINI],
      chosen: 'ada-mini',
    });
    expect(document.querySelector('button')?.textContent).toBe('Ada-Mini');
    await click('Ada-Mini');
    await click('All Computers');
    expect(chosen).toEqual([null]);
  });
});

describe('the App’s page', () => {
  it('has the safe areas Connect tells', async () => {
    const page = document.createElement('div');
    const cloudUi = {
      SafeArea: () =>
        Stream.make(
          { top: 59, right: 0, bottom: 34, left: 0 },
          { top: 59, right: 0, bottom: 0, left: 0 },
        ),
    } as unknown as CloudUi['Service'];
    await Effect.runPromise(
      Effect.scoped(
        Effect.andThen(
          Layer.build(
            safeAreaLayer(page).pipe(
              Layer.provide(Layer.succeed(CloudUi)(cloudUi)),
            ),
          ),
          Effect.sleep('10 millis'),
        ),
      ),
    );
    expect(page.style.getPropertyValue('--safe-top')).toBe('59px');
    expect(page.style.getPropertyValue('--safe-bottom')).toBe('0px');
  });
});
