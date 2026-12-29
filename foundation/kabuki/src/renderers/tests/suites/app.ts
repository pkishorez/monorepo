import { Context, Effect, Layer, Schema } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { Actor, Runtime, Snapshot } from '../../../core/index.ts';
import type { SavedSnapshot } from '../../../core/index.ts';
import type { AnySetup, AppRuntime } from '../../../shared/app/index.ts';
import { registry } from '../../../shared/app/registry.ts';
import { Counter } from '../fixture/actors.ts';
import type { AnyRenderer } from '../renderer.ts';
import { ours, running, stageOf, textOf } from '../stage.ts';

const BUMPED = { _tag: 'Bumped' } as const;

const at = (count: number): Snapshot<typeof Counter> => {
  const runtime = Runtime.make(Counter);
  for (let i = 0; i < count; i++) runtime.root.send(BUMPED);
  const { snapshot } = runtime;
  void runtime.dispose();
  return snapshot;
};

const saved = (count: number): SavedSnapshot =>
  JSON.parse(JSON.stringify(Snapshot.save(Counter, at(count))));

const Other = Actor.define('Other', {}).build({});
const ofAnotherApp = () =>
  Snapshot.init(Other) as unknown as Snapshot<typeof Counter>;

const appStage = <Node>(renderer: AnyRenderer<Node>) => {
  const { views } = renderer;
  const stage = stageOf(renderer);
  const counter = (setup?: AnySetup) => renderer.app(views.counter, setup);
  const bump = () => stage.send('Counter', BUMPED);

  const opened = async (setup: AnySetup = {}) => {
    const { attach, app } = running();
    const App = counter({ ...setup, attach });
    await stage.show(App());
    await stage.until(() => app().runtime?.running === true);
    return { app, runtime: app().runtime! };
  };
  return { stage, counter, bump, opened };
};

export const appSuite = <Node>(renderer: AnyRenderer<Node>) => {
  const { flush } = renderer;
  const { stage, counter, bump, opened } = appStage(renderer);

  describe('an app first drawn', () => {
    it('draws init at once, then runs', async () => {
      const { attach, app } = running();
      stage.open(counter({ attach })());
      expect(stage.text()).toBe('0');
      await flush();
      await stage.until(() => app().runtime?.running === true);
      await bump();
      expect(stage.text()).toBe('1');
    });

    it('draws a saved Snapshot, then carries on from it', async () => {
      const { runtime } = await opened({ saved: saved(3) });
      expect(stage.text()).toBe('3');
      await bump();
      expect(stage.text()).toBe('4');
      expect(runtime.snapshot.root.model).toEqual({ count: 4 });
    });

    it('given a Snapshot as it is drawn, draws that one first', async () => {
      stage.open(counter()({ saved: saved(5), fallback: 'loading' }));
      expect(stage.text()).toBe('5');
      await flush();
      await bump();
      expect(stage.text()).toBe('6');
    });
  });

  if ('html' in renderer)
    describe('an app drawn by a server', () => {
      const { html } = renderer;
      it('gives each request its own Snapshot, and runs nothing', () => {
        const App = counter();
        const drawn = [
          html(App({ saved: saved(3) })),
          html(App({ saved: saved(7) })),
          html(App()),
        ];
        expect(drawn.map(textOf)).toEqual(['3', '7', '0']);
        expect(registry.left('Counter')).toBeUndefined();
      });

      it('is taken over by the browser as it is, then runs', async () => {
        const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
        const served = html(counter()({ saved: saved(4) }));
        await stage.takeOver(served, counter()({ saved: saved(4) }));
        expect(stage.text()).toBe('4');
        expect(errors).not.toHaveBeenCalled();
        await bump();
        expect(stage.text()).toBe('5');
      });
    });

  describe('an app mounted again', () => {
    it('carries on as it was left', async () => {
      const App = counter();
      await stage.show(App());
      await bump();
      await stage.close();
      await stage.show(App());
      expect(stage.text()).toBe('1');
      await bump();
      expect(stage.text()).toBe('2');
    });

    it('carries on from the app of the same name, as after a hot reload', async () => {
      await stage.show(counter()());
      await bump();
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      await stage.redraw(counter()());
      await flush();
      expect(ours(errors)).toEqual([]);
      expect(stage.text()).toBe('1');
      await bump();
      expect(stage.text()).toBe('2');
    });
  });

  describe('Time Travel', () => {
    it('draws a Snapshot Sought while the Runtime runs on, and drops a Send from the past', async () => {
      const { app, runtime } = await opened({ saved: saved(5) });
      const two = at(2);
      await flush(() => app().seek(two));
      expect(stage.text()).toBe('2');
      expect(app().seeking).toBe(two);
      await bump();
      expect(stage.text()).toBe('2');
      expect(runtime.snapshot.root.model).toEqual({ count: 5 });
      await flush(() => runtime.root.send(BUMPED));
      expect(stage.text()).toBe('2');
      await flush(() => app().toHead());
      expect(stage.text()).toBe('6');
      expect(app().seeking).toBe(null);
      expect(app().runtime).toBe(runtime);
    });

    it('keeps the DOM from one Seek to the next', async () => {
      const { app } = await opened();
      await flush(() => app().seek(at(1)));
      const output = stage.find('output');
      await flush(() => app().seek(at(3)));
      expect(stage.find('output')).toBe(output);
      expect(output.textContent).toBe('3');
    });

    it('forks the same Runtime to a Snapshot, and carries on from there', async () => {
      const { app, runtime } = await opened({ saved: saved(5) });
      await flush(() => app().seek(at(2)));
      await flush(() => app().fork(app().seeking!));
      await stage.until(() => runtime.running);
      expect(stage.text()).toBe('2');
      expect(app().runtime).toBe(runtime);
      expect(app().seeking).toBe(null);
      await bump();
      expect(stage.text()).toBe('3');
    });
  });

  describe('reopen', () => {
    it('builds the Layer again and draws a new Runtime from init', async () => {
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
      const { app, runtime } = await opened({ layer, saved: saved(3) });
      await flush(() =>
        app().reopen({
          provide: Layer.succeed(Asked, 'yes'),
          before: Effect.sync(() => void heard.push('before')),
          running: false,
        }),
      );
      expect(heard).toEqual([
        'built, asked none',
        'released',
        'built, asked yes',
        'before',
      ]);
      expect(app().runtime).not.toBe(runtime);
      expect(runtime.running).toBe(false);
      expect(stage.text()).toBe('0');
      await flush(() => app().start());
      await stage.until(() => app().runtime?.running === true);
      await bump();
      expect(stage.text()).toBe('1');
      await stage.close();
      expect(heard.at(-1)).toBe('released');
    });
  });
};

