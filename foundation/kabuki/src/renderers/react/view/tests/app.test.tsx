import { StrictMode, act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root as ReactRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { registry } from '../../../../shared/app/registry.ts';
import { Counter } from '../../../tests/fixture/actors.ts';
import { View } from '../public.ts';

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
