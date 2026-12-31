import { act, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Effect, Layer, Stream } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Trail, TrailScreen } from '@kestack/web-platform/ui/blocks/trail';
import { defineAppContract } from '../../app-contract/index.ts';
import { ConnectUi } from '../connect-ui.ts';
import { AppTitle } from '../computers/index.ts';
import type { AppComputers } from '../computers/index.ts';
import { safeAreaLayer } from '../device/index.ts';
import type { AppRelease } from '../device/index.ts';
import { AppUi } from '../frame/index.ts';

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
  const asked: Array<'check' | 'update' | 'stop'> = [];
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
        onStop={() => asked.push('stop')}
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

  it('opens the list, says who is away and where it runs, and picks one', async () => {
    const { chosen, click, line } = await drawn({
      all: [MACBOOK, MINI],
      chosen: null,
    });
    expect(line()).toBe('All Computers · 1 away');
    await click('Todos');
    await click('About');
    expect(document.body.textContent).toContain(
      'Runs onAda-MacBook and Ada-Mini',
    );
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

  it('names the only Computer, says it is up to date under About, and checks when asked', async () => {
    const { asked, click, line } = await drawn({
      all: [MACBOOK],
      chosen: null,
    });
    expect(line()).toBe('Ada-MacBook');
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
});

const LOCAL: NonNullable<AppRelease['local']> = {
  name: 'My todos',
  computer: 'Ada-MacBook',
  away: null,
  folder: '~/local-apps/habits',
  buildsWith: 'pnpm run build',
  building: null,
  problem: null,
  crash: null,
  history: [
    {
      at: Date.parse('2026-01-05T09:00:00.000Z'),
      tookMillis: 2100,
      restartMillis: 300,
      size: 400_000,
      hasFailed: false,
    },
  ],
};

describe('AppTitle of a Local App', () => {
  const ON_MACBOOK = { all: [MACBOOK], chosen: null };

  it('says it is local, and reloads from its title', async () => {
    const { asked, click, line } = await drawn(ON_MACBOOK, {
      update: null,
      local: LOCAL,
    });
    expect(line()).toBe('Local · Ada-MacBook');
    await click('My todos');
    await click('Reload');
    expect(asked).toEqual(['update']);
    await click('About');
    expect(document.body.textContent).toContain('Folder~/local-apps/habits');
    expect(document.body.textContent).toContain('Builds withpnpm run build');
  });

  it('says it builds, and stops the build', async () => {
    const { asked, click, line } = await drawn(ON_MACBOOK, {
      update: null,
      local: { ...LOCAL, building: { startedAt: Date.now(), lines: [] } },
    });
    expect(line()).toBe('Building…');
    await click('My todos');
    await click('Stop');
    expect(asked).toEqual(['stop']);
  });

  it('says the build failed, and why', async () => {
    const { click, line } = await drawn(ON_MACBOOK, {
      update: null,
      local: { ...LOCAL, problem: { why: 'Exit code 1', lines: ['Oh no'] } },
    });
    expect(line()).toBe('Build failed');
    await click('My todos');
    expect(document.body.textContent).toContain('Exit code 1');
  });

  it('reloads after it crashed, though its own server can’t be reached', async () => {
    const { asked, click, line } = await drawn(
      { all: [{ ...MACBOOK, reachable: false }], chosen: null },
      { update: null, local: { ...LOCAL, crash: 'Error: no table' } },
    );
    expect(line()).toBe('Crashed');
    await click('My todos');
    expect(document.body.textContent).toContain('Error: no table');
    await click('Reload');
    expect(asked).toEqual(['update']);
  });

  it('can’t reload while its Computer is away', async () => {
    const { click, line } = await drawn(
      { all: [MINI], chosen: null },
      {
        update: null,
        local: { ...LOCAL, computer: 'Ada-Mini', away: 'Ada-Mini is away' },
      },
    );
    expect(line()).toBe('Local · Ada-Mini · Away');
    await click('My todos');
    expect(document.body.textContent).toContain('Ada-Mini is away');
  });
});

describe('the App’s page', () => {
  it('draws the parts that follow a finger on a phone, with nothing to set', async () => {
    const page = document.body.appendChild(document.createElement('div'));
    const definition = {
      contract: defineAppContract({}),
      app: () => () => (
        <Trail>
          <TrailScreen name="Notes">Buy milk</TrailScreen>
        </Trail>
      ),
    };
    await act(async () =>
      createRoot(page).render(
        <AppUi
          definition={definition}
          port={new MessageChannel().port1}
          page={page}
        />,
      ),
    );
    expect(page.textContent).toContain('Buy milk');
  });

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
