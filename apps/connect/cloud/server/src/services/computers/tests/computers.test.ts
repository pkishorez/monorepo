import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { freshCloud } from '../../../tests/fixture.ts';
import { Computers } from '../contract/index.ts';

const ADA = { userId: 'ada', signInId: 'first-sign-in' };
const MACBOOK = { userId: 'ada', computerId: 'macbook' };
const TODOS = { id: 'todos', state: 'Running' };
const NOTES = { id: 'notes', state: 'Running' };
const ONLINE = {
  _tag: 'Online',
  address: 'https://macbook.test',
  key: 'the-key',
} as const;

let cloud = freshCloud();
beforeEach(() => {
  cloud = freshCloud();
});

const asked = <A, E>(
  work: (computers: Computers['Service']) => Effect.Effect<A, E>,
) => cloud.run(Effect.flatMap(Computers, work));

const launcherCheckIn = (by = ADA, problem: string | null = null) =>
  asked(({ launcherCheckedIn }) =>
    launcherCheckedIn(by, {
      computerId: 'macbook',
      name: 'MacBook',
      launcherVersion: '1.0.0',
      problem,
    }),
  );

const connectCheckIn = (computerId = 'macbook') =>
  asked(({ connectCheckedIn }) =>
    connectCheckedIn(ADA, {
      computerId,
      connectVersion: '2.0.0',
      status: ONLINE,
    }),
  );

const listed = () => asked(({ list }) => list('ada'));

const refusal = <A>(work: Promise<A>) =>
  work.then(
    () => null,
    (error: { readonly _tag: string }) => error._tag,
  );

describe('a computer', () => {
  it('is known from its first check-in, running and with no Apps', async () => {
    expect(await launcherCheckIn()).toBe('Running');
    expect(await listed()).toMatchObject([
      {
        computerId: 'macbook',
        name: 'MacBook',
        state: 'Running',
        launcher: { version: '1.0.0', problem: null },
        connect: null,
        apps: [],
      },
    ]);
    expect(await asked(({ list }) => list('grace'))).toEqual([]);
  });

  it('keeps what its Launcher and its Connect each said', async () => {
    await launcherCheckIn();
    await connectCheckIn();
    await launcherCheckIn(ADA, 'The disk is full');
    expect(await listed()).toMatchObject([
      {
        launcher: { problem: 'The disk is full' },
        connect: { version: '2.0.0', status: ONLINE },
      },
    ]);
  });

  it('is unknown to Connect until its Launcher checked in', async () => {
    expect(await refusal(connectCheckIn('unknown'))).toBe('ComputerUnknown');
  });

  it('keeps each App as running or stopped, until it is removed', async () => {
    await launcherCheckIn();
    const set = (app: string, state: 'Running' | 'Stopped' | 'Removed') =>
      asked(({ setApp }) => setApp({ ...MACBOOK, app, state }));
    await set('todos', 'Running');
    await set('todos', 'Running');
    await set('notes', 'Running');
    expect((await connectCheckIn()).apps).toEqual([TODOS, NOTES]);
    await set('todos', 'Stopped');
    expect((await connectCheckIn()).apps).toEqual([
      { id: 'todos', state: 'Stopped' },
      NOTES,
    ]);
    await set('todos', 'Removed');
    expect((await connectCheckIn()).apps).toEqual([NOTES]);
  });

  it('stopping an App already removed elsewhere does not bring it back', async () => {
    await launcherCheckIn();
    await asked(({ setApp }) =>
      setApp({ ...MACBOOK, app: 'todos', state: 'Stopped' }),
    );
    expect((await connectCheckIn()).apps).toEqual([]);
  });

  it('an App removed is gone from every computer, and the others stay', async () => {
    await launcherCheckIn();
    await asked(({ launcherCheckedIn }) =>
      launcherCheckedIn(ADA, {
        computerId: 'mini',
        name: 'Mini',
        launcherVersion: '1.0.0',
        problem: null,
      }),
    );
    for (const [computerId, app] of [
      ['macbook', 'todos'],
      ['macbook', 'notes'],
      ['mini', 'todos'],
    ] as const)
      await asked(({ setApp }) =>
        setApp({ userId: 'ada', computerId, app, state: 'Running' }),
      );
    await asked(({ removeApp }) => removeApp('ada', 'todos'));
    expect(
      Object.fromEntries(
        (await listed()).map(({ computerId, apps }) => [computerId, apps]),
      ),
    ).toEqual({ macbook: [NOTES], mini: [] });
  });

  it('two Apps turned on at once are both kept', async () => {
    await launcherCheckIn();
    await Promise.all(
      ['todos', 'notes'].map((app) =>
        asked(({ setApp }) => setApp({ ...MACBOOK, app, state: 'Running' })),
      ),
    );
    const { apps } = await connectCheckIn();
    expect(apps.map(({ id }) => id).sort()).toEqual(['notes', 'todos']);
  });
});

describe('stop, start and remove', () => {
  beforeEach(async () => {
    await launcherCheckIn();
    await asked(({ setApp }) =>
      setApp({ ...MACBOOK, app: 'todos', state: 'Running' }),
    );
    await connectCheckIn();
  });

  it('a stopped computer stays stopped, and starts with the same Apps', async () => {
    await asked(({ stop }) => stop(MACBOOK));
    expect(await launcherCheckIn()).toBe('Stopped');
    expect((await connectCheckIn()).state).toBe('Stopped');
    expect(await listed()).toMatchObject([
      { state: 'Stopped', connect: null, apps: [TODOS] },
    ]);
    await asked(({ start }) => start(MACBOOK));
    expect(await launcherCheckIn()).toBe('Running');
    expect(await connectCheckIn()).toEqual({
      state: 'Running',
      apps: [TODOS],
    });
  });

  it('a computer that never heard the stop can still be reached once started', async () => {
    await asked(({ stop }) => stop(MACBOOK));
    await asked(({ start }) => start(MACBOOK));
    expect(await listed()).toMatchObject([
      { state: 'Running', connect: { status: ONLINE } },
    ]);
  });

  it('stays stopped when it signs in again', async () => {
    await asked(({ stop }) => stop(MACBOOK));
    expect(await launcherCheckIn({ ...ADA, signInId: 'second' })).toBe(
      'Stopped',
    );
  });

  it('is removed only once stopped', async () => {
    const remove = () => refusal(asked(({ remove }) => remove(MACBOOK)));
    expect(await remove()).toBe('ComputerNotStopped');
    await asked(({ stop }) => stop(MACBOOK));
    expect(await remove()).toBeNull();
    expect(await listed()).toEqual([]);
    expect(await refusal(asked(({ start }) => start(MACBOOK)))).toBe(
      'ComputerUnknown',
    );
  });

  it('a removed computer signs out, and a new sign-in brings it back with no Apps', async () => {
    await asked(({ stop }) => stop(MACBOOK));
    await asked(({ remove }) => remove(MACBOOK));
    expect(await launcherCheckIn()).toBe('Removed');
    expect(await launcherCheckIn()).toBe('Removed');
    expect((await connectCheckIn()).state).toBe('Removed');
    expect(await launcherCheckIn({ ...ADA, signInId: 'second' })).toBe(
      'Running',
    );
    expect(await connectCheckIn()).toEqual({ state: 'Running', apps: [] });
  });

  it('refuses a computer that is not there', async () => {
    const other = { userId: 'grace', computerId: 'macbook' };
    expect(await refusal(asked(({ stop }) => stop(other)))).toBe(
      'ComputerUnknown',
    );
    expect(await refusal(asked(({ remove }) => remove(other)))).toBe(
      'ComputerUnknown',
    );
  });
});
