import { describe, expect, it } from 'vitest';
import {
  APPS,
  INSTANCES,
  PROJECTS,
} from '../../../../services/workbench-server/fake/ada.js';
import {
  allStarted,
  appStarted,
  instanceDeleted,
  instanceStatus,
  instanceStopped,
  placeIn,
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
  },
});

const place = (worktree: string, instances = INSTANCES) =>
  placeIn(seen(worktree, instances));

const statuses = (
  instances: ReadonlyArray<{ readonly name: string; readonly status: string }>,
) => instances.map(({ name, status }) => `${name} ${status}`);

describe('starting an app', () => {
  it('starts the apps it uses first, in a worktree with none', () => {
    const { added, changed } = appStarted(place('main'), 'connect/ui', null);
    expect(statuses(added)).toEqual([
      'auth-fake Running',
      'connect-cloud Running',
      'connect-ui Running',
    ]);
    expect(changed).toEqual([]);
  });

  it('adds one more of an app with many Instances', () => {
    const { added } = appStarted(
      place('feat-workbench'),
      'connect/launcher',
      null,
    );
    expect(statuses(added)).toEqual(['connect-launcher-3 Running']);
  });

  it('stops the way that runs when another starts', () => {
    const { added, changed } = appStarted(
      place('feat-workbench'),
      'auth',
      'google',
    );
    expect(statuses(added)).toEqual(['auth-google Running']);
    expect(statuses(changed)).toEqual(['auth-fake Stopped']);
  });
});

describe('the whole worktree', () => {
  it('starts one of each app', () => {
    expect(statuses(allStarted(place('main')).added)).toEqual([
      'auth-fake Running',
      'connect-cloud Running',
      'connect-ui Running',
      'connect-launcher-1 Running',
    ]);
  });
});

describe('stopping and deleting', () => {
  it('says which app is missing to one that still runs', () => {
    const { changed } = instanceStopped(place('feat-workbench'), 'auth-fake');
    const after = place(
      'feat-workbench',
      INSTANCES.map(
        (instance) => changed.find(({ id }) => id === instance.id) ?? instance,
      ),
    );
    const cloud = after.instances.find(({ name }) => name === 'connect-cloud')!;
    expect(instanceStatus(after, cloud).text).toBe(
      'Running, but auth is stopped',
    );
  });

  it('removes only the Instance deleted', () => {
    expect(
      instanceDeleted(place('fix-login'), 'connect-cloud').removed,
    ).toEqual(['monorepo/fix-login/connect-cloud']);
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
    expect(placeIn(after).apps).toHaveLength(4);
  });
});