export const sharedAppSuite = <Node>(renderer: AnyRenderer<Node>) => {
  const { flush } = renderer;
  const { stage, counter, bump, opened } = appStage(renderer);

  describe('an app mounted again', () => {
    it('keeps the Snapshot it already has over one it is drawn with', async () => {
      const App = counter();
      await stage.show(App());
      await bump();
      await stage.close();
      await stage.show(App({ saved: saved(9) }));
      expect(stage.text()).toBe('1');
    });

    it('keeps its own Snapshot under its own name', async () => {
      await stage.show(counter({ name: 'one' })());
      await bump();
      await stage.close();
      await stage.show(counter({ name: 'two' })());
      expect(stage.text()).toBe('0');
    });

    it('starts over, and says so, when its code no longer reads the Snapshot left', async () => {
      const warnings = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const Before = Actor.define('Counter', {
        model: { total: Schema.Number },
      }).build({ init: () => ({ model: { total: 100 } }) });
      const { snapshot } = Runtime.make(Before);
      const before = { name: 'Counter' } as AppRuntime;
      registry.claim('Counter', before, Before, () => snapshot as Snapshot);
      registry.release('Counter', before);
      await stage.show(counter()());
      expect(stage.text()).toBe('0');
      expect(ours(warnings)).toEqual([
        expect.stringContaining('[@kestack/kabuki] Counter starts over: '),
      ]);
    });

    it('unmounted while it starts, stops quietly and leaves its Snapshot', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      const App = counter({
        layer: Layer.effectDiscard(Effect.never),
        saved: saved(2),
      });
      await stage.show(App());
      await stage.close();
      await flush();
      expect(ours(errors)).toEqual([]);
      expect(registry.left('Counter')?.snapshot.root.model).toEqual({
        count: 2,
      });
    });

    it('tells who watches when it is mounted, and when it lets its name go', async () => {
      const told: Array<string> = [];
      const stop = registry.watch((app, mounted) =>
        told.push(`${app.name} ${mounted}`),
      );
      await stage.show(counter({ name: 'watched' })());
      expect(registry.app('watched')?.runtime?.running).toBe(true);
      await stage.close();
      expect(told).toEqual(['watched true', 'watched false']);
      expect(registry.app('watched')).toBeUndefined();
      stop();
    });
  });

  describe('Time Travel', () => {
    it('starts over on the same Runtime', async () => {
      const { app, runtime } = await opened({ saved: saved(5) });
      await flush(() => app().startOver());
      await stage.until(() => runtime.running);
      expect(stage.text()).toBe('0');
      expect(app().runtime).toBe(runtime);
      await bump();
      expect(stage.text()).toBe('1');
    });

    it('drops each Send while stopped, and takes them once started again', async () => {
      const { app, runtime } = await opened();
      await flush(() => app().stop());
      await bump();
      expect(stage.text()).toBe('0');
      await flush(() => app().start());
      await stage.until(() => runtime.running);
      await bump();
      expect(stage.text()).toBe('1');
    });

    it('logs and keeps as its failure a Seek or a Fork to another app, and draws on', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { app } = await opened();
      await flush(() => app().seek(ofAnotherApp()));
      expect(app().failure?.what).toBe('seek');
      await flush(() => app().fork(ofAnotherApp()));
      expect(app().failure?.what).toBe('fork');
      expect(ours(errors)[0]).toContain('Counter could not seek');
      expect(ours(errors)[1]).toContain('Counter could not fork');
      expect(stage.text()).toBe('0');
    });
  });

  describe('reopen', () => {
    it('that fails is logged, and the app runs on', async () => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
      const { app } = await opened();
      let failed: unknown;
      await flush(() =>
        app()
          .reopen({ before: Effect.fail('no') })
          .catch((error: unknown) => void (failed = error)),
      );
      expect(failed).toBe('no');
      expect(ours(errors)).toEqual([
        '[@kestack/kabuki] Counter could not reopen:',
      ]);
      expect(app().runtime?.running).toBe(true);
      await bump();
      expect(stage.text()).toBe('1');
    });
  });
};
