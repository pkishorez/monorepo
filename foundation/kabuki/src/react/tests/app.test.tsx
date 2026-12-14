import { StrictMode, act } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import type { Root as ReactRoot } from 'react-dom/client';
import { prerender } from 'react-dom/static';
import { Context, Effect, Layer, Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Actor, Runtime, Snapshot } from '../../core/index.ts';
import type { Entry, SavedSnapshot } from '../../core/types.ts';
import { Kabuki, View } from '../public.ts';
import type { AppRuntime } from '../types.ts';
import type { AppSetup } from '../app.tsx';
import { registry } from '../registry.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const Counter = Actor.define('Counter', {
  model: Schema.Struct({ count: Schema.Number }),
  message: Schema.TaggedUnion({ Bumped: {} }),
}).build({
  init: () => ({ model: { count: 0 } }),
  on: { Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }) },
});

let sends: Record<string, (message: { _tag: 'Bumped' }) => void> = {};
const CounterView = View.make(Counter, (self) => {
  sends[self.path] = self.send;
  return <output>{self.model.count}</output>;
});

const bumping = (n: number) => {
  const runtime = Runtime.make(Counter);
  const played: Array<Entry> = [];
  runtime.subscribe((entries) => void played.push(...entries));
  for (let i = 0; i < n; i++) runtime.root.send({ _tag: 'Bumped' });
  return { runtime, played };
};

const bumped = async (n: number): Promise<SavedSnapshot> => {
  const { runtime } = bumping(n);
  const saved = Snapshot.save(Counter, runtime.snapshot);
  await runtime.dispose();
  return saved;
};

const at = async (n: number) => Snapshot.load(Counter, await bumped(n));

const startingAt = async (n: number, time = 100) => {
  const { root } = await at(n);
  return Snapshot.save(Counter, { root, at: time });
};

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
  localStorage.clear();
  sends = {};
  host = document.createElement('div');
  document.body.append(host);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  host.remove();
  vi.restoreAllMocks();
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

describe('the first draw', () => {
  it('draws init on the first render, before the Runtime', async () => {
    const App = View.app(CounterView);
    root = createRoot(host);
    act(() => root!.render(<App />));
    expect(host.textContent).toBe('0');
    await started(host);
    expect(host.textContent).toBe('1');
  });

  it('draws a saved Snapshot, then carries on from it', async () => {
    const App = View.app(CounterView, { saved: await bumped(3) });
    root = createRoot(host);
    await act(async () => root!.render(<App fallback="…" />));
    expect(host.textContent).toBe('3');
    await started(host);
    expect(host.textContent).toBe('4');
  });

  it('draws a saved Snapshot at its own Time', async () => {
    const App = View.app(CounterView, { saved: await startingAt(5, 500) });
    root = createRoot(host);
    await act(async () => root!.render(<App />));
    expect(host.textContent).toBe('5');
    expect(App.useRuntime).toBeDefined();
  });
});

describe('on a server', () => {
  const html = async (node: React.ReactNode) => {
    const { prelude } = await prerender(node);
    let out = '';
    const reader = prelude.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out;
      out += decoder.decode(value);
    }
  };

  it('renders init with no saved Snapshot', async () => {
    const App = View.app(CounterView);
    expect(await html(<App />)).toContain('<output>0</output>');
  });

  it('renders a saved Snapshot, and the client hydrates it', async () => {
    const App = View.app(CounterView, { saved: await bumped(7) });
    const served = await html(<App />);
    expect(served).toContain('<output>7</output>');

    host.innerHTML = served;
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => {
      root = hydrateRoot(host, <App />);
    });
    expect(host.textContent).toBe('7');
    const about = errors.mock.calls.map((call) => String(call[0]));
    expect(about.filter((e) => !e.includes('multiple renderers'))).toEqual([]);
    await started(host);
    expect(host.textContent).toBe('8');
  });
});

