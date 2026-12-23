import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { app, connect, freshCloud, SITE } from '../../../tests/fixture.ts';
import { connectKey } from '../bucket/index.ts';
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

const FIRST = { connect: '1.0.0', apps: { todos: '1.0.0' } };
const NEWER = { connect: '1.1.0', apps: { todos: '1.10.0', notes: '1.0.0' } };

describe('the versions a User is on', () => {
  it('are the latest until they have a computer', async () => {
    expect((await asked(({ seenBy }) => seenBy('ada'))).yours).toEqual(FIRST);
    await publishNewer();
    expect((await asked(({ seenBy }) => seenBy('ada'))).yours).toEqual(NEWER);
  });

  it('stay from the first computer on, until the User updates everything', async () => {
    await asked(({ connectFor }) => connectFor('ada'));
    await publishNewer();
    expect(await asked(({ seenBy }) => seenBy('ada'))).toMatchObject({
      yours: FIRST,
      latest: NEWER,
      apps: [{ id: 'notes', name: 'NOTES' }, { id: 'todos' }],
    });
    expect(
      (await asked(({ connectFor }) => connectFor('ada'))).connect.version,
    ).toBe('1.0.0');
    await asked(({ update }) => update('ada'));
    expect((await asked(({ seenBy }) => seenBy('ada'))).yours).toEqual(NEWER);
  });

  it('can be updated before there is a computer', async () => {
    await asked(({ update }) => update('ada'));
    await publishNewer();
    expect((await asked(({ seenBy }) => seenBy('ada'))).yours).toEqual(FIRST);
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
    const [todos] = await asked(({ appsFor }) => appsFor('ada', ['todos']));
    expect(todos).toMatchObject({
      id: 'todos',
      version: '1.0.0',
      manifest: { url: `${SITE}/releases/apps/todos/1.0.0/app.json` },
      server: { url: `${SITE}/releases/apps/todos/1.0.0/server.mjs` },
    });
  });

  it('leaves out an App released after the last Update', async () => {
    await asked(({ connectFor }) => connectFor('ada'));
    await publishNewer();
    const ids = async () =>
      (await asked(({ appsFor }) => appsFor('ada', ['notes', 'todos']))).map(
        ({ id }) => id,
      );
    expect(await ids()).toEqual(['todos']);
    await asked(({ update }) => update('ada'));
    expect(await ids()).toEqual(['notes', 'todos']);
  });
});
