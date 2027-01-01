import { describe, expect, it } from 'vitest';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import { FAVOURITES, favouriteFor } from '../../../../../shared/index.ts';
import {
  agentsShown,
  chosenOn,
  computersShown,
  favouritesShown,
  modelChosen,
  tabNow,
} from '../shared/index.ts';

const model = (id: string, isRecommended: boolean) => ({
  id,
  name: id,
  efforts: [],
  speeds: [],
  isRecommended,
});

const agent = (agentId: string, name: string): AgentSeen => ({
  agentId,
  provider: 'claude',
  name,
  takesKey: false,
  isChecking: false,
  usage: null,
  signIn: null,
  status: {
    _tag: 'Ready',
    account: null,
    plan: null,
    models: [model('opus', false), model('sonnet', true)],
  },
});

const CLAUDE = agent('claude', 'Claude');

const WORK = agent('claude-work', 'Claude Work');

const MINI = { computerId: 'ada-mini', name: 'Ada-Mini' };

const STUDIO = { computerId: 'ada-studio', name: 'Ada-Studio' };

const KEPT = [
  favouriteFor('ada-mini', CLAUDE, 'opus'),
  favouriteFor('ada-mini', WORK, 'opus'),
  favouriteFor('ada-mini', agent('removed', 'Removed'), 'opus'),
  favouriteFor('ada-mini', CLAUDE, 'an-old-one'),
  favouriteFor('ada-studio', CLAUDE, 'sonnet'),
];

const picker = ({
  isNew = true,
  tab = null,
  favourites = KEPT,
  now = CLAUDE,
}: {
  readonly isNew?: boolean;
  readonly tab?: string | null;
  readonly favourites?: typeof KEPT;
  readonly now?: AgentSeen | null;
} = {}) =>
  ({
    props: {
      isNew,
      agent: now,
      agents: [CLAUDE, WORK],
      settings: { model: null, effort: null, speed: null },
      computer: MINI,
      computers: [MINI, STUDIO],
    },
    model: { tab, refused: null },
    data: { favourites: { value: { _tag: 'Success', value: { favourites } } } },
  }) as unknown as Parameters<typeof tabNow>[0] &
    Parameters<typeof favouritesShown>[0];

const shown = (given: Parameters<typeof picker>[0]) =>
  favouritesShown(picker(given)).map(
    ({ agent: { name }, model: id, isGone }) => [name, id, isGone],
  );

describe('the Favourites', () => {
  it('of a new chat are those of its Computer, without an account that was removed', () => {
    expect(shown({})).toEqual([
      ['Claude', 'opus', false],
      ['Claude Work', 'opus', false],
      ['Claude', 'an-old-one', true],
    ]);
  });

  it('and the accounts of an open chat are only its own', () => {
    expect(shown({ isNew: false }).map(([name]) => name)).toEqual([
      'Claude',
      'Claude',
    ]);
    expect(agentsShown(picker({ isNew: false }).props)).toEqual([CLAUDE]);
  });
});

describe('the model', () => {
  it('is the one the account recommends until one is picked', () => {
    const { props } = picker();
    expect(modelChosen(props)).toBe('sonnet');
    expect(
      modelChosen({
        ...props,
        settings: { model: 'opus', effort: null, speed: null },
      }),
    ).toBe('opus');
  });
});

describe('the Computers of the Favourites', () => {
  it('are all of them for a new chat, and its own for an open one', () => {
    const names = (isNew: boolean) =>
      computersShown(picker({ isNew }).props).map(({ name }) => name);
    expect(names(true)).toEqual(['Ada-Mini', 'Ada-Studio']);
    expect(names(false)).toEqual(['Ada-Mini']);
    expect(computersShown(picker({ isNew: false, now: null }).props)).toEqual(
      [],
    );
  });

  it('show what is in use only on the one the chat is on', () => {
    const { props } = picker();
    expect(chosenOn(props, MINI)).toEqual({
      agentId: 'claude',
      model: 'sonnet',
    });
    expect(chosenOn(props, STUDIO)).toBeNull();
  });
});

describe('the tab', () => {
  it('opens at the Favourites once there are any, and at the account until then', () => {
    expect(tabNow(picker())).toBe(FAVOURITES);
    expect(tabNow(picker({ favourites: [] }))).toBe('claude');
    expect(tabNow(picker({ favourites: [], now: null }))).toBe(FAVOURITES);
  });

  it('stays with the accounts when the new Computer has no such one', () => {
    expect(tabNow(picker({ tab: 'chatgpt-elsewhere' }))).toBe('claude');
  });

  it('opens at the Favourites when only another Computer has any, but not for an open chat', () => {
    const favourites = [favouriteFor('ada-studio', CLAUDE, 'sonnet')];
    expect(tabNow(picker({ favourites }))).toBe(FAVOURITES);
    expect(tabNow(picker({ favourites, isNew: false }))).toBe('claude');
  });

  it('stays at the one picked, unless that one is not offered', () => {
    expect(tabNow(picker({ tab: 'claude-work' }))).toBe('claude-work');
    expect(tabNow(picker({ tab: 'claude-work', isNew: false }))).toBe(
      FAVOURITES,
    );
  });
});