describe('a Snapshot given when drawn', () => {
  const html = async (node: React.ReactNode) => {
    const { prelude } = await prerender(node);
    let out = '';
    const reader = prelude.getReader();
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return out;
      out += decoder.decode(value);
    }
  };

  it('a server draws each request its own, at once, in one process', async () => {
    const App = View.app(CounterView);
    const [three, seven] = await Promise.all([
      html(<App saved={await bumped(3)} />),
      html(<App saved={await startingAt(7)} />),
    ]);
    expect(three).toContain('<output>3</output>');
    expect(seven).toContain('<output>7</output>');
    expect(await html(<App />)).toContain('<output>0</output>');
    expect(registry.left('Counter')).toBeUndefined();
  });

  it('is drawn on the first render, without suspending', () => {
    return startingAt(5).then((saved) => {
      const App = View.app(CounterView);
      root = createRoot(host);
      act(() => root!.render(<App saved={saved} fallback="…" />));
      expect(host.textContent).toBe('5');
    });
  });

  it.each([
    ['a saved Snapshot', () => bumped(4), 4],
    ['a saved Snapshot at its own Time', () => startingAt(4), 4],
  ])(
    'the browser hydrates %s as the server drew it, then the Runtime starts from it',
    async (_, make, count) => {
      const App = View.app(CounterView);
      const saved = await make();
      const served = await html(<App saved={saved} />);
      expect(served).toContain(`<output>${count}</output>`);

      const sent = JSON.parse(JSON.stringify(saved)) as SavedSnapshot;
      host.innerHTML = served;
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      await act(async () => {
        root = hydrateRoot(host, <App saved={sent} />);
      });
      expect(host.textContent).toBe(`${count}`);
      const about = errors.mock.calls.map((call) => String(call[0]));
      expect(about.filter((e) => !e.includes('multiple renderers'))).toEqual(
        [],
      );
      await started(host);
      expect(host.textContent).toBe(`${count + 1}`);
      expect(registry.left('Counter')!.snapshot.root.model).toEqual({
        count: count + 1,
      });
    },
  );

  it('is not taken over a Snapshot the app already has, as after a hot reload', async () => {
    const App = View.app(CounterView);
    root = createRoot(host);
    act(() => root!.render(<App />));
    await started(host);
    await act(async () => root!.unmount());

    root = createRoot(host);
    await act(async () => root!.render(<App saved={await bumped(9)} />));
    expect(host.textContent).toBe('1');
  });
});

describe('useRuntime', () => {
  it('has no Runtime on a server, where the app is only drawn', async () => {
    const App = View.app(CounterView, { saved: await bumped(3) });
    const Probe = () => {
      const { runtime, seeking } = App.useRuntime();
      return <i>{`${runtime === null}/${seeking === null}`}</i>;
    };
    const { prelude } = await prerender(
      <>
        <Probe />
        <App />
      </>,
    );
    const reader = prelude.getReader();
    let served = '';
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      served += new TextDecoder().decode(value);
    }
    expect(served).toContain('<i>true/true</i>');
    expect(served).toContain('<output>3</output>');
  });

  it('reads the Runtime made from the saved Snapshot', async () => {
    const App = View.app(CounterView, { saved: await bumped(2) });
    let seen: ReturnType<typeof App.useRuntime> | undefined;
    const Probe = () => {
      seen = App.useRuntime();
      return null;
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
    await tick();
    expect(seen!.runtime!.snapshot.root.model).toEqual({ count: 2 });
    expect(seen!.runtime!.running).toBe(true);
  });
});

