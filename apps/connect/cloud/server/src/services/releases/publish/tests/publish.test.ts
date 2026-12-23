import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { connectKey, readReleases } from '../../bucket/index.ts';
import {
  app,
  connect,
  freshCloud,
  PROVIDES,
} from '../../../../tests/fixture.ts';

let cloud = freshCloud();
beforeEach(() => {
  cloud = freshCloud();
});

const released = async () => {
  const { connect, apps } = await Effect.runPromise(readReleases(cloud.bucket));
  return {
    connect: connect.map(({ version }) => version),
    apps: Object.fromEntries(
      apps.map(({ id, versions }) => [
        id,
        versions.map(({ version }) => version),
      ]),
    ),
  };
};

const fileAt = async (key: string) => (await cloud.bucket.get(key))?.text();

const refusal = (...built: Parameters<typeof cloud.publish>) =>
  cloud.publish(...built).then(
    () => null,
    (error: { readonly message: string }) => error.message,
  );

describe('publishing', () => {
  it('puts every file in the bucket, and lists every version, newest first', async () => {
    await cloud.publish({
      connect: connect('1.0.0'),
      apps: [app('todos', '1.9.0')],
    });
    await cloud.publish({
      connect: connect('1.1.0'),
      apps: [app('todos', '1.10.0'), app('notes', '1.0.0')],
    });
    expect(await released()).toEqual({
      connect: ['1.1.0', '1.0.0'],
      apps: { notes: ['1.0.0'], todos: ['1.10.0', '1.9.0'] },
    });
    expect(await fileAt(connectKey(connect('1.0.0').release))).toBe(
      'Connect 1.0.0',
    );
    expect(await fileAt('apps/todos/1.9.0/ui.mjs')).toBe(
      'todos 1.9.0, in the UI',
    );
  });

  it('never rewrites an App version', async () => {
    const first = app('todos', '1.0.0');
    await cloud.publish({ connect: connect('1.0.0'), apps: [first] });
    const plan = await cloud.publish({
      connect: connect('1.0.0'),
      apps: [app('todos', '1.0.0', { server: 'other' })],
    });
    expect(plan.apps).toMatchObject([{ _tag: 'Changed' }]);
    expect(await fileAt('apps/todos/1.0.0/server.mjs')).toBe(
      first.files['server.mjs'],
    );
  });

  it('replaces the latest Connect when it was built again, and keeps the old file', async () => {
    await cloud.publish({ connect: connect('1.0.0'), apps: [] });
    await cloud.publish({ connect: connect('1.0.0', 'again'), apps: [] });
    expect((await released()).connect).toEqual(['1.0.0']);
    expect(await fileAt(connectKey(connect('1.0.0', 'again').release))).toBe(
      'again',
    );
    expect(await fileAt(connectKey(connect('1.0.0').release))).toBe(
      'Connect 1.0.0',
    );
  });

  it('publishes nothing when anything is refused', async () => {
    await cloud.publish({
      connect: connect('1.1.0'),
      apps: [app('todos', '1.1.0')],
    });
    const before = await released();
    expect(await refusal({ connect: connect('1.0.0'), apps: [] })).toContain(
      'Connect 1.0.0 cannot be published',
    );
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [app('todos', '1.0.0')],
      }),
    ).toContain('it is not higher than 1.1.0');
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [
          app('notes', '1.0.0', {
            needs: { ...PROVIDES, 'connect-server/for-app-server': '1.5' },
          }),
        ],
      }),
    ).toContain('Connect 1.2.0 must be updated');
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [app('../up', '1.0.0')],
      }),
    ).toContain('an id is lowercase letters');
    expect(
      await refusal({
        connect: connect('1.2.0'),
        apps: [app('notes', '1.0.0'), app('notes', '1.0.1')],
      }),
    ).toContain('more than one App package is notes');
    expect(await released()).toEqual(before);
  });

  it('refuses a Connect that an App already published does not fit', async () => {
    const todos = app('todos', '1.0.0');
    await cloud.publish({ connect: connect('1.0.0'), apps: [todos] });
    const breaking = connect('2.0.0', 'Connect 2.0.0', {
      ...PROVIDES,
      'connect-server/for-app-server': '2.0',
    });
    for (const apps of [[todos], []])
      expect(await refusal({ connect: breaking, apps })).toContain(
        'todos 1.0.0 must be updated',
      );
    expect((await released()).connect).toEqual(['1.0.0']);
  });

  it('numbers an App built again on this machine, so each build is a new version', async () => {
    const build = (server: string, version = '1.0.0') =>
      cloud.publishLocally({
        connect: connect('1.0.0'),
        apps: [app('todos', version, { server })],
      });
    await build('one');
    await build('one');
    expect((await released()).apps).toEqual({ todos: ['1.0.0'] });
    await build('two');
    await build('two');
    await build('one');
    expect((await released()).apps).toEqual({
      todos: ['1.0.0.2', '1.0.0.1', '1.0.0'],
    });
    expect(await fileAt('apps/todos/1.0.0.1/server.mjs')).toBe('two');
    expect(
      JSON.parse((await fileAt('apps/todos/1.0.0.2/app.json')) ?? ''),
    ).toEqual({ id: 'todos', version: '1.0.0.2' });
    await build('three', '1.0.1');
    expect((await released()).apps['todos']?.[0]).toBe('1.0.1');
  });
});
