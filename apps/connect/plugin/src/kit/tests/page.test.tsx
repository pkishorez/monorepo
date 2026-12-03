import { Effect, Layer, Schema, Stream } from 'effect';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import {
  HostProvider,
  type HostWires,
  PluginUi,
  SandboxApi,
  type SandboxState,
} from '../ui.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const CountApi = RpcGroup.make(
  Rpc.make('Count', { success: Schema.Number, stream: true }),
);

const CountPlugin = { name: 'count', api: CountApi };

const { useHost, useLive } = PluginUi.hooks(CountPlugin);

function Page() {
  const { state, navigate } = useHost();
  const count = useLive((api) => api.Count(), []);
  return (
    <button type="button" onClick={() => navigate('/next')}>
      {`${state.path} ${state.computer.name} ${count.value ?? '…'}`}
    </button>
  );
}

const page = PluginUi.define(CountPlugin, { Page });

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'neutral',
  title: 'Count',
  computer: { id: 'ada', name: 'Ada-MacBook' },
};

const wiresFor = (moved: Array<string>): HostWires => ({
  host: inProcess(
    SandboxApi,
    SandboxApi.toLayer({
      Watch: () => Stream.concat(Stream.make(STATE), Stream.never),
      Navigate: ({ path }) => Effect.sync(() => void moved.push(path)),
      Toast: () => Effect.void,
      Confirm: () => Effect.succeed(true),
      Copy: () => Effect.void,
      Open: () => Effect.void,
    }),
  ),
  api: inProcess(
    CountApi,
    CountApi.toLayer({
      Count: () => Stream.concat(Stream.make(1, 2, 3), Stream.never),
    }),
  ),
  account: null,
});

const settled = async (expectation: () => void) => {
  for (let tries = 0; ; tries++) {
    try {
      expectation();
      return;
    } catch (error) {
      if (tries > 50) throw error;
      await act(() => new Promise((done) => setTimeout(done, 10)));
    }
  }
};

describe('a page in component mode', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it('reads its host and its own Plugin API through the wires it is handed', async () => {
    const moved: Array<string> = [];
    const wires = wiresFor(moved);
    act(() =>
      root.render(
        <HostProvider page={page} wires={wires}>
          <page.Page />
        </HostProvider>,
      ),
    );
    await settled(() => expect(container.textContent).toBe('/ Ada-MacBook 3'));
    act(() => container.querySelector('button')?.click());
    await settled(() => expect(moved).toEqual(['/next']));
  });

  it('shows why when its host cannot be reached', async () => {
    const wires: HostWires = {
      ...wiresFor([]),
      host: Layer.effect(
        RpcClient.Protocol,
        Effect.fail(new Error('The App is gone')),
      ),
    };
    act(() =>
      root.render(
        <HostProvider page={page} wires={wires} failed={(why) => why}>
          <page.Page />
        </HostProvider>,
      ),
    );
    await settled(() => expect(container.textContent).toBe('The App is gone'));
  });
});
