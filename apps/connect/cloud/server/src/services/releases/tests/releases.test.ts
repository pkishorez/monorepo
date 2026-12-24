import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  app,
  connect,
  freshCloud,
  PROVIDES,
  SITE,
} from '../../../tests/fixture.ts';
import { connectKey } from '@kestack/connect-releases';
import { Releases } from '../contract/index.ts';

let cloud = freshCloud();
beforeEach(async () => {
  cloud = freshCloud();
  await cloud.publish({
    connect: connect('1.0.0'),
    apps: [app('todos', '1.0.0')],
  });
});

const asked = <A, E>(
  work: (releases: Releases['Service']) => Effect.Effect<A, E>,
) => cloud.run(Effect.flatMap(Releases, work));

const publishNewer = () =>
  cloud.publish({
    connect: connect('1.1.0'),
    apps: [app('todos', '1.10.0'), app('notes', '1.0.0')],
  });

const add = (app: string) => asked(({ addApp }) => addApp('ada', app));

const yours = async () => (await asked(({ seenBy }) => seenBy('ada'))).yours;

describe('the versions a User is on', () => {
  it('are the latest Connect and no Apps, until they have a computer', async () => {
    expect(await yours()).toEqual({ connect: '1.0.0', apps: {} });
    await publishNewer();
    expect(await yours()).toEqual({ connect: '1.1.0', apps: {} });
  });

  it('stay from the first computer on, until the User updates', async () => {
    await asked(({ connectFor }) => connectFor('ada'));
    await add('todos');
    await publishNewer();
    expect(await asked(({ seenBy }) => seenBy('ada'))).toMatchObject({
      yours: { connect: '1.0.0', apps: { todos: '1.0.0' } },
      latest: { connect: '1.1.0', apps: { todos: '1.10.0', notes: '1.0.0' } },
      apps: [{ id: 'notes', name: 'NOTES' }, { id: 'todos' }],
    });
    expect(
      (await asked(({ connectFor }) => connectFor('ada'))).connect.version,
    ).toBe('1.0.0');
  });

  it('are updated for Connect and the Apps they added, and no other', async () => {
    await add('todos');
    await publishNewer();
    await asked(({ update }) => update('ada'));
    expect(await yours()).toEqual({
      connect: '1.1.0',
      apps: { todos: '1.10.0' },
    });
  });
});

describe('updating one App', () => {
  const updateApp = (app: string) =>
    asked(({ updateApp }) => updateApp('ada', app));

  it('moves only that App', async () => {
    await publishNewer();
    await add('notes');
    await asked(({ connectFor }) => connectFor('ada'));
    await cloud.publish({
      connect: connect('1.2.0'),
      apps: [app('todos', '1.11.0'), app('notes', '1.1.0')],
    });
    await add('todos');
    await cloud.publish({
      connect: connect('1.2.0'),
      apps: [app('todos', '1.12.0'), app('notes', '1.1.0')],
    });
    await updateApp('notes');
    expect(await yours()).toEqual({
      connect: '1.1.0',
      apps: { notes: '1.1.0', todos: '1.11.0' },
    });
  });

  it('is refused when the App needs a newer Connect, or was never added', async () => {
    await add('todos');
    const needs = { ...PROVIDES, 'cloud-ui/for-app-ui': '1.1' };
    await cloud.publish({
      connect: connect('1.1.0', 'Connect 1.1.0', needs),
      apps: [app('todos', '1.1.0', { needs }), app('notes', '1.0.0')],
    });
    await expect(updateApp('todos')).rejects.toThrow('needs a newer Connect');
    await expect(updateApp('notes')).rejects.toThrow('Add NOTES to your Apps');
    expect((await yours()).apps).toEqual({ todos: '1.0.0' });
  });
});

describe('the Apps a User added', () => {
  it('start at their latest version, and adding one again keeps its version', async () => {
    await add('todos');
    await publishNewer();
    await add('todos');
    await add('notes');
    expect((await yours()).apps).toEqual({ todos: '1.0.0', notes: '1.0.0' });
  });

  it('are gone once removed, and removing one again does nothing', async () => {
    await add('todos');
    const remove = () => asked(({ removeApp }) => removeApp('ada', 'todos'));
    await remove();
    await remove();
    expect((await yours()).apps).toEqual({});
  });

  it('can only be ones Cloud has', async () => {
    await expect(add('nothing')).rejects.toThrow(
      'There is no App called nothing.',
    );
    expect((await yours()).apps).toEqual({});
  });

  it('two added at once are both kept', async () => {
    await publishNewer();
    await Promise.all([add('todos'), add('notes')]);
    expect(Object.keys((await yours()).apps).sort()).toEqual([
      'notes',
      'todos',
    ]);
  });
});

describe('what a computer downloads', () => {
  it('is the Connect its User is on, with the Launcher it needs', async () => {
    const { release } = connect('1.0.0');
    expect(await asked(({ connectFor }) => connectFor('ada'))).toEqual({
      launcher: '1.0',
      connect: {
        version: '1.0.0',
        url: `${SITE}/releases/${connectKey(release)}`,
        sha256: release.sha256,
      },
    });
  });

  it('is each App at the version its User is on', async () => {
    await add('todos');
    const [todos] = await asked(({ appsFor }) =>
      appsFor('ada', [{ id: 'todos', state: 'Stopped' }]),
    );
    expect(todos).toMatchObject({
      id: 'todos',
      state: 'Stopped',
      version: '1.0.0',
      manifest: { url: `${SITE}/releases/apps/todos/1.0.0/app.json` },
      server: { url: `${SITE}/releases/apps/todos/1.0.0/server.mjs` },
    });
  });

  it('leaves out an App its User has not added', async () => {
    await publishNewer();
    const ids = async () =>
      (
        await asked(({ appsFor }) =>
          appsFor('ada', [
            { id: 'notes', state: 'Running' },
            { id: 'todos', state: 'Running' },
          ]),
        )
      ).map(({ id }) => id);
    await add('todos');
    expect(await ids()).toEqual(['todos']);
    await add('notes');
    expect(await ids()).toEqual(['notes', 'todos']);
  });
});
