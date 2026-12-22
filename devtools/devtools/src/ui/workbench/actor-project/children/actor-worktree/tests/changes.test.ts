import { describe, expect, it } from 'vitest';
import { INSTANCES, PROJECTS } from '../../../../replica/dummy.js';
import {
  allStarted,
  appStarted,
  instanceDeleted,
  instanceStatus,
  instanceStopped,
  placeIn,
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

const place = (worktree: string, instances = INSTANCES) =>
  placeIn({
    props: { project: 'monorepo', worktree },
    data: {
      projects: { value: read(PROJECTS) },
      instances: { value: read(instances) },
    },
  });

const statuses = (
  instances: ReadonlyArray<{ readonly name: string; readonly status: string }>,
) => instances.map(({ name, status }) => `${name} ${status}`);

describe('starting an app', () => {
  it('starts the apps it uses first, in a worktree with none', () => {
    const { added, changed } = appStarted(place('main'), 'ui', null);
    expect(statuses(added)).toEqual([
      'auth-fake Running',
      'cloud Running',
      'ui Running',
    ]);
    expect(changed).toEqual([]);
  });

  it('adds one more of an app with many Instances', () => {
    const { added } = appStarted(place('feat-workbench'), 'launcher', null);
    expect(statuses(added)).toEqual(['launcher-3 Running']);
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
      'cloud Running',
      'ui Running',
      'launcher-1 Running',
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
    const cloud = after.instances.find(({ name }) => name === 'cloud')!;
    expect(instanceStatus(after, cloud).text).toBe(
      'Running, but auth is stopped',
    );
  });

  it('removes only the Instance deleted', () => {
    expect(instanceDeleted(place('fix-login'), 'cloud').removed).toEqual([
      'monorepo/fix-login/cloud',
    ]);
  });
});