const probed = async <A,>(App: {
  (props: object): React.ReactNode;
  useRuntime: () => AppRuntime<A>;
}) => {
  let seen: AppRuntime<A> | undefined;
  const Probe = () => {
    seen = App.useRuntime();
    return null;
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
  await tick();
  return () => seen!;
};

describe('Time Travel', () => {
  it('draws a Snapshot Sought while the Runtime runs on, and drops a Send from the past', async () => {
    const App = View.app(CounterView, { saved: await bumped(4) });
    const seen = await probed(App);
    await started(host);
    expect(host.textContent).toBe('5');
    const runtime = seen().runtime!;
    const two = await at(2);

    await act(async () => seen().seek(two));
    expect(host.textContent).toBe('2');
    expect(seen().seeking).toBe(two);
    expect(seen().runtime).toBe(runtime);
    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('2');
    expect(runtime.snapshot.root.model).toEqual({ count: 5 });

    await act(async () => seen().runtime!.root.send({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('2');

    await act(async () => seen().toHead());
    expect(host.textContent).toBe('6');
    expect(seen().seeking).toBe(null);
    expect(seen().runtime).toBe(runtime);
    expect(runtime.running).toBe(true);
  });

  it('keeps the past Instances, and their DOM, from one Seek to the next', async () => {
    const App = View.app(CounterView);
    const seen = await probed(App);
    await started(host);
    await act(async () => seen().seek(Snapshot.init(Counter)));
    const output = host.querySelector('output');
    expect(output?.textContent).toBe('0');
    await act(async () => seen().seek(await at(3)));
    expect(host.querySelector('output')).toBe(output);
    expect(output?.textContent).toBe('3');
  });

  it('a Seek to a Snapshot of another app is logged and kept as the failure', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Other = Actor.define('Other', {}).build({});
    const App = View.app(CounterView);
    const seen = await probed(App);
    await started(host);
    await act(async () =>
      seen().seek(Snapshot.init(Other) as unknown as Snapshot<typeof Counter>),
    );
    expect(ours(errors)[0]).toContain('Counter could not seek');
    expect(seen().failure?.what).toBe('seek');
    expect(seen().seeking).toBe(null);
    await act(async () => seen().seek(Snapshot.init(Counter)));
    expect(seen().failure).toBe(null);
    expect(host.textContent).toBe('0');
  });
});

describe('across mounts and hot reloads', () => {
  it('a new app with the same name carries on from the Snapshot the last one left', async () => {
    const First = View.app(CounterView);
    root = createRoot(host);
    act(() => root!.render(<First />));
    await started(host);
    await act(() => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('2');
    await act(async () => root!.unmount());

    const Reloaded = Actor.define('Counter', {
      model: Schema.Struct({ count: Schema.Number }),
      message: Schema.TaggedUnion({ Bumped: {} }),
    }).build({
      init: () => ({ model: { count: 0 } }),
      on: {
        Bumped: (_, { model }) => ({ model: { count: model.count + 10 } }),
      },
    });
    const ReloadedView = View.make(Reloaded, (self) => {
      sends[self.path] = self.send;
      return <output>{self.model.count}</output>;
    });
    const Second = View.app(ReloadedView);
    root = createRoot(host);
    await act(async () => root!.render(<Second />));
    expect(host.textContent).toBe('2');
    await started(host);
    expect(host.textContent).toBe('12');
  });

  it('a new app whose code no longer reads the Snapshot left, starts over and says so', async () => {
    const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const First = View.app(CounterView);
    root = createRoot(host);
    act(() => root!.render(<First />));
    await started(host);
    expect(host.textContent).toBe('1');
    await act(async () => root!.unmount());

    const Reloaded = Actor.define('Counter', {
      model: Schema.Struct({ total: Schema.Number }),
      message: Schema.TaggedUnion({ Bumped: {} }),
    }).build({
      init: () => ({ model: { total: 100 } }),
      on: {
        Bumped: (_, { model }) => ({ model: { total: model.total + 1 } }),
      },
    });
    const ReloadedView = View.make(Reloaded, (self) => {
      sends[self.path] = self.send;
      return <output>{self.model.total}</output>;
    });
    const Second = View.app(ReloadedView);
    root = createRoot(host);
    await act(async () => root!.render(<Second />));
    expect(host.textContent).toBe('100');
    expect(warnings.mock.calls.map((call) => String(call[0]))).toEqual([
      expect.stringContaining('[@kestack/kabuki] Counter starts over: '),
    ]);
    await started(host);
    expect(host.textContent).toBe('101');
    expect(registry.left('Counter')!.snapshot.root.model).toEqual({
      total: 101,
    });
  });

  it('mounted again, carries on as it was left', async () => {
    const App = View.app(CounterView);
    root = createRoot(host);
    act(() => root!.render(<App />));
    await started(host);
    await act(async () => root!.unmount());
    await tick();

    root = createRoot(host);
    await act(async () => root!.render(<App />));
    expect(host.textContent).toBe('1');
    await started(host);
    expect(host.textContent).toBe('2');
  });

  it('a new app with the same name carries on with the Input the Snapshot was made with', async () => {
    const From = Actor.define('From', {
      input: Schema.Struct({ start: Schema.Number }),
      model: Schema.Struct({ count: Schema.Number }),
      message: Schema.TaggedUnion({ Bumped: {} }),
    }).build({
      init: ({ start }) => ({ model: { count: start } }),
      on: {
        Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }),
      },
    });
    const FromView = View.make(From, (self) => {
      sends['Counter'] = self.send;
      return <output>{self.model.count}</output>;
    });
    const input = vi.fn(() => ({ start: 5 }));
    const First = View.app(FromView, { input });
    root = createRoot(host);
    act(() => root!.render(<First />));
    expect(host.textContent).toBe('5');
    await act(async () => root!.unmount());
    await tick();

    const Second = View.app(FromView, { input });
    root = createRoot(host);
    await act(async () => root!.render(<Second />));
    expect(host.textContent).toBe('5');
    await started(host);
    expect(host.textContent).toBe('6');
    await act(async () => root!.unmount());
    await tick();

    const Third = View.app(FromView, { input });
    root = createRoot(host);
    await act(async () => root!.render(<Third />));
    expect(host.textContent).toBe('6');
    expect(input).toHaveBeenCalledOnce();
  });

  it('two apps with the same name mounted at once are an error, and the second keeps its own Snapshot', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const One = View.app(CounterView);
    const Two = View.app(CounterView, { saved: await bumped(5) });
    const second = document.createElement('div');
    document.body.append(second);
    const one = createRoot(host);
    const two = createRoot(second);
    await act(async () => one.render(<One />));
    await act(async () => two.render(<Two />));
    await tick();
    expect(errors).toHaveBeenCalledWith(
      expect.stringContaining('two apps named Counter'),
    );
    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    await tick();
    expect(second.textContent).toBe('6');
    await act(async () => {
      one.unmount();
      two.unmount();
    });
    second.remove();
  });

  it('a new app drawn in place of the last in one commit, as a hot reload does, takes over its name and carries on', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const First = View.app(CounterView);
    root = createRoot(host);
    act(() => root!.render(<First />));
    await started(host);
    await act(() => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('2');

    const Second = View.app(CounterView);
    await act(async () => root!.render(<Second />));
    await tick();
    expect(ours(errors)).toEqual([]);
    await act(() => sends['Counter']!({ _tag: 'Bumped' }));
    await tick();
    expect(host.textContent).toBe('3');
  });

  it('apps with their own names keep their own Snapshots', async () => {
    const One = View.app(CounterView, { name: 'one' });
    root = createRoot(host);
    act(() => root!.render(<One />));
    await started(host);
    await act(async () => root!.unmount());

    const Two = View.app(CounterView, { name: 'two' });
    root = createRoot(host);
    act(() => root!.render(<Two />));
    expect(host.textContent).toBe('0');
  });
});

const ours = (errors: {
  mock: { calls: ReadonlyArray<ReadonlyArray<unknown>> };
}) =>
  errors.mock.calls
    .map((call) => String(call[0]))
    .filter((message) => message.includes('[@kestack/kabuki]'));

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

  it('unmounted while starting, stops the start quietly and leaves its Snapshot', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const App = View.app(CounterView, {
      layer: Layer.effectDiscard(Effect.never),
      saved: await bumped(2),
    });
    root = createRoot(host);
    await act(async () => root!.render(<App />));
    await act(async () => root!.unmount());
    root = undefined;
    await tick();
    expect(ours(errors)).toEqual([]);
    expect(registry.left('Counter')?.snapshot.root.model).toEqual({
      count: 2,
    });
  });
});

