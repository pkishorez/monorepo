import { Effect, Schema, Stream, SubscriptionRef } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Page as KabukiPage } from '@kestack/kabuki/routing';
import { Rpc, RpcGroup } from 'effect/rpc';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { Plugin } from '../../contract/index.js';
import type { Reached } from '../../contract/page/index.js';
import {
  type FrameProps,
  PageApp,
  type PageSource,
  type Reaching,
} from '../page-runtime.js';
import { ConnectUiHost, PluginUi } from '../ui.js';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const HASH = 'a'.repeat(64);

const CountApi = RpcGroup.make(
  Rpc.make('Count', { success: Schema.Number, stream: true }),
);

const CountPlugin = Plugin.define({
  name: 'count',
  title: 'Count',
  about: 'Counts.',
  api: CountApi,
});

const EveryShape = KabukiPage.define({
  description: 'The count on every Computer this page reaches.',
  path: '/',
  requires: [ConnectUiHost],
  data: { seen: { schema: Schema.String, initial: '…' } },
});

const Every = EveryShape.build({
  data: {
    seen: {
      read: ({
        set,
      }: {
        readonly set: (seen: string) => Effect.Effect<void>;
      }) =>
        Effect.gen(function* () {
          const ui = yield* ConnectUiHost;
          const rpc = yield* PluginUi.rpc(CountPlugin);
          yield* Stream.runForEach(ui.computers, (now) =>
            Effect.gen(function* () {
              const parts: Array<string> = [];
              for (const computer of now.computers) {
                const client = yield* rpc.at(computer.id);
                const count =
                  client === null
                    ? 'away'
                    : String(
                        (yield* Stream.runHead(client.Count()).pipe(
                          Effect.orDie,
                        )).pipe((found) =>
                          found._tag === 'Some' ? found.value : 0,
                        ),
                      );
                parts.push(`${computer.name}:${count}`);
              }
              yield* set(parts.join(' '));
            }).pipe(Effect.scoped),
          );
        }),
    },
  },
});

const EveryView = View.make(Every, ({ data }) => <p>{data.seen.value}</p>);

const everyPage = PluginUi.define(
  CountPlugin,
  PluginUi.tree(CountPlugin, {
    page: EveryShape,
    live: Every,
    View: EveryView,
  }),
);

const counting = (count: number) =>
  inProcess(
    CountApi,
    CountApi.toLayer({
      Count: () => Stream.concat(Stream.make(count), Stream.never),
    }),
  );

const reachedOf = (computers: Reached['computers']): Reached => ({
  plugin: 'count',
  title: 'Count',
  code: { hash: HASH, base: 'https://x', withKey: false, files: {} },
  computers,
});

const computer = (id: string, reachable: boolean) => ({
  id,
  name: id.toUpperCase(),
  reachable,
  url: reachable ? `https://${id}.test` : null,
  key: `count.${id}`,
  plugins: [
    {
      plugin: 'count',
      hash: HASH,
      status: { _tag: 'Ready' as const },
    },
  ],
});

const sourceOf = async (
  start: Reaching,
  options: {
    readonly page?: typeof everyPage;
    readonly counts?: Readonly<Record<string, number>>;
  } = {},
) => {
  const reaching = await Effect.runPromise(SubscriptionRef.make(start));
  const linked: Array<string> = [];
  const source: PageSource = {
    plugin: 'count',
    reaching,
    reask: Effect.void,
    link: (computer) => {
      linked.push(computer);
      return counting(options.counts?.[computer] ?? 1);
    },
    load: (code) =>
      Effect.succeed({
        hash: code.hash,
        page: options.page ?? everyPage,
        css: '.count{}',
      }),
    store: MemoryStore.make(),
    statusPage: () => null,
  };
  return { source, reaching, linked };
};

function TestFrame({ phase, children }: FrameProps) {
  return (
    <div>
      <i>{phase._tag}</i>
      {children}
    </div>
  );
}

const chrome = {
  toast: () => undefined,
  confirm: () => Promise.resolve(true),
};

const settled = async (expectation: () => void) => {
  for (let tries = 0; ; tries++) {
    try {
      expectation();
      return;
    } catch (error) {
      if (tries > 100) throw error;
      await act(() => new Promise((done) => setTimeout(done, 10)));
    }
  }
};

