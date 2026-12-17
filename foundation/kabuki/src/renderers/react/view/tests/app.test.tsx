import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root as ReactRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Context, Effect, Layer, Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Actor, Runtime } from '../../../../core/index.ts';
import type { AppSetup } from '../../../../shared/app/types.ts';
import { registry } from '../../../../shared/app/registry.ts';
import { Counter } from '../../../tests/fixture/actors.ts';
import { Kabuki, View } from '../public.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let sends: Record<string, (message: { _tag: 'Bumped' }) => void> = {};
const CounterView = View.make(Counter, (self) => {
  sends[self.path] = self.send;
  return <output>{self.model.count}</output>;
});

const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));

const started = async (host: HTMLElement) => {
  for (let tries = 0; tries < 50; tries++) {
    const before = host.textContent;
    await act(() => sends['Counter']!({ _tag: 'Bumped' }));
    if (host.textContent !== before) return;
    await tick();
  }
  throw new Error('the Runtime never started');
};

let host: HTMLDivElement;
let root: ReactRoot | undefined;

beforeEach(() => {
  registry.clear();
  sends = {};
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  host.remove();
});

describe('its Layer', () => {
  class Clock extends Context.Service<
    Clock,
    { readonly now: Effect.Effect<number> }
  >()('test/Clock') {}
  const Timed = Actor.define('Timed', { requires: [Clock] }).build({
    workers: { tick: { run: () => Effect.flatMap(Clock, () => Effect.never) } },
  });
  const TimedView = View.make(Timed, () => null);
  const clock = Layer.succeed(Clock, { now: Effect.succeed(0) });

  it('is asked for once the tree Requires something, and only then', () => {
    View.app(CounterView);
    View.app(TimedView, { layer: clock });
    // @ts-expect-error the tree Requires Clock: a Layer must give it
    View.app(TimedView);
    // @ts-expect-error a Layer that gives nothing leaves Clock missing
    View.app(TimedView, { layer: Layer.empty });
    const promised: AppSetup<Clock> = {};
    // @ts-expect-error a Layer that may be missing gives nothing for sure
    View.app(TimedView, promised);
    expect(true).toBe(true);
  });
});

describe('useRuntime', () => {
  it('has no Runtime on a server, where the app is only drawn', () => {
    const App = View.app(CounterView);
    const Probe = () => {
      const { runtime, seeking } = App.useRuntime();
      return <i>{`${runtime === null}/${seeking === null}`}</i>;
    };
    const served = renderToString(
      <>
        <Probe />
        <App />
      </>,
    );
    expect(served).toContain('<i>true/true</i>');
  });

  it('gives one object, read as it is now, and draws again on each change', async () => {
    const App = View.app(CounterView);
    const each: Array<ReturnType<typeof App.useRuntime>> = [];
    const Probe = () => {
      const app = App.useRuntime();
      each.push(app);
      return <span>{String(app.runtime?.snapshot.root.model.count)}</span>;
    };
    root = createRoot(host);
    await act(async () =>
      root!.render(
        <>
          <App />
          <Probe />
        </>,
      ),
    );
    await started(host);
    expect(host.querySelector('span')!.textContent).toBe('1');
    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.querySelector('span')!.textContent).toBe('2');
    expect(new Set(each).size).toBe(1);
  });
});

describe('mounting', () => {
  it('starts one Runtime under StrictMode', async () => {
    const App = View.app(CounterView);
    root = createRoot(host);
    await act(async () =>
      root!.render(
        <StrictMode>
          <App />
        </StrictMode>,
      ),
    );
    await started(host);
    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('2');
  });
});

describe('<Kabuki>', () => {
  it('takes only a View of its Actor', () => {
    const Other = Actor.define('Other', {
      model: Schema.Struct({ on: Schema.Boolean }),
    }).build({ init: () => ({ model: { on: false } }) });
    const OtherView = View.make(Other, () => null);
    const runtime = Runtime.make(Counter);
    // @ts-expect-error a View of another Actor cannot draw this Runtime
    void (<Kabuki of={runtime} view={OtherView} />);
    void runtime.dispose();
  });
});
