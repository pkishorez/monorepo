import { describe, expect, it } from 'vitest';
import {
  APPS,
  BROWSERS,
  INSTANCES,
  PROJECTS,
} from '../../../../../../services/workbench-server/fake/ada.js';
import {
  holderOfAddress,
  linked,
  missingSecrets,
  startedAs,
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

const seen = (instance: string, instances = INSTANCES) => ({
  props: { project: 'monorepo', worktree: 'feat-workbench', instance },
  data: {
    projects: { value: read(PROJECTS) },
    apps: {
      value: {
        _tag: 'Success' as const,
        value: { apps: APPS['monorepo']! },
        fetching: false,
        stale: false,
      },
    },
    instances: { value: read(instances) },
    browsers: { value: read(BROWSERS) },
  },
});

describe('what a start needs first', () => {
  it('asks for the secrets of the way chosen, and none for the fake one', () => {
    expect(missingSecrets(seen('auth-fake'), 'google')).toEqual([
      'GOOGLE_CLIENT_ID',
      'GOOGLE_CLIENT_SECRET',
    ]);
    expect(missingSecrets(seen('auth-fake'), 'fake')).toEqual([]);
  });

  it('names the Instance of another worktree that holds the address', () => {
    expect(holderOfAddress(seen('auth-fake'), 'google')?.worktree).toBe(
      'fix-login',
    );
    expect(holderOfAddress(seen('auth-fake'), 'fake')).toBeNull();
  });

  it('is free to start once the other one has stopped', () => {
    const stopped = INSTANCES.map((one) => ({
      ...one,
      status: 'Stopped' as const,
    }));
    expect(holderOfAddress(seen('auth-fake', stopped), 'google')).toBeNull();
  });

  it('starts the same Instance in its own way, and the app in another', () => {
    expect(startedAs(seen('auth-fake'), 'fake')).toEqual({
      _tag: 'Instance',
      name: 'auth-fake',
    });
    expect(startedAs(seen('auth-fake'), 'google')).toEqual({
      _tag: 'App',
      app: 'auth',
      way: 'google',
    });
  });
});

describe('the links of a log', () => {
  it('leaves the full stop after an address out of it', () => {
    expect(linked('Open https://a.test/x?code=1.\nThen wait')).toEqual([
      { text: 'Open ', url: null },
      { text: 'https://a.test/x?code=1', url: 'https://a.test/x?code=1' },
      { text: '.\nThen wait', url: null },
    ]);
  });

  it('keeps text with no address whole', () => {
    expect(linked('Ready\n')).toEqual([{ text: 'Ready\n', url: null }]);
    expect(linked('')).toEqual([]);
  });
});
