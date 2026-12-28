import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Effect, Layer, Stream } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConnectUi } from '../connect-ui.ts';
import { AppTitle } from '../computers/index.ts';
import type { AppComputers } from '../computers/index.ts';
import { safeAreaLayer } from '../device/index.ts';
import type { AppRelease } from '../device/index.ts';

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

const ABOUT = {
  name: 'Todos',
  description: 'What to do, kept on your own Computer',
};

const UP_TO_DATE: AppRelease = {
  update: null,
  releasedAt: '2026-01-05T09:00:00.000Z',
  check: { isChecking: false, problem: null },
};

const drawn = async (
  computers: AppComputers | null,
  release: AppRelease = UP_TO_DATE,
) => {
  const chosen: Array<string | null> = [];
  const asked: Array<'check' | 'update'> = [];
  const Title = () => {
    const [isOpen, setOpen] = useState(false);
    return (
      <AppTitle
        about={ABOUT}
        computers={computers}
        open={isOpen}
        onOpenChange={setOpen}
        onChoose={(computerId) => chosen.push(computerId)}
        release={release}
        onCheck={() => asked.push('check')}
        onUpdate={() => asked.push('update')}
      />
    );
  };
  const root = createRoot(
    document.body.appendChild(document.createElement('div')),
  );
  await act(async () => root.render(<Title />));
  const click = async (text: string) => {
    const button = [...document.querySelectorAll('button')].find((one) =>
      one.textContent?.startsWith(text),
    );
    if (button === undefined) throw new Error(`No button says ${text}`);
    await act(async () => button.click());
  };
  const line = () => document.querySelector('[role="status"]')?.textContent;
  return { asked, chosen, click, line };
};

describe('AppTitle', () => {
  it('is the App’s name before Connect says which Computers there are', async () => {
    const { line } = await drawn(null);
    expect(document.querySelector('h1')?.textContent).toBe('Todos');
    expect(line()).toBe('Connecting…');
    expect(document.querySelector('button')).toBeNull();
  });

  it('opens the list, says who is away, and picks one', async () => {
    const { chosen, click, line } = await drawn({
      all: [MACBOOK, MINI],
      chosen: null,
    });
    expect(line()).toBe('All Computers · 1 away');
    await click('Todos');
    await click('Ada-MiniCan’t be reached');
    expect(chosen).toEqual(['ada-mini']);
  });

  it('shows the one chosen, and goes back to all', async () => {
    const { chosen, click, line } = await drawn({
      all: [MACBOOK, MINI],
      chosen: 'ada-mini',
    });
    expect(line()).toBe('Ada-Mini · Away');
    await click('Todos');
    await click('All Computers');
    expect(chosen).toEqual([null]);
  });

  it('names the only Computer', async () => {
    const { line } = await drawn({ all: [MACBOOK], chosen: null });
    expect(line()).toBe('Ada-MacBook');
  });

  it('says an update waits, and opens on it', async () => {
    const { asked, click, line } = await drawn(
      { all: [MACBOOK], chosen: null },
      {
        ...UP_TO_DATE,
        update: { restarts: ['Todos'], isUpdating: false, problem: null },
      },
    );
    expect(line()).toBe('Update available');
    await click('Todos');
    expect(document.body.textContent).toContain('Todos will restart.');
    await click('Update');
    expect(asked).toEqual(['update']);
  });

  it('says why it did not update', async () => {
    const { click } = await drawn(
      { all: [MACBOOK], chosen: null },
      {
        ...UP_TO_DATE,
        update: {
          restarts: [],
          isUpdating: false,
          problem: 'Cloud can’t be reached',
        },
      },
    );
    await click('Todos');
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      'Cloud can’t be reached',
    );
  });

  it('says it is up to date under About, and checks when asked', async () => {
    const { asked, click } = await drawn({ all: [MACBOOK], chosen: null });
    await click('Todos');
    await click('About');
    expect(document.body.textContent).toContain('Up to dateReleased 5');
    await click('Check for updates');
    expect(asked).toEqual(['check']);
  });

  it('says nothing of updates in a Connect too old to check', async () => {
    const { click } = await drawn(
      { all: [MACBOOK], chosen: null },
      { update: null },
    );
    await click('Todos');
    await click('About');
    expect(document.body.textContent).not.toContain('Up to date');
  });

  it('says where it runs, under About', async () => {
    const { click } = await drawn({ all: [MACBOOK, MINI], chosen: null });
    await click('Todos');
    await click('About');
    expect(document.body.textContent).toContain(
      'Runs onAda-MacBook and Ada-Mini',
    );
  });
});

describe('the App’s page', () => {
  it('has the safe areas Connect tells', async () => {
    const page = document.createElement('div');
    const connectUi = {
      'Screen.Watch': () =>
        Stream.make(
          { safeArea: { top: 59, right: 0, bottom: 34, left: 0 } },
          { safeArea: { top: 59, right: 0, bottom: 0, left: 0 } },
        ),
    } as unknown as ConnectUi['Service'];
    await Effect.runPromise(
      Effect.scoped(
        Effect.andThen(
          Layer.build(
            safeAreaLayer(page).pipe(
              Layer.provide(Layer.succeed(ConnectUi)(connectUi)),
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
