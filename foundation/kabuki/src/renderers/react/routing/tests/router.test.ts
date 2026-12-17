import { Effect, Layer } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { Runtime, Snapshot } from '../../../../core/index.ts';
import type { Runtime as RuntimeOf } from '../../../../core/index.ts';
import { Adapter, Router } from '../../../../shared/routing/public.ts';
import {
  memoryAdapter,
  register,
} from '../../../../shared/routing/router/index.ts';
import type { Blocker } from '../../../../shared/routing/router/index.ts';
import { attempted } from '../../../../shared/routing/router/navigation.ts';
import { fakeData, routes, until } from '../../../tests/fixture/routes.ts';
import { App } from '../../tests/routed.tsx';
import { appOf, kid, model } from './instances.ts';

const made: Array<RuntimeOf<any>> = [];

const start = (
  url: string,
  layer: Layer.Layer<never> = fakeData().layer as Layer.Layer<never>,
) => {
  const runtime = Runtime.make(App.actor, {
    input: App.startAt(url),
    layer,
  });
  made.push(runtime);
  return runtime;
};

const send = (runtime: RuntimeOf<any>, message: object) =>
  (runtime.root.send as (message: object) => unknown)(message);

const push = (runtime: RuntimeOf<any>, url: string, replace = false) =>
  send(runtime, { _tag: 'Pushed', url, replace });

const routeOf = (instance: { readonly props: unknown } | undefined): any =>
  (instance?.props as { readonly route: unknown }).route;

afterEach(async () => {
  for (const runtime of made.splice(0)) await runtime.dispose();
});

const projects = (runtime: RuntimeOf<any>) => kid(appOf(runtime), 'Projects');

