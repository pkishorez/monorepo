import { describe, expect, it } from 'vitest';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import {
  FAVOURITES,
  favouritesShown,
  firstTab,
  isFavourite,
  tabNow,
} from '../shared/index.ts';

const AUTOMATICALLY = {
  _tag: 'Claude',
  model: null,
  effort: null,
  speed: null,
} as const;

const agent = (agentId: string, name: string): AgentSeen => ({
  agentId,
  kind: 'Claude',
  name,
  home: `/Users/ada/.${agentId}`,
  model: null,
  effort: null,
  isFirst: agentId === 'claude',
  isChecking: false,
  usage: null,
  signIn: null,
  status: { _tag: 'Ready', account: null, plan: null, models: [] },
});

const CLAUDE = agent('claude', 'Claude');

const WORK = agent('claude-work', 'Claude Work');

const computer = (computerId: string, name: string) => ({
  computerId,
  name,
  status: { _tag: 'Online', address: `https://${computerId}.test`, key: 'one' },
  serverSha256: 'connect-1',
});

const MINI = computer('ada-mini', 'Ada-Mini');

const STUDIO = computer('ada-studio', 'Ada-Studio');

const favourite = (computerId: string, agentId: string) => ({
  computerId,
  agentId,
  kind: 'Claude',
  model: null,
  effort: null,
  speed: null,
  webSearch: null,
  seenAs: { agent: 'Claude as it was', model: 'Automatic' },
});

const picker = ({
  isNew = true,
  computers = [MINI, STUDIO],
  link = 'Online',
}: {
  readonly isNew?: boolean;
  readonly computers?: ReadonlyArray<typeof MINI>;
  readonly link?: string;
}) =>
  ({
    props: {
      isNew,
      agent: CLAUDE,
      agents: [CLAUDE, WORK],
      settings: AUTOMATICALLY,
      computer: MINI,
      computers,
      connections: {
        connectServer: 'connect-1',
        computers: {
          'ada-mini': { link: 'Online', seen: null },
          'ada-studio': { link, seen: null },
        },
      },
    },
    data: {
      favourites: {
        value: {
          _tag: 'Success',
          value: {
            favourites: [
              favourite('ada-mini', 'claude'),
              favourite('ada-mini', 'claude-work'),
              favourite('ada-mini', 'removed'),
              favourite('ada-studio', 'claude'),
            ],
          },
        },
      },
    },
  }) as unknown as Parameters<typeof favouritesShown>[0];

const shown = (given: Parameters<typeof picker>[0]) =>
  favouritesShown(picker(given)).map(
    ({ agent: name, computer: on, isAway, isChosen }) => ({
      name,
      on,
      isAway,
      isChosen,
    }),
  );

describe('the Favourites', () => {
  it('of a new chat name their account and Computer, without an agent that was removed', () => {
    expect(shown({})).toEqual([
      { name: 'Claude', on: 'Ada-Mini', isAway: false, isChosen: true },
      { name: 'Claude Work', on: 'Ada-Mini', isAway: false, isChosen: false },
      {
        name: 'Claude as it was',
        on: 'Ada-Studio',
        isAway: false,
        isChosen: false,
      },
    ]);
  });

  it('say which are away, and name no Computer when there is one', () => {
    expect(shown({ link: 'Unreached' }).at(-1)?.isAway).toBe(true);
    expect(shown({ computers: [MINI] }).map(({ on }) => on)).toEqual([
      null,
      null,
    ]);
  });

  it('of an open chat are only those of its own agent', () => {
    expect(shown({ isNew: false }).map(({ name }) => name)).toEqual(['Claude']);
  });

  it('hold what is picked now', () => {
    expect(isFavourite(picker({}))).toBe(true);
  });
});

describe('the tab', () => {
  const at = (self: ReturnType<typeof picker>, tab: string) =>
    tabNow({ ...self, model: { tab, refused: null } });

  const withWork = (isNew: boolean) => {
    const self = picker({ isNew });
    return { ...self, props: { ...self.props, agent: WORK } };
  };

  it('opens at the favourites when one is picked now, and at its agent otherwise', () => {
    expect(firstTab(picker({}))).toBe(FAVOURITES);
    const self = picker({});
    const computer = { ...self.props.computer, computerId: 'ada-studio' };
    const other = { ...self.props, agent: WORK, computer };
    expect(firstTab({ ...self, props: other })).toBe('claude-work');
  });

  it('stays at the one picked, and goes to the agent when that one is not offered', () => {
    expect(at(withWork(true), 'claude')).toBe('claude');
    expect(at(withWork(false), 'claude')).toBe('claude-work');
    expect(at(withWork(false), FAVOURITES)).toBe(FAVOURITES);
  });
});