describe('a Plugin page', () => {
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

  it('draws its tree over every Computer Reach answers, calling the reachable ones', async () => {
    const { source, linked } = await sourceOf(
      {
        _tag: 'Reached',
        reached: reachedOf([computer('ada', true), computer('nas', false)]),
        live: true,
        savedAt: 1,
      },
      { counts: { ada: 4 } },
    );
    act(() =>
      root.render(
        <PageApp source={source} Frame={TestFrame} chrome={chrome} />,
      ),
    );
    await settled(() =>
      expect(container.textContent).toBe('ReadyADA:4 NAS:away'),
    );
    expect(linked).toEqual(['ada']);
    expect(
      document.head.querySelector('style[data-connect-plugin]')?.textContent,
    ).toBe('.count{}');
  });

  it('follows Reach as it changes: a Computer coming back is reached without a reload', async () => {
    const { source, reaching } = await sourceOf({
      _tag: 'Reached',
      reached: reachedOf([computer('ada', false)]),
      live: true,
      savedAt: 1,
    });
    act(() =>
      root.render(
        <PageApp source={source} Frame={TestFrame} chrome={chrome} />,
      ),
    );
    await settled(() => expect(container.textContent).toBe('ReadyADA:away'));
    await act(() =>
      Effect.runPromise(
        SubscriptionRef.set(reaching, {
          _tag: 'Reached',
          reached: reachedOf([computer('ada', true)]),
          live: true,
          savedAt: 2,
        }),
      ),
    );
    await settled(() => expect(container.textContent).toBe('ReadyADA:1'));
  });

  it('draws nothing of the Plugin until Reach answers, and says who must sign in', async () => {
    const { source, reaching } = await sourceOf({ _tag: 'Checking' });
    act(() =>
      root.render(
        <PageApp source={source} Frame={TestFrame} chrome={chrome} />,
      ),
    );
    expect(container.textContent).toBe('Opening');
    await act(() =>
      Effect.runPromise(
        SubscriptionRef.set(reaching, { _tag: 'SignedOut', signIn: null }),
      ),
    );
    await settled(() => expect(container.textContent).toBe('SignedOut'));
  });

  it('says so when no Computer runs the Plugin', async () => {
    const { source } = await sourceOf({
      _tag: 'Reached',
      reached: reachedOf([]),
      live: true,
      savedAt: 1,
    });
    act(() =>
      root.render(
        <PageApp source={source} Frame={TestFrame} chrome={chrome} />,
      ),
    );
    await settled(() => expect(container.textContent).toBe('NoComputer'));
  });

  it('reloads into a new Version once Reach names one', async () => {
    const { source, reaching } = await sourceOf({
      _tag: 'Reached',
      reached: reachedOf([computer('ada', true)]),
      live: true,
      savedAt: 1,
    });
    let reloaded = 0;
    act(() =>
      root.render(
        <PageApp
          source={source}
          Frame={TestFrame}
          chrome={chrome}
          onReload={() => {
            reloaded += 1;
          }}
        />,
      ),
    );
    await settled(() => expect(container.textContent).toBe('ReadyADA:1'));
    const next = reachedOf([computer('ada', true)]);
    await act(() =>
      Effect.runPromise(
        SubscriptionRef.set(reaching, {
          _tag: 'Reached',
          reached: { ...next, code: { ...next.code!, hash: 'b'.repeat(64) } },
          live: true,
          savedAt: 2,
        }),
      ),
    );
    await settled(() => expect(reloaded).toBe(1));
  });

  it('keeps loading its code when Reach answers again before the code arrives', async () => {
    const { source, reaching } = await sourceOf({
      _tag: 'Reached',
      reached: reachedOf([computer('ada', true)]),
      live: false,
      savedAt: 1,
    });
    let arrive = () => {};
    const arrived = new Promise<void>((done) => {
      arrive = done;
    });
    const slow: PageSource = {
      ...source,
      load: (code) =>
        Effect.promise(() => arrived).pipe(
          Effect.andThen(source.load(code, reachedOf([]))),
        ),
    };
    act(() =>
      root.render(<PageApp source={slow} Frame={TestFrame} chrome={chrome} />),
    );
    await settled(() => expect(container.textContent).toBe('Opening'));
    await act(() =>
      Effect.runPromise(
        SubscriptionRef.set(reaching, {
          _tag: 'Reached',
          reached: reachedOf([computer('ada', true)]),
          live: true,
          savedAt: 2,
        }),
      ),
    );
    await act(async () => arrive());
    await settled(() => expect(container.textContent).toBe('ReadyADA:1'));
  });

  it("says it can't reach the Computer when Reach has no code because it is away", async () => {
    const { source } = await sourceOf({
      _tag: 'Reached',
      reached: { ...reachedOf([computer('ada', false)]), code: null },
      live: true,
      savedAt: 1,
    });
    act(() =>
      root.render(
        <PageApp source={source} Frame={TestFrame} chrome={chrome} />,
      ),
    );
    await settled(() => expect(container.textContent).toBe('Unreachable'));
  });
});
