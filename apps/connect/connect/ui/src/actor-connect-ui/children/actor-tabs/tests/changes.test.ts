import { describe, expect, it } from 'vitest';
import {
  about,
  addsSeen,
  notRestored,
  openNotSaved,
  savingsSeen,
} from '../shared/index.ts';

const MINI = 'mini';

const AWAY = 'away';

const change = (_tag: string, args: object, more: object = {}) => ({
  _tag,
  id: 'a change',
  status: 'queued',
  args: { account: 'ada', ...args },
  error: null,
  attempts: 0,
  createdAt: 7,
  ...more,
});

const renames = (computer: string, more?: object) =>
  change('RenameChat', { computer, chatId: 'a', title: 'Dinner' }, more);

const refused = { status: 'failed', error: { message: 'No room' } };

const success = (value: object) => ({ value: { _tag: 'Success', value } });

const now = (changes: ReadonlyArray<object>, whyOpen: object | null = null) =>
  ({
    model: { whyOpen },
    data: {
      changes: { value: changes },
      computers: success({
        computers: [MINI, AWAY].map((computerId) => ({
          computerId,
          name: computerId,
          status: { _tag: 'Online', address: computerId },
          apps: [],
        })),
      }),
      apps: success({
        now: [{ id: 'todos', name: 'Todos', icon: 'check' }],
        afterUpdate: [],
      }),
    },
    props: {
      account: { id: 'ada' },
      connections: {
        key: 'a key',
        computers: {
          [MINI]: { address: MINI, link: 'Online', seen: {} },
        },
      },
    },
  }) as unknown as Parameters<typeof openNotSaved>[0];

const savingWhen = (...changes: ReadonlyArray<object>) =>
  [...savingsSeen(now(changes)).values()].map(({ saving }) => saving);

describe('what shows on the row of a change', () => {
  it('says it is on its way, waits, or was refused', () => {
    const star = { computerId: MINI, agentId: 'claude', model: 'opus' };
    const cases: ReadonlyArray<
      readonly [string, ReadonlyArray<object>, ReadonlyArray<string>]
    > = [
      ['to a Computer that is there', [renames(MINI)], ['sending']],
      ['to a Computer that is away', [renames(AWAY)], ['queued']],
      ['that was tried in vain', [renames(MINI, { attempts: 1 })], ['queued']],
      [
        'behind one that was tried in vain',
        [
          change('SendToChat', { computer: MINI }, { attempts: 1 }),
          renames(MINI),
        ],
        ['queued'],
      ],
      ['to Cloud', [change('RemoveFavourite', star)], ['sending']],
      [
        'to Cloud, while it can’t be reached',
        [change('RemoveFavourite', star, { attempts: 2, status: 'pending' })],
        ['queued'],
      ],
      ['that was refused', [renames(MINI, refused)], ['failed']],
      [
        'that was refused, and is made again',
        [renames(MINI, refused), renames(MINI)],
        ['sending'],
      ],
      [
        'of another account',
        [renames(MINI, { args: { account: 'grace', computer: MINI } })],
        [],
      ],
      ['that is a message', [change('SendToChat', { computer: MINI })], []],
    ];
    for (const [name, changes, saving] of cases)
      expect(savingWhen(...changes), name).toEqual(saving);
  });

  it('says why it was refused, and what was tried', () => {
    const seen = [renames(MINI, refused)];
    expect(
      openNotSaved(now(seen, { changeId: 'a change', name: 'Food' })),
    ).toEqual({
      title: '“Food” is not saved',
      why: 'No room',
      tried: 'Call it “Dinner”',
      on: MINI,
      at: 7,
    });
    expect(openNotSaved(now(seen))).toBeNull();
  });
});

describe('a refused change that left no row', () => {
  it('draws the App that was not added', () => {
    const adds = change('AddApp', { computerId: MINI, app: 'todos' }, refused);
    expect(addsSeen(now([adds]))).toMatchObject([
      { about: about.app(MINI, 'todos'), name: 'Todos', folder: null },
    ]);
  });

  it('says what didn’t come back, until its why is open', () => {
    const restores = change(
      'RestoreMemory',
      { computer: MINI, memory: { memoryId: 'm', text: 'No nuts' } },
      refused,
    );
    const lost = { changeId: 'a change', name: 'No nuts' };
    expect(notRestored(now([restores]))).toEqual(lost);
    expect(notRestored(now([restores], lost))).toBeNull();
  });
});