describe('the registry', () => {
  it('tells a watcher when an app is mounted, and when it lets its name go', async () => {
    const told: Array<string> = [];
    const App = View.app(CounterView, { name: 'watched' });
    const stop = registry.watch((app, mounted) =>
      told.push(`${app.name} ${mounted} ${app.runtime !== null}`),
    );
    root = createRoot(host);
    await act(async () => root!.render(<App />));
    expect(told).toEqual(['watched true true']);
    expect(registry.app('watched')?.runtime?.running).toBe(true);
    const late: Array<string> = [];
    const stopLate = registry.watch((app, mounted) =>
      late.push(`${app.name} ${mounted}`),
    );
    expect(late).toEqual(['watched true']);
    await act(async () => root!.unmount());
    root = undefined;
    expect(told).toEqual(['watched true true', 'watched false true']);
    expect(registry.app('watched')).toBeUndefined();
    stop();
    stopLate();
  });
});

describe('Attachments', () => {
  it('is called once with the running app, which it reads as it is now, and stopped at the last unmount', async () => {
    const stops: Array<string> = [];
    let held: AppRuntime | undefined;
    let heard = 0;
    const App = View.app(CounterView, {
      attach: [
        (runtime) => {
          held = runtime;
          const unsubscribe = runtime.subscribe(() => heard++);
          return () => {
            unsubscribe();
            stops.push('stopped');
          };
        },
      ],
    });
    root = createRoot(host);
    await act(async () => root!.render(<App />));
    await started(host);
    expect(held?.runtime?.running).toBe(true);
    expect(held?.runtime?.snapshot.root.model).toEqual({ count: 1 });
    expect(heard).toBeGreaterThan(0);
    await act(async () => root!.unmount());
    root = undefined;
    expect(stops).toEqual(['stopped']);
  });

  it('one that throws, starting or stopping, is logged; the app and the others run on', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const stops: Array<string> = [];
    const App = View.app(CounterView, {
      attach: [
        () => {
          throw new Error('no');
        },
        () => () => {
          throw new Error('no');
        },
        () => () => stops.push('kept'),
      ],
    });
    root = createRoot(host);
    await act(async () => root!.render(<App />));
    await started(host);
    expect(host.textContent).toBe('1');
    await act(async () => root!.unmount());
    root = undefined;
    expect(stops).toEqual(['kept']);
    expect(ours(errors)).toEqual([
      '[@kestack/kabuki] Counter could not start an Attachment',
      '[@kestack/kabuki] Counter could not stop an Attachment',
    ]);
  });
});

