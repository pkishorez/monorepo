import { Context, Effect, Layer, Schema } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Actor, Snapshot } from '../../../core/index.ts';
import type { Runtime } from '../../../core/index.ts';
import { createApp } from '../app.ts';
import type { AnySetup, AppRuntime } from '../app.ts';
import { registry } from '../registry.ts';

const Counter = Actor.define('Counter', {
  input: { start: Schema.Number },
  model: { count: Schema.Number },
  message: { Bumped: {} },
}).build({
  init: ({ start }) => ({ model: { count: start } }),
  on: { Bumped: (_, { model }) => ({ model: { count: model.count + 1 } }) },
});

const BUMPED = { _tag: 'Bumped' } as const;

const Lamp = Actor.define('Lamp', {
  input: { color: Schema.String },
  props: { lit: Schema.Boolean },
  model: { color: Schema.String },
  message: { Pressed: {} },
  emits: { Pressed: {} },
}).build({
  init: ({ color }) => ({ model: { color } }),
  on: { Pressed: () => ({ emit: { _tag: 'Pressed' } }) },
});

const LampView = { actor: Lamp };

const at = (start: number) => Snapshot.init(Counter, { start });

const tick = () => new Promise((done) => setTimeout(done, 0));

const until = async (test: () => boolean) => {
  for (let tries = 0; tries < 50 && !test(); tries++) await tick();
  expect(test()).toBe(true);
};

const stops: Array<() => void> = [];

const open = async (setup: AnySetup = {}) => {
  const made = createApp(
    { actor: Counter },
    { input: () => ({ start: 0 }), ...setup },
  );
  const stop = made.mount();
  stops.push(stop);
  await until(() => made.app.runtime !== null);
  return {
    ...made,
    stop,
    count: () => (made.drawing().runtime.root.model as { count: number }).count,
    bump: () => made.app.runtime!.root.send(BUMPED),
    running: () => until(() => made.app.runtime?.running === true),
  };
};

let errors: ReturnType<typeof vi.spyOn>;
const logged = () =>
  errors.mock.calls.map((call: ReadonlyArray<unknown>) => String(call[0]));

const counted = () => {
  const now = { open: 0, builds: 0 };
  const layer = Layer.effectDiscard(
    Effect.acquireRelease(
      Effect.sync(() => {
        now.open += 1;
        now.builds += 1;
      }),
      () => Effect.sync(() => void (now.open -= 1)),
    ),
  );
  return { now, layer };
};

