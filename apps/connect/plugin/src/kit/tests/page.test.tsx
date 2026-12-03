import { Effect, Layer, Schema, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Page as KabukiPage } from '@kestack/kabuki/routing';
import { Rpc, RpcClient, RpcGroup } from 'effect/rpc';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import {
  HostProvider,
  type HostWires,
  InstanceApi,
  PluginUi,
  SandboxApi,
  type SandboxState,
} from '../ui.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const CountApi = RpcGroup.make(
  Rpc.make('Count', { success: Schema.Number, stream: true }),
  Rpc.make('Mark'),
);

const CountPlugin = { name: 'count', api: CountApi };

const CountShape = KabukiPage.define({
  description: 'The count of the one Instance this page is opened on.',
  path: '/',
  requires: [InstanceApi],
  data: { count: { schema: Schema.NullOr(Schema.Number), initial: null } },
});

const Count = CountShape.build({
  data: {
    count: {
      read: ({
        set,
      }: {
        readonly set: (count: number) => Effect.Effect<void>;
      }) =>
        Effect.flatMap(PluginUi.api(CountPlugin), (api) =>
          Effect.all(
            [
              Stream.runForEach(api.Count(), set),
              Effect.sleep('100 millis').pipe(Effect.andThen(api.Mark())),
            ],
            { concurrency: 'unbounded' },
          ).pipe(Effect.orDie),
        ),
    },
  },
});

const CountView = View.make(Count, ({ data }) => (
  <p>{`count ${data.count.value ?? '…'}`}</p>
));

const page = PluginUi.define(
  CountPlugin,
  PluginUi.tree(CountPlugin, {
    page: CountShape,
    live: Count,
    View: CountView,
  }),
);

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'neutral',
  title: 'Count',
  computer: { id: 'ada', name: 'Ada-MacBook' },
};

const wiresFor = (
  moved: Array<string>,
  marks: Array<'marked'> = [],
): HostWires => ({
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
      Mark: () => Effect.sync(() => void marks.push('marked')),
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

describe('a page on one Instance', () => {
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

  it('runs its tree on the one Instance it is opened on, reaching its API with PluginUi.api', async () => {
    const wires = wiresFor([]);
    act(() =>
      root.render(
        <HostProvider page={page} wires={wires}>
          <page.Page />
        </HostProvider>,
      ),
    );
    await settled(() => expect(container.textContent).toBe('count 3'));
  });

  it('keeps its API open until its tree stops, so a call made just after it closes still arrives', async () => {
    const marks: Array<'marked'> = [];
    const wires = wiresFor([], marks);
    act(() =>
      root.render(
        <HostProvider page={page} wires={wires}>
          <page.Page />
        </HostProvider>,
      ),
    );
    await settled(() => expect(container.textContent).toBe('count 3'));
    act(() => root.render(null));
    await settled(() => expect(marks).toEqual(['marked']));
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
