import { describe, expect, it } from 'vitest';
import {
  everyOf,
  lineOf,
  messageOf,
  placesOf,
  refusedOf,
} from '../actor-page/logic/shared/index.ts';
import { keptOf } from '../actor-page/children/actor-about/logic/shared/index.ts';
import type { Computer, Reach } from '../index.ts';

const at = (
  id: string,
  status?: Computer['status'],
  online = true,
): Computer => ({
  id,
  name: id,
  online,
  ...(status === undefined ? {} : { status }),
});

const away = (id: string) => at(id, undefined, false);

const FAILED = { _tag: 'Failed', why: 'Install git.' } as const;

const page = (
  shows: 'one' | 'all',
  computers: ReadonlyArray<Computer> | null,
  given: {
    readonly reach?: Reach;
    readonly waited?: boolean;
    readonly tag?: 'Shown' | 'Blank';
    readonly newest?: string;
    readonly refused?: ReadonlyArray<{
      readonly computer: string;
      readonly why: string;
    }>;
  } = {},
) =>
  ({
    _tag: given.tag ?? 'Shown',
    state: { _tag: given.tag ?? 'Shown' },
    props: undefined,
    model: {
      title: 'Books',
      shows,
      device: 'phone',
      picked: null,
      session:
        computers === null
          ? null
          : {
              account: 'ada',
              computers,
              ...(given.newest === undefined
                ? {}
                : {
                    release: {
                      version: given.newest,
                      note: 'Sorts by date.',
                      builtAt: null,
                    },
                  }),
            },
      reach: given.reach ?? { _tag: 'Answers' },
      waited: given.waited ?? false,
      watched: [],
      drawer: { open: false, tab: 'computers' },
      reloading: false,
      refused: given.refused ?? [],
    },
    data: {
      computers: {
        status: 'ready',
        value: {
          _tag: 'Success',
          value: {
            computers: [{ id: 'mac', name: 'mac', online: true, kind: null }],
          },
          stale: true,
        },
      },
      picked: { status: 'ready', value: { _tag: 'Pending' } },
      saved: { status: 'ready', value: [] },
    },
  }) as unknown as Parameters<typeof lineOf>[0];

const says = (...given: Parameters<typeof page>) => lineOf(page(...given)).text;

describe('the line under the title', () => {
  it('names the Computer, or what is wrong with it, in an app that shows one', () => {
    expect(says('one', [at('mac'), away('nas')])).toBe('mac');
    expect(says('one', [away('mac')])).toBe('mac is away');
    expect(says('one', [away('mac'), away('nas')])).toBe(
      'No Computer is available',
    );
    expect(says('one', [at('mac', FAILED)])).toBe('Not working on mac');
    expect(says('one', [at('mac', { _tag: 'Stopped' })])).toBe(
      'Stopped on mac',
    );
    expect(says('one', [at('mac', { _tag: 'Starting', line: null })])).toBe(
      'Getting ready on mac',
    );
  });

  it('counts them in an app that shows all, and names the one that is wrong', () => {
    expect(says('all', [at('mac'), at('nas')])).toBe('2 Computers');
    expect(says('all', [at('mac'), away('nas')])).toBe('nas is away');
    expect(says('all', [at('mac'), away('nas'), away('pi')])).toBe(
      '1 of 3 Computers online',
    );
    expect(says('all', [at('mac')])).toBe('mac');
  });

  it('says nothing is wrong for the first two seconds of connecting', () => {
    expect(says('one', null)).toBe('mac');
    expect(says('one', null, { waited: true })).toBe('Connecting to mac');
  });

  it('puts this phone’s own trouble first, and leaves the rest to the message', () => {
    const reach = { _tag: 'Offline' } as const;
    expect(says('one', [at('mac')], { reach })).toBe('This phone is offline');
    expect(says('one', [at('mac')], { reach, tag: 'Blank' })).toBe('mac');
  });
});