beforeEach(() => {
  registry.clear();
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(async () => {
  for (const stop of stops.splice(0)) stop();
  await tick();
  vi.restoreAllMocks();
});

describe('an app', () => {
  it('carries on from the app of its name with the Input the Snapshot was made with', async () => {
    const input = vi.fn(() => ({ start: 5 }));
    const first = await open({ input });
    await first.running();
    first.bump();
    first.stop();
    const second = await open({ input });
    expect(second.count()).toBe(6);
    expect(input).toHaveBeenCalledOnce();
  });

  it('starts from init when it starts fresh, whatever the last one was at', async () => {
    const first = await open();
    await first.running();
    first.bump();
    first.stop();
    const second = await open({ startsFresh: true });
    expect(second.count()).toBe(0);
    expect(logged()).toEqual([]);
  });

  it('is an error while another of its name is mounted, and keeps its own Snapshot', async () => {
    const one = await open();
    const two = await open({ input: () => ({ start: 5 }) });
    await one.running();
    await two.running();
    expect(logged()).toEqual([
      expect.stringContaining('two apps named Counter'),
    ]);
    two.bump();
    expect([one.count(), two.count()]).toEqual([0, 6]);
  });

  it('whose Layer fails logs it, and still plays its Sends', async () => {
    const made = await open({
      layer: Layer.effectDiscard(Effect.die(new Error('no server'))),
    });
    await until(() => logged().length > 0);
    expect(logged()[0]).toContain('no server');
    made.bump();
    expect(made.count()).toBe(1);
  });

  it('forked while stopped only moves, and stays stopped', async () => {
    const { app, count, bump, running } = await open();
    await running();
    const runtime = app.runtime!;
    app.stop();
    const one = at(1);
    app.fork(one);
    await tick();
    expect(runtime.running).toBe(false);
    expect(runtime.snapshot.root).toBe(one.root);
    bump();
    expect(count()).toBe(1);
  });
});

describe('an Attachment', () => {
  it('is called once with the running app, which it reads as it is now, and stopped with it', async () => {
    let held: AppRuntime<any> | undefined;
    let heard = 0;
    let stopped = 0;
    const { stop, running, bump } = await open({
      attach: [
        (app) => {
          held = app;
          const unsubscribe = app.subscribe(() => heard++);
          return () => {
            unsubscribe();
            stopped += 1;
          };
        },
      ],
    });
    await running();
    bump();
    expect(held?.runtime?.snapshot.root.model).toEqual({ count: 1 });
    expect(heard).toBeGreaterThan(0);
    stop();
    await until(() => stopped === 1);
  });

  it('that throws, starting or stopping, is logged; the app and the others run on', async () => {
    const kept: Array<string> = [];
    const { stop, running, bump, count } = await open({
      attach: [
        () => {
          throw new Error('no');
        },
        () => () => {
          throw new Error('no');
        },
        () => () => kept.push('kept'),
      ],
    });
    await running();
    bump();
    expect(count()).toBe(1);
    stop();
    await until(() => kept.length === 1);
    expect(logged()).toEqual([
      '[@kestack/kabuki] Counter could not start an Attachment',
      '[@kestack/kabuki] Counter could not stop an Attachment',
    ]);
  });
});

describe('reopen', () => {
  it('with drawn false, leaves what is drawn as it was until draw', async () => {
    const { app, bump, count } = await open();
    bump();
    expect(count()).toBe(1);
    await app.reopen({ drawn: false });
    expect(count()).toBe(1);
    app.draw();
    expect(count()).toBe(0);
    bump();
    expect(count()).toBe(1);
  });

  it('builds the Layer again, runs before on it, and keeps its Attachments', async () => {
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
    let stopped = 0;
    const { app, running, bump, count } = await open({
      layer,
      attach: [() => () => void (stopped += 1)],
    });
    await running();
    bump();
    const first = app.runtime!;
    const reopened = await app.reopen({
      provide: Layer.succeed(Asked, 'yes'),
      before: Effect.sync(() => void heard.push('before')),
      running: false,
    });
    expect(heard).toEqual([
      'built, asked none',
      'released',
      'built, asked yes',
      'before',
    ]);
    expect(reopened).toBe(app.runtime);
    expect(reopened).not.toBe(first);
    expect([first.running, reopened.running]).toEqual([false, false]);
    expect(count()).toBe(0);
    expect(stopped).toBe(0);
  });

  it('that fails says so, and the next mends it', async () => {
    const { app, running } = await open();
    await running();
    await expect(app.reopen({ before: Effect.fail('no') })).rejects.toBe('no');
    expect(app.failure?.what).toBe('reopen');
    expect(app.runtime?.running).toBe(true);
    await app
      .reopen({ provide: Layer.effectDiscard(Effect.die('no Layer')) })
      .catch(() => {});
    expect(app.failure?.what).toBe('reopen');
    expect(app.runtime).not.toBeNull();
    await app.reopen();
    expect(app.failure).toBeNull();
    expect(app.runtime?.running).toBe(true);
  });

  it('asked more than once runs one after another, and the last is the app', async () => {
    const { now, layer } = counted();
    const { app, running, stop } = await open({ layer });
    await running();
    const made: ReadonlyArray<Runtime<typeof Counter>> = await Promise.all([
      app.reopen(),
      app.reopen(),
      app.reopen(),
    ]);
    expect(new Set(made).size).toBe(3);
    expect(made.map((each) => each.running)).toEqual([false, false, true]);
    expect(app.runtime).toBe(made[2]);
    expect(now).toEqual({ open: 1, builds: 4 });
    stop();
    await until(() => now.open === 0);
  });

  it('let go of meanwhile, lets go of what it built', async () => {
    const { now, layer } = counted();
    const { app, running, stop } = await open({ layer });
    await running();
    let letGo = () => {};
    const waiting = new Promise<void>((done) => (letGo = done));
    const reopening = app.reopen({ before: Effect.promise(() => waiting) });
    const failed = expect(reopening).rejects.toThrow(
      /Counter was unmounted while it reopened/,
    );
    await tick();
    expect(now.open).toBe(1);
    stop();
    letGo();
    await failed;
    expect(app.runtime).toBe(null);
    await until(() => now.open === 0);
  });
});

describe('reopen alone', () => {
  it('opens and draws one Actor in place of the root, its Attachments kept, until a reopen without', async () => {
    let stopped = 0;
    const emitted: Array<unknown> = [];
    const { app, running, drawing, bump, count } = await open({
      attach: [() => () => void (stopped += 1)],
    });
    await running();
    bump();
    const alone = await app.reopen({
      alone: {
        actor: Lamp,
        view: LampView,
        input: { color: 'red' },
        props: { lit: true },
        emitted: (emit) => void emitted.push(emit),
      },
    });
    expect(app.runtime).toBe(alone);
    expect(drawing().runtime).toBe(alone);
    expect(drawing().view).toBe(LampView);
    expect(alone.root.model).toEqual({ color: 'red' });
    expect(alone.root.props).toEqual({ lit: true });
    alone.root.send({ _tag: 'Pressed' });
    await until(() => emitted.length === 1);
    expect(emitted).toEqual([{ _tag: 'Pressed' }]);

    const back = await app.reopen();
    expect(back.actor).toBe(Counter);
    expect(drawing().view).toBeUndefined();
    expect(count()).toBe(0);
    expect(stopped).toBe(0);
  });

  it('starts over from the Actor alone, and seeks its own Snapshots', async () => {
    const { app, running, drawing } = await open();
    await running();
    const alone = await app.reopen({
      alone: {
        actor: Lamp,
        view: LampView,
        input: { color: 'red' },
        props: { lit: true },
      },
    });
    const first = alone.snapshot;
    app.seek(first as never);
    expect(drawing().runtime.actor).toBe(Lamp);
    expect(drawing().view).toBe(LampView);
    app.toHead();
    app.startOver();
    await tick();
    expect(app.failure).toBeNull();
    expect(alone.snapshot.root).toBe(first.root);
  });

  it('leaves the app, not the Actor alone, for the next mount of its name', async () => {
    const first = await open();
    await first.running();
    await first.app.reopen({
      alone: {
        actor: Lamp,
        view: LampView,
        input: { color: 'red' },
        props: { lit: true },
      },
    });
    first.stop();
    await tick();
    const second = await open();
    expect(second.app.runtime?.actor).toBe(Counter);
    expect(second.count()).toBe(0);
  });
});
