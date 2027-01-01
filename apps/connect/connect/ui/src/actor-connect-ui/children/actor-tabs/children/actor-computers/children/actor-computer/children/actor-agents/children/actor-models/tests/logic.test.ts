import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { AgentSeen } from '../../../../../../../../../../../../replica/index.ts';
import { favouriteFor } from '../../../../../../../../../shared/index.ts';
import { Models } from '../index.ts';
import { modelsShown, tabNow } from '../shared/index.ts';

const agent = (agentId: string, names: ReadonlyArray<string>): AgentSeen => ({
  agentId,
  provider: agentId,
  name: agentId,
  takesKey: false,
  isChecking: false,
  usage: null,
  signIn: null,
  status: {
    _tag: 'Ready',
    account: null,
    plan: null,
    models: names.map((name) => ({
      id: name.toLowerCase(),
      name,
      efforts: [],
      speeds: [],
      isRecommended: false,
    })),
  },
});

const CLAUDE = agent('claude', ['Opus', 'Sonnet']);

const MANY = agent(
  'openai',
  Array.from({ length: 9 }, (_, at) => `GPT ${at}`),
);

const COMPUTER = {
  computerId: 'ada-mini',
  name: 'Ada-Mini',
  status: {
    _tag: 'Online' as const,
    address: 'https://ada-mini.test',
    key: 'one',
  },
  serverSha256: 'connect-1',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: [],
};

const props = {
  account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
  connections: { connectServer: 'connect-1', computers: {} },
  computer: COMPUTER,
  agents: [CLAUDE, MANY],
  agent: null,
};

const OPUS = { agentId: 'claude', model: 'opus' };

const seen = ({
  agent: first = null,
  tab = null,
  wanted = '',
  unfolded = [],
  favourites = [],
}: {
  readonly agent?: string | null;
  readonly tab?: 'All' | null;
  readonly wanted?: string;
  readonly unfolded?: ReadonlyArray<string>;
  readonly favourites?: ReadonlyArray<ReturnType<typeof favouriteFor>>;
}) =>
  ({
    props: { ...props, agent: first },
    model: { tab, wanted, unfolded, opened: null, refused: null },
    data: { favourites: { value: { _tag: 'Success', value: { favourites } } } },
  }) as unknown as Parameters<typeof tabNow>[0];

describe('Models', () => {
  it('stars a model and takes its star away, and ignores an account that is gone', () => {
    const s = Story.start(Models, { props });
    const before = s.running.length;
    const stars = (agentId: string, isOn: boolean) =>
      s.send({ _tag: 'FavouriteSwitched', agentId, model: 'opus', isOn });
    stars('removed', true);
    expect(s.running).toHaveLength(before);
    stars('claude', true);
    stars('claude', false);
    expect(s.running).toHaveLength(before + 2);
  });

  it('stays on all models while the first one is starred', () => {
    const s = Story.start(Models, { props });
    s.send({ _tag: 'FavouriteSwitched', ...OPUS, isOn: true });
    expect(s.model.tab).toBe('All');
  });

  it('closes a Favourite that was made the first, and says why when that failed', () => {
    const s = Story.start(Models, { props });
    s.send({ _tag: 'FavouriteOpened', ...OPUS });
    expect(s.model.opened).toEqual(OPUS);
    s.send({ _tag: 'FavouriteMovedFirst', ...OPUS });
    expect(s.model.opened).toBeNull();
    s.send({ _tag: 'NotKept', why: 'Cloud is away' });
    expect(s.model.refused).toBe('Cloud is away');
  });
});

describe('the tab', () => {
  it('opens at the Favourites, or at all models when it has none or came from an account', () => {
    const favourites = [favouriteFor('ada-mini', CLAUDE, 'opus')];
    expect(tabNow(seen({ favourites }))).toBe('Favourites');
    expect(tabNow(seen({}))).toBe('All');
    expect(tabNow(seen({ favourites, agent: 'claude' }))).toBe('All');
  });
});

describe('the models', () => {
  const shown = (given: Parameters<typeof seen>[0]) =>
    modelsShown(seen(given)).map(
      ({ agent: { agentId }, shown: some, more }) => [
        agentId,
        some.length,
        more,
      ],
    );

  it('show the first ones of a long account until it is unfolded', () => {
    expect(shown({})).toEqual([
      ['claude', 2, 0],
      ['openai', 5, 4],
    ]);
    expect(shown({ unfolded: ['openai'] }).at(-1)).toEqual(['openai', 9, 0]);
  });

  it('start with the account they were opened from', () => {
    expect(shown({ agent: 'openai' })[0]?.[0]).toBe('openai');
  });

  it('show every one that is searched for, and no account without one', () => {
    expect(shown({ wanted: ' gpt ' })).toEqual([['openai', 9, 0]]);
  });
});
