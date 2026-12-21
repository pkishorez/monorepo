import type { Layer } from 'effect';
import { Effect, Exit, Option } from 'effect';
import { describe, expect, it } from 'vitest';
import { freshServices } from '../../../tests/fixture.ts';
import {
  checkIn,
  choose,
  chooseConnect,
  isWantedOn,
  listWantedApps,
  readChosen,
} from '../index.ts';

const ADA = 'ada';
const SIGN_IN = 'ada-on-macbook';

type Services = Layer.Success<ReturnType<typeof freshServices>>;

const run = <A, E>(work: Effect.Effect<A, E, Services>) =>
  Effect.runPromiseExit(Effect.provide(work, freshServices()));

const todos = (
  version: string,
  more: {
    onNewComputers?: boolean;
    computers?: Array<{ computerId: string; enabled: boolean }>;
  } = {},
) => ({
  id: 'todos',
  version,
  onNewComputers: more.onNewComputers ?? true,
  computers: more.computers ?? [],
});

const refusal = <A>(exit: Exit.Exit<A, { readonly message: string }>) =>
  Option.match(Exit.findErrorOption(exit), {
    onNone: () => null,
    onSome: ({ message }) => message,
  });

describe('what a User chose', () => {
  it('starts as the newest Connect and no Apps', async () => {
    expect(await run(readChosen(ADA))).toEqual(
      Exit.succeed({ revision: 0, connect: '2.0.0', apps: [] }),
    );
  });

  it('is saved whole when everything fits, one revision on', async () => {
    const choice = { connect: '2.0.0', apps: [todos('1.10.0')] };
    expect(
      await run(
        Effect.andThen(choose(ADA, { basedOn: 0, ...choice }), readChosen(ADA)),
      ),
    ).toEqual(Exit.succeed({ revision: 1, ...choice }));
  });

  it('keeps the Apps when only Connect is chosen again', async () => {
    const choice = { connect: '2.0.0', apps: [todos('1.0.0')] };
    expect(
      await run(
        choose(ADA, { basedOn: 0, ...choice }).pipe(
          Effect.andThen(chooseConnect(ADA, '1.0.0')),
          Effect.andThen(readChosen(ADA)),
        ),
      ),
    ).toEqual(Exit.succeed({ ...choice, revision: 2, connect: '1.0.0' }));
  });

  it('refuses a choice made on an older read, and keeps the newer one', async () => {
    const onPhone = { connect: '2.0.0', apps: [todos('1.0.0')] };
    const onLaptop = { connect: '2.0.0', apps: [todos('1.10.0')] };
    const exit = await run(
      readChosen(ADA).pipe(
        Effect.andThen(choose(ADA, { basedOn: 0, ...onPhone })),
        Effect.andThen(choose(ADA, { basedOn: 0, ...onLaptop })),
        Effect.flip,
        Effect.flatMap((refused) =>
          Effect.map(readChosen(ADA), (kept) => ({
            why: refused.message,
            kept,
          })),
        ),
      ),
    );
    expect(exit).toEqual(
      Exit.succeed({
        why: expect.stringContaining('The choice changed since it was read'),
        kept: { revision: 1, ...onPhone },
      }),
    );
  });
});