describe('the line while an update is on its way', () => {
  const NEW = 'bbbbbbbbbbbb';
  const newest = NEW;
  const on = (
    id: string,
    version: string | null,
    status?: Computer['status'],
  ) => ({
    ...at(id, status),
    version,
  });
  const old = (id: string, status?: Computer['status']) =>
    on(id, 'aaaaaaaaaaaa', status);

  it('says so with the busy dot while the Computer shown runs an older Version', () => {
    expect(lineOf(page('one', [old('mac')], { newest }))).toEqual({
      tone: 'busy',
      text: 'Updating…',
    });
    expect(says('one', [on('mac', NEW)], { newest })).toBe('mac');
    expect(says('one', [on('mac', NEW), old('nas')], { newest })).toBe('mac');
  });

  it('names the Computer, or counts them, in an app that shows all', () => {
    expect(says('all', [on('mac', NEW), old('nas')], { newest })).toBe(
      'Updating on nas…',
    );
    expect(says('all', [old('mac'), old('nas')], { newest })).toBe(
      'Updating on 2 Computers…',
    );
    expect(says('all', [on('mac', NEW), on('nas', NEW)], { newest })).toBe(
      '2 Computers',
    );
  });

  it('lets what is wrong win', () => {
    const reach = { _tag: 'Offline' } as const;
    expect(says('one', [old('mac', FAILED)], { newest })).toBe(
      'Not working on mac',
    );
    expect(says('one', [{ ...old('mac'), online: false }], { newest })).toBe(
      'mac is away',
    );
    expect(says('one', [old('mac')], { newest, reach })).toBe(
      'This phone is offline',
    );
    expect(
      says('one', [old('mac', { _tag: 'Starting', line: null })], { newest }),
    ).toBe('Getting ready on mac');
    expect(says('all', [old('mac'), away('nas')], { newest })).toBe(
      'nas is away',
    );
  });

  it('stays quiet for an app with no release, or a Computer that names no Version', () => {
    expect(says('one', [old('mac')])).toBe('mac');
    expect(says('one', [on('mac', null)], { newest })).toBe('mac');
    expect(says('one', [at('mac')], { newest })).toBe('mac');
  });
});

describe('the message while there is nothing to show', () => {
  const message = (...computers: ReadonlyArray<Computer>) =>
    messageOf(page('one', computers, { tag: 'Blank' }));

  it('offers the one thing that helps', () => {
    expect(message()).toMatchObject({
      title: 'Books isn’t on any Computer',
      offers: 'connect',
    });
    expect(message(at('mac', FAILED))).toMatchObject({ offers: 'reload' });
    expect(message(at('mac', { _tag: 'Stopped' }), away('nas')).offers).toBe(
      'pick',
    );
    expect(message(away('mac'), away('nas'))).toMatchObject({
      title: 'No Computer is available',
      offers: null,
    });
  });

  it('shows how far a download is when its status says so', () => {
    expect(
      message(at('mac', { _tag: 'Starting', line: 'Downloading 40%' }))
        .progress,
    ).toBe(0.4);
    expect(
      message(at('mac', { _tag: 'Starting', line: 'Starting' })).progress,
    ).toBe(true);
  });
});

it('hands an app each Computer, and what is wrong with one it can’t reach', () => {
  expect(placesOf(page('all', [at('mac'), away('nas')]))).toEqual([
    {
      id: 'mac',
      name: 'mac',
      reachable: true,
      confirmed: true,
      trouble: null,
    },
    {
      id: 'nas',
      name: 'nas',
      reachable: false,
      confirmed: false,
      trouble: { tone: 'idle', text: 'nas is away' },
    },
  ]);
  expect(placesOf(page('one', null))[0]).toMatchObject({
    reachable: true,
    confirmed: false,
  });
  expect(placesOf(page('one', null, { waited: true }))[0]?.reachable).toBe(
    false,
  );
});

it('lists a ready Computer with what its app says it is doing', () => {
  expect(
    everyOf(
      page('all', [at('mac', { _tag: 'Ready', line: '2 bots running' })]),
    ).map(({ text }) => text),
  ).toEqual(['Online · 2 bots running']);
});

it('adds up what this device keeps, by Computer and for other accounts', () => {
  const computer = (id: string, rowBytes: number, fileBytes = 0) => ({
    computer: id,
    rows: 1,
    rowBytes,
    fileBytes,
  });
  expect(
    keptOf(
      {
        deviceBytes: 10,
        accounts: [
          {
            account: 'ada',
            ownBytes: 100,
            computers: [computer('mac', 40, 2048)],
          },
          { account: 'bob', ownBytes: 7, computers: [computer('pi', 3)] },
        ],
      },
      'ada',
    ),
  ).toEqual({
    _tag: 'Measured',
    total: 10 + 100 + 40 + 2048 + 7 + 3,
    computers: [{ id: 'mac', bytes: 2088 }],
    others: { count: 1, bytes: 10 },
  });
});

it('says an away Computer is away, not what it was last doing', () => {
  const [nas] = everyOf(
    page('one', [
      at('nas', { _tag: 'Starting', line: 'Downloading 40%' }, false),
    ]),
  );
  expect(nas).toMatchObject({ standing: 'away', text: 'Away', progress: null });
});

it('keeps a refused reload to its own Computer, while it still fails', () => {
  const refused = [{ computer: 'mac', why: 'Update Connect there.' }];
  const broken = page('one', [at('mac', FAILED), at('nas', FAILED)], {
    refused,
  });
  expect(refusedOf(broken, 'mac')).toBe('Update Connect there.');
  expect(refusedOf(broken, 'nas')).toBeNull();
  expect(refusedOf(page('one', [at('mac')], { refused }), 'mac')).toBeNull();
});