describe('useRuntime controls', () => {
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

  it('stop stops the work and drops each click; start runs it again, on the same Runtime', async () => {
    const App = View.app(CounterView);
    const seen = await probed(App);
    await started(host);
    const runtime = seen().runtime!;
    await act(async () => seen().stop());
    await tick();
    expect(runtime.running).toBe(false);
    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('1');
    expect(runtime.snapshot.root.model).toEqual({ count: 1 });

    await act(async () => seen().start());
    await tick();
    expect(seen().runtime).toBe(runtime);
    expect(runtime.running).toBe(true);
    expect(seen().failure).toBe(null);
    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('2');
  });

  it('fork moves the same Runtime to a Snapshot, and it carries on from there', async () => {
    const App = View.app(CounterView, { saved: await bumped(4) });
    const seen = await probed(App);
    await started(host);
    const runtime = seen().runtime!;
    await act(async () => seen().seek(await at(2)));

    await act(async () => seen().fork(seen().seeking!));
    await tick();
    expect(seen().runtime).toBe(runtime);
    expect(runtime.running).toBe(true);
    expect(seen().seeking).toBe(null);
    expect(host.textContent).toBe('2');

    await started(host);
    expect(host.textContent).toBe('3');

    await act(async () => seen().fork(Snapshot.init(Counter)));
    await tick();
    expect(host.textContent).toBe('0');
  });

  it('startOver goes to init on the same Runtime', async () => {
    const App = View.app(CounterView, { saved: await bumped(4) });
    const seen = await probed(App);
    await started(host);
    const runtime = seen().runtime!;
    expect(host.textContent).toBe('5');

    await act(async () => seen().startOver());
    await tick();
    expect(seen().runtime).toBe(runtime);
    expect(runtime.running).toBe(true);
    expect(seen().failure).toBe(null);
    expect(seen().seeking).toBe(null);
    expect(runtime.snapshot.at).toBe(0);
    expect(host.textContent).toBe('0');

    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('1');
  });

  it('reopen builds the Layer again, runs before on it, and makes a new Runtime from init', async () => {
    const Asked = Context.Reference<string>('test/Asked', {
      defaultValue: () => 'none',
    });
    const heard: Array<string> = [];
    const layer = Layer.effectDiscard(
      Effect.acquireRelease(
        Effect.gen(function* () {
          heard.push(`built, asked ${yield* Asked}`);
        }),
        () => Effect.sync(() => void heard.push('released')),
      ),
    );
    const stops: Array<string> = [];
    const App = View.app(CounterView, {
      layer,
      saved: await bumped(2),
      attach: [() => () => stops.push('stopped')],
    });
    const seen = await probed(App);
    await started(host);
    const first = seen().runtime!;
    expect(host.textContent).toBe('3');
    expect(heard).toEqual(['built, asked none']);

    let reopened: Runtime<typeof Counter> | undefined;
    await act(async () => {
      reopened = await seen().reopen({
        provide: Layer.succeed(Asked, 'yes'),
        before: Effect.sync(() => void heard.push('before')),
        running: false,
      });
    });
    expect(heard).toEqual([
      'built, asked none',
      'released',
      'built, asked yes',
      'before',
    ]);
    expect(reopened).toBe(seen().runtime);
    expect(reopened).not.toBe(first);
    expect(first.running).toBe(false);
    expect(reopened!.running).toBe(false);
    expect(reopened!.snapshot.root.model).toEqual({ count: 0 });
    expect(stops).toEqual([]);

    await act(async () => seen().start());
    await started(host);
    expect(host.textContent).toBe('1');

    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    let failed: unknown;
    await act(async () => {
      await seen()
        .reopen({ before: Effect.fail('no') })
        .catch((error: unknown) => void (failed = error));
    });
    expect(failed).toBe('no');
    expect(seen().failure?.what).toBe('reopen');
    expect(ours(errors)).toEqual([
      '[@kestack/kabuki] Counter could not reopen:',
    ]);
    expect(seen().runtime?.running).toBe(true);

    await act(async () => {
      await seen()
        .reopen({ provide: Layer.effectDiscard(Effect.die('no Layer')) })
        .catch(() => {});
    });
    expect(seen().failure?.what).toBe('reopen');
    expect(seen().runtime).not.toBeNull();
    await act(async () => {
      await seen().reopen();
    });
    expect(seen().failure).toBeNull();
    expect(seen().runtime?.running).toBe(true);
    await act(async () => root!.unmount());
    root = undefined;
    expect(heard.at(-1)).toBe('released');
    expect(stops).toEqual(['stopped']);
  });

  it('reopens asked at once run one after another, and the last is the app', async () => {
    let open = 0;
    let builds = 0;
    const layer = Layer.effectDiscard(
      Effect.acquireRelease(
        Effect.sync(() => void (open++, builds++)),
        () => Effect.sync(() => void open--),
      ),
    );
    const App = View.app(CounterView, { layer });
    const seen = await probed(App);
    await started(host);
    let made: Array<Runtime<typeof Counter>> = [];
    await act(async () => {
      made = await Promise.all([
        seen().reopen(),
        seen().reopen(),
        seen().reopen(),
      ]);
    });
    const [first, second, last] = made;
    expect(new Set(made).size).toBe(3);
    expect(first!.running).toBe(false);
    expect(second!.running).toBe(false);
    expect(last!.running).toBe(true);
    expect(seen().runtime).toBe(last);
    expect(builds).toBe(4);
    expect(open).toBe(1);
    await act(async () => root!.unmount());
    root = undefined;
    await tick();
    expect(open).toBe(0);
  });

  it('unmounted during a reopen, lets go of what the reopen built', async () => {
    let open = 0;
    const layer = Layer.effectDiscard(
      Effect.acquireRelease(
        Effect.sync(() => void open++),
        () => Effect.sync(() => void open--),
      ),
    );
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const App = View.app(CounterView, { layer });
    const seen = await probed(App);
    await started(host);
    const app = seen();
    let letGo: () => void = () => {};
    const waiting = new Promise<void>((done) => (letGo = done));
    let failed: unknown;
    const reopening = app
      .reopen({ before: Effect.promise(() => waiting) })
      .catch((error: unknown) => void (failed = error));
    await tick();
    expect(open).toBe(1);
    await act(async () => root!.unmount());
    root = undefined;
    letGo();
    await reopening;
    await tick();
    expect(String(failed)).toMatch(/Counter was unmounted while it reopened/);
    expect(app.runtime).toBe(null);
    expect(open).toBe(0);
    expect(ours(errors)).toContain(
      '[@kestack/kabuki] Counter could not reopen:',
    );
  });

  it('fork while stopped only moves the Runtime, and stays stopped', async () => {
    const App = View.app(CounterView, { saved: await bumped(3) });
    const seen = await probed(App);
    await started(host);
    const runtime = seen().runtime!;
    await act(async () => seen().stop());
    await tick();
    const one = await at(1);
    await act(async () => seen().fork(one));
    await tick();
    expect(runtime.running).toBe(false);
    expect(runtime.snapshot.root).toBe(one.root);
    expect(host.textContent).toBe('1');
    await act(async () => sends['Counter']!({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('1');
  });

  it('a Fork to a Snapshot of another app is logged and kept as the failure', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const Other = Actor.define('Other', {}).build({});
    const App = View.app(CounterView);
    const seen = await probed(App);
    await started(host);
    const runtime = seen().runtime;
    expect(seen().failure).toBe(null);
    await act(async () =>
      seen().fork(Snapshot.init(Other) as unknown as Snapshot<typeof Counter>),
    );
    await tick();
    expect(ours(errors)[0]).toContain('Counter could not fork');
    expect(seen().failure?.what).toBe('fork');
    expect(String(seen().failure?.error)).toContain('whose root is Other');
    expect(seen().runtime).toBe(runtime);
    await act(async () => seen().start());
    await tick();
    expect(seen().failure).toBe(null);
    expect(seen().runtime!.running).toBe(true);
  });

  it('a Layer that fails is logged; the app still plays its Sends', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const App = View.app(CounterView, {
      layer: Layer.effectDiscard(Effect.die(new Error('no server'))),
    });
    await probed(App);
    await tick();
    expect(ours(errors)[0]).toContain('no server');
    await started(host);
    expect(host.textContent).toBe('1');
  });
});

describe('<Kabuki>', () => {
  const ButtonView = View.make(Counter, (self) => (
    <button onClick={() => self.send({ _tag: 'Bumped' })}>
      {self.model.count}
    </button>
  ));
  const click = (within: HTMLElement) =>
    act(() => within.querySelector('button')!.click());

  it('draws a Runtime, and a click Sends to it from its View', async () => {
    const { runtime, played } = bumping(0);
    root = createRoot(host);
    await act(async () =>
      root!.render(<Kabuki of={runtime} view={ButtonView} />),
    );
    expect(host.textContent).toBe('0');
    await click(host);
    expect(host.textContent).toBe('1');
    expect(played.at(-1)?.from).toEqual({
      kind: 'view',
      instance: 'Counter',
    });

    await act(async () => runtime.root.send({ _tag: 'Bumped' }));
    expect(host.textContent).toBe('2');
    await act(async () => root?.unmount());
    root = undefined;
    await runtime.dispose();
  });

  it('draws a Snapshot, drops its clicks, and the Runtime keeps going', async () => {
    const { runtime, played } = bumping(1);
    const first = runtime.snapshot;
    runtime.root.send({ _tag: 'Bumped' });
    runtime.root.send({ _tag: 'Bumped' });
    const past = document.createElement('div');
    document.body.append(past);
    const pastRoot = createRoot(past);
    root = createRoot(host);
    await act(async () => {
      root!.render(<Kabuki of={runtime} view={ButtonView} />);
      pastRoot.render(<Kabuki of={first} view={ButtonView} />);
    });
    expect(past.textContent).toBe('1');
    expect(host.textContent).toBe('3');

    await click(past);
    expect(past.textContent).toBe('1');
    expect(played).toHaveLength(3);

    await click(host);
    expect(host.textContent).toBe('4');
    expect(past.textContent).toBe('1');

    await act(async () => pastRoot.unmount());
    past.remove();
    await runtime.dispose();
  });

  it('draws a saved Snapshot with no Runtime', () => {
    return at(2).then((snapshot) => {
      root = createRoot(host);
      act(() => root!.render(<Kabuki of={snapshot} view={ButtonView} />));
      expect(host.textContent).toBe('2');
    });
  });

  it('drops a click while the Runtime is stopped', async () => {
    const { runtime, played } = bumping(1);
    root = createRoot(host);
    await act(async () =>
      root!.render(<Kabuki of={runtime} view={ButtonView} />),
    );
    await runtime.stop();
    await click(host);
    expect(host.textContent).toBe('1');
    expect(played).toHaveLength(1);
    await act(async () => root?.unmount());
    root = undefined;
    await runtime.dispose();
  });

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