describe('the Router', () => {
  it('starts at a URL, each Route an Instance under the one above it', () => {
    const runtime = start('/projects/4/tasks/a');
    const project = projects(runtime)!;
    expect(project.path).toBe('Router/app/Projects[%7B%22id%22%3A%224%22%7D]');
    expect(project.props).toMatchObject({ id: 4 });
    expect(kid(project, 'Task')!.props).toMatchObject({ task: 'a' });
    expect(model(runtime).entries).toEqual([
      expect.objectContaining({ key: '0', url: '/projects/4/tasks/a' }),
    ]);
  });

  it('lands a redirect at its target, and a URL that names nothing as not found', () => {
    expect(model(start('/posts/hello')).entries[0]!.url).toBe('/blog/hello');
    const lost = start('/nowhere?x=1#top');
    expect(model(lost).entries[0]).toMatchObject({
      url: '/nowhere?x=1#top',
      route: null,
      notFound: '/nowhere',
    });
    expect(appOf(lost).props).toMatchObject({
      route: { child: null, notFound: '/nowhere' },
    });
  });

  it('keeps the parent when only its child Route changes', () => {
    const runtime = start('/projects/4/tasks/a');
    const project = projects(runtime)!;
    const task = kid(project, 'Task')!;
    push(runtime, '/projects/4/tasks/b');
    expect(projects(runtime)).toBe(project);
    expect(kid(project, 'Task')).not.toBe(task);
    expect(kid(project, 'Task')!.props).toMatchObject({ task: 'b' });
  });

  it('makes a child again when its params change, and keeps it when only its query does', () => {
    const runtime = start('/projects/4/files');
    const files = kid(projects(runtime), 'Files')!;
    push(runtime, '/projects/4/files?sort=size');
    expect(kid(projects(runtime), 'Files')).toBe(files);
    expect(files.props).toMatchObject({ sort: 'size' });
    const project = projects(runtime);
    push(runtime, '/projects/5/files');
    expect(projects(runtime)).not.toBe(project);
    expect(projects(runtime)!.props).toMatchObject({ id: 5 });
  });

  it('pushes, replaces and moves back and forward by key', async () => {
    const runtime = start('/');
    push(runtime, '/settings');
    push(runtime, '/projects/1/files');
    push(runtime, '/projects/2/files', true);
    expect(model(runtime).entries.map(({ key, url }) => [key, url])).toEqual([
      ['0', '/'],
      ['1', '/settings'],
      ['3', '/projects/2/files'],
    ]);
    send(runtime, { _tag: 'Went', by: -2 });
    await until(() => model(runtime).at === 0);
    expect(model(runtime).move).toEqual({
      kind: 'back',
      from: 2,
      resetScroll: true,
    });
    send(runtime, { _tag: 'Arrived', url: '/settings', key: '1' });
    expect(model(runtime).at).toBe(1);
    expect(model(runtime).move.kind).toBe('forward');
    push(runtime, '/blog');
    expect(model(runtime).entries.map(({ key }) => key)).toEqual([
      '0',
      '1',
      '4',
    ]);
  });

  it('writes each move to the Adapter and follows Back from it', async () => {
    const adapter = memoryAdapter('/');
    const runtime = start(
      '/',
      Layer.merge(
        fakeData().layer,
        Layer.succeed(Adapter, adapter),
      ) as Layer.Layer<never>,
    );
    await until(() => adapter.key() === '0');
    push(runtime, '/settings?tab=b');
    await until(() => adapter.url() === '/settings?tab=b');
    expect([adapter.key(), adapter.index()]).toEqual(['1', 1]);
    push(runtime, '/projects/1/files', true);
    await until(() => adapter.url() === '/projects/1/files');
    expect(adapter.index()).toBe(1);
    adapter.go(-1);
    await until(() => model(runtime).at === 0);
    expect(model(runtime).move.kind).toBe('back');
    adapter.go(1);
    await until(() => model(runtime).at === 1);
    expect(model(runtime).entries[1]!.key).toBe('2');
  });

  it('rewrites the URL once on a Fork, and never in a Snapshot Runtime', async () => {
    const adapter = memoryAdapter('/');
    const runtime = start(
      '/',
      Layer.merge(
        fakeData().layer,
        Layer.succeed(Adapter, adapter),
      ) as Layer.Layer<never>,
    );
    const first = runtime.snapshot;
    push(runtime, '/settings');
    await until(() => adapter.url() === '/settings');
    const past = Runtime.make(App.actor, { snapshot: first, mode: 'snapshot' });
    expect(appOf(past).props).toMatchObject({
      route: { child: { name: 'Home' } },
    });
    expect(adapter.url()).toBe('/settings');
    await runtime.restore(first);
    await until(() => adapter.url() === '/');
    expect([adapter.key(), adapter.index()]).toEqual(['0', 1]);
  });

  it('loads Static Data only for the levels that changed', async () => {
    const data = fakeData();
    const runtime = start('/blog/hello', data.layer as Layer.Layer<never>);
    await until(() => kid(kid(appOf(runtime), 'Blog'), 'Post') !== undefined);
    expect(data.asked.toSorted()).toEqual([
      '/_data/blog.json',
      '/_data/blog/hello.json',
    ]);
    push(runtime, '/blog/other');
    await until(
      () =>
        (kid(kid(appOf(runtime), 'Blog'), 'Post')?.props as { title?: string })
          ?.title === 'Other',
    );
    expect(data.asked).toHaveLength(3);
    expect(data.asked[2]).toBe('/_data/blog/other.json');
  });

  it('shows a level pending until its data comes, and failed until it is retried', async () => {
    const data = fakeData({ held: true });
    data.failing.add('/_data/blog/hello.json');
    const runtime = start('/blog/hello', data.layer as Layer.Layer<never>);
    const blog = () => kid(appOf(runtime), 'Blog');
    expect(blog()).toBeUndefined();
    expect(routeOf(appOf(runtime)).child.data).toEqual({
      _tag: 'Loading',
      url: '/_data/blog.json',
    });
    data.release('/_data/blog.json');
    await until(() => blog() !== undefined);
    expect(kid(blog(), 'Post')).toBeUndefined();
    data.release('/_data/blog/hello.json');
    await until(
      () => model(runtime).data['/_data/blog/hello.json'] !== undefined,
    );
    expect(routeOf(blog()).child.data).toMatchObject({ _tag: 'Failed' });
    data.failing.clear();
    send(runtime, { _tag: 'Retried', url: '/_data/blog/hello.json' });
    await until(() => kid(blog(), 'Post') !== undefined);
    expect(kid(blog(), 'Post')!.props).toMatchObject({ title: 'Hello' });
  });

  it('starts with the data it is handed, and loads none of it', () => {
    const seeded = Runtime.make(App.actor, {
      input: App.startAt('/blog/hello', {
        '/_data/blog.json': { posts: [] },
        '/_data/blog/hello.json': { title: 'Seeded' },
        '/_data/elsewhere.json': 1,
      }),
      mode: 'snapshot',
    });
    expect(kid(kid(appOf(seeded), 'Blog'), 'Post')!.props).toMatchObject({
      title: 'Seeded',
    });
    expect(Object.keys(model(seeded).data)).toHaveLength(2);
  });

  it('keeps only the data entries near the current one need', () => {
    const runtime = start(
      '/blog/hello',
      fakeData().layer as Layer.Layer<never>,
    );
    for (let n = 0; n < 7; n++) push(runtime, `/projects/${n}/files`);
    send(runtime, {
      _tag: 'Loaded',
      url: '/_data/blog/hello.json',
      value: { title: 'late' },
    });
    expect(model(runtime).data).toEqual({});
  });

  it('moves the app from a Command, through Navigation', async () => {
    const runtime = start('/');
    kid(appOf(runtime), 'Home')!.send({ _tag: 'Go' });
    await until(() => model(runtime).at === 1);
    expect(model(runtime).entries[1]!.url).toBe('/settings?tab=a');
  });

  it('holds a push a blocker stops, until it proceeds', async () => {
    let shown = { state: 'idle' } as Blocker;
    const stop = register({ when: () => true, show: (b) => (shown = b) });
    try {
      const runtime = start('/');
      kid(appOf(runtime), 'Home')!.send({ _tag: 'Go' });
      await until(() => shown.state === 'blocked');
      expect(model(runtime).at).toBe(0);
      if (shown.state === 'blocked') {
        expect(shown.to).toEqual({ url: '/settings?tab=a', kind: 'push' });
        shown.proceed();
      }
      await until(() => model(runtime).at === 1);
      expect(shown.state).toBe('idle');
    } finally {
      stop();
    }
  });

  it('gives up a held move when another move or the blocker going drops it', async () => {
    let shown = { state: 'idle' } as Blocker;
    const stop = register({ when: () => true, show: (b) => (shown = b) });
    const first = Effect.runPromise(attempted({ url: '/a', kind: 'push' }));
    const second = Effect.runPromise(attempted({ url: '/b', kind: 'push' }));
    expect(await first).toBe(false);
    expect(shown.state === 'blocked' && shown.to.url).toBe('/b');
    stop();
    expect(await second).toBe(false);
    expect(shown.state).toBe('idle');
  });

  it('undoes a Back a blocker stops, and makes it once it proceeds', async () => {
    const adapter = memoryAdapter('/');
    const runtime = start(
      '/',
      Layer.merge(
        fakeData().layer,
        Layer.succeed(Adapter, adapter),
      ) as Layer.Layer<never>,
    );
    push(runtime, '/settings');
    await until(() => adapter.url() === '/settings');
    let shown = { state: 'idle' } as Blocker;
    const stop = register({
      when: () => (to) => to.kind === 'back',
      show: (b) => (shown = b),
    });
    try {
      adapter.go(-1);
      await until(() => shown.state === 'blocked');
      await until(() => adapter.url() === '/settings');
      expect(model(runtime).at).toBe(1);
      if (shown.state === 'blocked') shown.proceed();
      await until(() => model(runtime).at === 0);
      expect(adapter.url()).toBe('/');
    } finally {
      stop();
    }
  });

  it('has the Commands an Update asks for', () => {
    expect(Router.push(routes.Home()).name).toBe('push');
    expect(Router.back().name).toBe('back');
  });

  it('saves a Snapshot and loads it again', () => {
    const runtime = start('/projects/2/tasks/x');
    const saved = Snapshot.save(App.actor, runtime.snapshot);
    const loaded = Snapshot.load(App.actor, JSON.parse(JSON.stringify(saved)));
    const again = Runtime.make(App.actor, {
      snapshot: loaded,
      mode: 'snapshot',
    });
    expect(kid(projects(again), 'Task')!.props).toMatchObject({ task: 'x' });
  });
});
