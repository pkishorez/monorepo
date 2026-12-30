import { describe, expect, it } from 'vitest';
import {
  APPS,
  BROWSERS,
  INSTANCES,
  PROJECTS,
} from '../../../../services/workbench-server/fake/ada.js';
import {
  appGroups,
  fakeAppsIn,
  groupState,
  instanceStatus,
  missingApps,
  neededText,
  placeIn,
  startAsked,
  stopAsked,
  worktreeShown,
} from '../shared/index.js';

const read = <A>(value: ReadonlyArray<A>) => ({
  _tag: 'Success' as const,
  value,
  fetching: false,
  stale: false,
  paused: false,
  hasOlder: false,
  loadingOlder: false,
  at: 0,
});

const one = <A>(value: A) => ({
  _tag: 'Success' as const,
  value,
  fetching: false,
  stale: false,
});

const seen = (worktree: string, instances = INSTANCES) => ({
  props: { project: 'monorepo', worktree },
  data: {
    projects: { value: read(PROJECTS) },
    apps: { value: one({ apps: APPS['monorepo']! }) },
    instances: { value: read(instances) },
    browsers: { value: read(BROWSERS) },
  },
});

const place = (worktree: string, instances = INSTANCES) =>
  placeIn(seen(worktree, instances));

const FEAT = 'monorepo/feat-workbench/';

const withStatus = (
  name: string,
  status: (typeof INSTANCES)[number]['status'],
) =>
  INSTANCES.map((one) =>
    one.id === `${FEAT}${name}` ? { ...one, status } : one,
  );

const connectCards = (instances = INSTANCES) =>
  appGroups(place('feat-workbench', instances)).find(
    ({ name }) => name === 'connect',
  )!.cards;

describe('starting and stopping', () => {
  it('expects only what is asked to change', () => {
    const at = place('feat-workbench', withStatus('connect-ui', 'Stopped'));
    const group = { _tag: 'Group', group: 'connect' } as const;
    expect(startAsked(at, group).expected).toEqual([`${FEAT}connect-ui`]);
    expect(startAsked(at, { _tag: 'All' }).expected).toEqual([
      `${FEAT}connect-ui`,
    ]);
    expect(stopAsked(at, group).expected).toEqual([
      `${FEAT}connect-cloud`,
      `${FEAT}connect-launcher-1`,
    ]);
    expect(
      stopAsked(at, { _tag: 'Instance', name: 'auth-fake' }).expected,
    ).toEqual([`${FEAT}auth-fake`]);
  });

  it('says whether none, some or all of a group run', () => {
    expect(groupState(connectCards())).toBe('All');
    expect(groupState(connectCards(withStatus('connect-ui', 'Stopped')))).toBe(
      'Some',
    );
    expect(groupState(connectCards([]))).toBe('None');
  });
});

describe('what an app needs', () => {
  const stopped = place('feat-workbench', withStatus('auth-fake', 'Stopped'));
  const running = place('feat-workbench');
  const cloud = stopped.instances.find(({ name }) => name === 'connect-cloud')!;

  it('is said on the app that is needed, until it runs', () => {
    expect(neededText(stopped, appGroups(stopped)[0]!.cards[0]!)).toBe(
      'cloud, ui and launcher need this',
    );
    expect(neededText(running, appGroups(running)[0]!.cards[0]!)).toBe(null);
  });

  it('is said on the page of the one that needs it', () => {
    expect(instanceStatus(stopped, cloud).text).toBe('Running');
    expect(missingApps(stopped, cloud)).toBe('Needs auth, not running');
  });

  it('asks for a restart once an app it uses has another address', () => {
    const at = place(
      'feat-workbench',
      INSTANCES.map((one) =>
        one.id === `${FEAT}connect-cloud`
          ? { ...one, uses: [{ app: 'auth', url: 'https://auth.old' }] }
          : one.id === `${FEAT}auth-fake`
            ? { ...one, address: 'https://auth.new' }
            : one,
      ),
    );
    const moved = at.instances.find(({ name }) => name === 'connect-cloud')!;
    expect(instanceStatus(at, moved).text).toBe(
      'Running · Restart it to use the new auth',
    );
  });
});

describe('what a worktree shows', () => {
  const pending = { value: { _tag: 'Pending' as const } };
  const broken = {
    _tag: 'Failure' as const,
    error: { message: 'Cannot find module ./ports.ts' },
    fetching: false,
    failures: 1,
  };

  it('waits for the first answer', () => {
    const { props, data } = seen('main');
    expect(
      worktreeShown({ props, data: { ...data, projects: pending } })._tag,
    ).toBe('Loading');
    expect(
      worktreeShown({ props, data: { ...data, apps: pending } })._tag,
    ).toBe('Loading');
  });

  it('does not call it deleted when DevTools has never answered', () => {
    const { props, data } = seen('main');
    const projects = {
      value: {
        ...broken,
        error: { _tag: 'ReplicaSyncError' as const, message: 'down' },
        value: null,
      },
    };
    expect(worktreeShown({ props, data: { ...data, projects } })).toEqual({
      _tag: 'Unreachable',
      message: 'down',
    });
  });

  it('says when it is deleted, or has no workbench.ts', () => {
    expect(worktreeShown(seen('fix-gone'))._tag).toBe('Gone');
    expect(worktreeShown(seen('docs-readme'))._tag).toBe('NoWorkbench');
  });

  it('keeps the apps it read before when its workbench.ts breaks', () => {
    const { props, data } = seen('main');
    const after = {
      props,
      data: {
        ...data,
        apps: { value: { ...broken, value: { apps: APPS['monorepo']! } } },
      },
    };
    expect(worktreeShown(after)).toEqual({
      _tag: 'Apps',
      unreadable: 'Cannot find module ./ports.ts',
    });
    expect(placeIn(after).apps).toEqual(APPS['monorepo']);
  });
});

it('lists the apps of a group that are open on fakes, by their browser when they have one', () => {
  const PLACE = 'connect-ui.feat-workbench.monorepo';
  const session = (name: string, given = {}) => ({
    name,
    app: 'connect',
    kind: 'Page' as const,
    isOnFakes: true,
    environment: 'localhost',
    url: '',
    origin: null,
    connectedAt: 0,
    status: 'Connected' as const,
    leftAt: null,
    ...given,
  });
  const sessions = {
    data: {
      sessions: {
        value: one({
          sessions: [
            session(`browser-1.${PLACE}`),
            session(`calm-otter.${PLACE}`),
            session(`real.${PLACE}`, { isOnFakes: false }),
            session('elsewhere.main.shop'),
          ],
        }),
      },
    },
  };
  const at = place('feat-workbench');
  expect(
    fakeAppsIn(sessions, at, 'connect').map(({ title, browser }) => [
      title,
      browser,
    ]),
  ).toEqual([
    ['ui · Browser 1', '1'],
    ['ui · calm-otter', null],
  ]);
  expect(fakeAppsIn(sessions, at, 'auth')).toEqual([]);
});