describe('a choice that is refused', () => {
  const refused = async (chosen: Parameters<typeof choose>[1]) =>
    refusal(await run(choose(ADA, chosen)));

  it('names a Connect that is not there', async () => {
    expect(await refused({ basedOn: 0, connect: '9.0.0', apps: [] })).toContain(
      'Connect 9.0.0 is not there to choose',
    );
  });

  it('names an App version that is not there', async () => {
    expect(
      await refused({ basedOn: 0, connect: '2.0.0', apps: [todos('1.5.0')] }),
    ).toContain('todos 1.5.0 is not there to choose');
  });

  it('says an App needs a newer Connect', async () => {
    expect(
      await refused({ basedOn: 0, connect: '2.0.0', apps: [todos('3.0.0')] }),
    ).toContain(
      'Connect 2.0.0 must be updated: Todos 3.0.0 needs connect-server/for-app-server 1.5',
    );
    expect(
      await refused({ basedOn: 0, connect: '1.0.0', apps: [todos('1.0.0')] }),
    ).toContain(
      'connect-ui/for-app-ui 1.0, and Connect 1.0.0 does not answer it',
    );
  });

  it('refuses an App or a Computer named twice', async () => {
    expect(
      await refused({
        basedOn: 0,
        connect: '2.0.0',
        apps: [todos('1.0.0'), todos('1.0.0')],
      }),
    ).toContain('todos is chosen more than once');
    expect(
      await refused({
        basedOn: 0,
        connect: '2.0.0',
        apps: [
          todos('1.0.0', {
            computers: [
              { computerId: 'mini', enabled: true },
              { computerId: 'mini', enabled: false },
            ],
          }),
        ],
      }),
    ).toContain('todos names the Computer mini more than once');
  });

  it('saves nothing', async () => {
    expect(
      await run(
        choose(ADA, {
          basedOn: 0,
          connect: '2.0.0',
          apps: [todos('3.0.0')],
        }).pipe(Effect.ignore, Effect.andThen(readChosen(ADA))),
      ),
    ).toEqual(Exit.succeed({ revision: 0, connect: '2.0.0', apps: [] }));
  });
});

describe('which Computers an App runs on', () => {
  it('runs where it is turned on, and on new Computers if asked', () => {
    const app = todos('1.0.0', {
      onNewComputers: false,
      computers: [
        { computerId: 'macbook', enabled: true },
        { computerId: 'mini', enabled: false },
      ],
    });
    expect(isWantedOn(app, 'macbook')).toBe(true);
    expect(isWantedOn(app, 'mini')).toBe(false);
    expect(isWantedOn(app, 'new')).toBe(false);
    expect(isWantedOn({ ...app, onNewComputers: true }, 'new')).toBe(true);
    expect(isWantedOn({ ...app, onNewComputers: true }, 'mini')).toBe(false);
  });

  const checkedIn = (computerId: string) =>
    checkIn(ADA, SIGN_IN, {
      computerId,
      launcherVersion: '1.0.0',
      problem: null,
    });

  it('tells a Computer the Apps it should run, with where to get them', async () => {
    const wanted = await run(
      checkedIn('macbook').pipe(
        Effect.andThen(
          choose(ADA, {
            basedOn: 0,
            connect: '2.0.0',
            apps: [
              todos('1.0.0', {
                computers: [{ computerId: 'mini', enabled: false }],
              }),
            ],
          }),
        ),
        Effect.andThen(listWantedApps(ADA, SIGN_IN, 'macbook')),
      ),
    );
    expect(wanted).toEqual(
      Exit.succeed([
        {
          id: 'todos',
          version: '1.0.0',
          needs: {
            'connect-server/for-app-server': '1.2',
            'connect-ui/for-app-ui': '1.0',
          },
          manifest: {
            url: 'https://cloud.test/apps/todos/1.0.0/app.json',
            sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
          },
          server: {
            url: 'https://cloud.test/apps/todos/1.0.0/server.mjs',
            sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
          },
        },
      ]),
    );
  });

  it('tells a Computer turned off for an App nothing of it', async () => {
    const wanted = await run(
      checkedIn('mini').pipe(
        Effect.andThen(
          choose(ADA, {
            basedOn: 0,
            connect: '2.0.0',
            apps: [
              todos('1.0.0', {
                computers: [{ computerId: 'mini', enabled: false }],
              }),
            ],
          }),
        ),
        Effect.andThen(listWantedApps(ADA, SIGN_IN, 'mini')),
      ),
    );
    expect(wanted).toEqual(Exit.succeed([]));
  });

  it('refuses a Computer that never checked in', async () => {
    expect(
      refusal(await run(listWantedApps(ADA, SIGN_IN, 'unknown'))),
    ).toContain('has not checked in');
  });
});
