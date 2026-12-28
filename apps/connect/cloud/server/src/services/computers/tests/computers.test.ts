import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { freshCloud } from '../../../tests/fixture.ts';
import { Computers } from '../contract/index.ts';

const ADA = { userId: 'ada', signInId: 'first-sign-in' };
const MACBOOK = { userId: 'ada', computerId: 'macbook' };
const TODOS = { id: 'todos', state: 'Running', local: null };
const NOTES = { id: 'notes', state: 'Running', local: null };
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
      serverSha256: 'its-file',
      status: ONLINE,
    }),
  );

const add = (app: string) =>
  asked(({ addApp }) => addApp({ ...MACBOOK, app, local: null }));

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
        connect: { server: 'its-file', status: ONLINE },
      },
    ]);
  });

  it('is unknown to Connect until its Launcher checked in', async () => {
    expect(await refusal(connectCheckIn('unknown'))).toBe('ComputerUnknown');
  });

  it('runs each App once, and one that was stopped again when it is added', async () => {
    await launcherCheckIn();
    await add('todos');
    await add('notes');
    expect((await connectCheckIn()).apps).toEqual([TODOS, NOTES]);
    await asked(({ setApp }) =>
      setApp({ ...MACBOOK, app: 'todos', state: 'Stopped' }),
    );
    expect((await connectCheckIn()).apps).toEqual([
      { ...TODOS, state: 'Stopped' },
      NOTES,
    ]);
    await add('todos');
    expect((await connectCheckIn()).apps).toEqual([TODOS, NOTES]);
  });

  it('starting or stopping an App already removed elsewhere does not bring it back', async () => {
    await launcherCheckIn();
    for (const state of ['Running', 'Stopped'] as const)
      await asked(({ setApp }) => setApp({ ...MACBOOK, app: 'todos', state }));
    expect((await connectCheckIn()).apps).toEqual([]);
  });

  it('an App is removed from one computer, and stays on the others', async () => {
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
      await asked(({ addApp }) =>
        addApp({ userId: 'ada', computerId, app, local: null }),
      );
    await asked(({ removeApp }) => removeApp({ ...MACBOOK, app: 'todos' }));
    expect(
      Object.fromEntries(
        (await listed()).map(({ computerId, apps }) => [computerId, apps]),
      ),
    ).toEqual({ macbook: [NOTES], mini: [TODOS] });
  });

  it('two Apps added at once are both kept', async () => {
    await launcherCheckIn();
    await Promise.all(['todos', 'notes'].map(add));
    const { apps } = await connectCheckIn();
    expect(apps.map(({ id }) => id).sort()).toEqual(['notes', 'todos']);
  });
});

describe('stop, start and remove', () => {
  beforeEach(async () => {
    await launcherCheckIn();
    await add('todos');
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

describe('the primary computer', () => {
  const checkIn = async (computerId: string) => {
    await new Promise((later) => setTimeout(later, 2));
    return asked(({ launcherCheckedIn }) =>
      launcherCheckedIn(ADA, {
        computerId,
        name: computerId,
        launcherVersion: '1.0.0',
        problem: null,
      }),
    );
  };
  const primary = async () =>
    (await listed())
      .filter(({ isPrimary }) => isPrimary)
      .map(({ computerId }) => computerId);

  it('is the first one, until another is chosen', async () => {
    await checkIn('studio');
    await checkIn('macbook');
    expect(await primary()).toEqual(['studio']);
    await asked(({ makePrimary }) => makePrimary(MACBOOK));
    expect(await primary()).toEqual(['macbook']);
  });

  it('stays the one that was there when another connects, also after it came back', async () => {
    await checkIn('studio');
    await asked(({ stop }) => stop({ ...MACBOOK, computerId: 'studio' }));
    await asked(({ remove }) => remove({ ...MACBOOK, computerId: 'studio' }));
    await asked(({ launcherCheckedIn }) =>
      launcherCheckedIn(
        { ...ADA, signInId: 'second-sign-in' },
        {
          computerId: 'studio',
          name: 'studio',
          launcherVersion: '1.0.0',
          problem: null,
        },
      ),
    );
    await checkIn('macbook');
    expect(await primary()).toEqual(['studio']);
  });

  it('is the one before it again once that is removed, also when it comes back', async () => {
    await checkIn('studio');
    await checkIn('macbook');
    await asked(({ makePrimary }) => makePrimary(MACBOOK));
    await asked(({ stop }) => stop(MACBOOK));
    expect(await primary()).toEqual(['macbook']);
    await asked(({ remove }) => remove(MACBOOK));
    expect(await primary()).toEqual(['studio']);
    await asked(({ launcherCheckedIn }) =>
      launcherCheckedIn(
        { ...ADA, signInId: 'second-sign-in' },
        {
          computerId: 'macbook',
          name: 'MacBook',
          launcherVersion: '1.0.0',
          problem: null,
        },
      ),
    );
    expect(await primary()).toEqual(['studio']);
    expect(
      await refusal(
        asked(({ makePrimary }) =>
          makePrimary({ userId: 'grace', computerId: 'macbook' }),
        ),
      ),
    ).toBe('ComputerUnknown');
  });
});
