import type { LocalStatus } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { Apps } from '../index.ts';
import type { Wanted } from '../shape.ts';
import { appsSeen, isToRun, runnable, unkept } from '../shared/index.ts';

const mounted = {
  input: {
    connect: 'http://127.0.0.1:4000',
    pace: { again: 50, longest: 1_000 },
  },
  props: { wanted: null },
};

const wanted = (id: string, sha256 = 'aaaa') => ({
  id,
  state: 'Running' as 'Running' | 'Stopped',
  from: {
    _tag: 'Release' as const,
    server: { url: `https://connect.test/files/${sha256}.mjs`, sha256 },
  },
});

const TODOS = wanted('todos');
const STOPPED = { ...TODOS, state: 'Stopped' as const };
const CRASHED = 'todos stopped by itself (1)';

const story = (play: (s: Steps<typeof Apps>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Apps, mounted), play)));

const waiting = (
  s: Steps<typeof Apps>,
  withData: Array<string> = [],
  onDisk: Array<{ id: string; sha256: string }> = [],
) =>
  s.resolve('recover', { _tag: 'Recovered', withData, onDisk, wanted: null });

const running = (s: Steps<typeof Apps>, id: string, sha256: string) =>
  s.childEmit('apps', id, {
    _tag: 'Changed',
    status: { _tag: 'Running', sha256, start: 1, tools: [] },
  });

const notDownloaded = (s: Steps<typeof Apps>, sha256: string) =>
  s.childEmit('apps', 'todos', {
    _tag: 'NotDownloaded',
    sha256,
    why: 'Not found',
  });

const heard = (s: Steps<typeof Apps>, ...apps: Array<Wanted>) =>
  s.send({ _tag: 'WantedHeard', wanted: apps });

const placed = (children: Steps<typeof Apps>['children']) =>
  (children.apps ?? []).map(({ key }) => key);

const runningWorkers = (s: Steps<typeof Apps>) =>
  s.running.map(({ name, ...rest }) =>
    'key' in rest && rest.key !== undefined ? `${name} ${rest.key}` : name,
  );

describe('Recovering', () => {
  it('finds the data and the files on this Computer, then waits to hear which Apps to run, deleting nothing yet', () =>
    story((s) => {
      expect(s.state._tag).toBe('Recovering');
      expect(runningWorkers(s)).toEqual(['recover']);
      waiting(s, ['todos', 'old'], [{ id: 'old', sha256: 'cccc' }]);
      expect(s.state._tag).toBe('Waiting');
      expect(s.model).toMatchObject({
        withData: ['todos', 'old'],
        onDisk: [{ id: 'old', sha256: 'cccc' }],
      });
      expect(runningWorkers(s)).toEqual([]);
    }));

  it('deletes the files found of Apps Cloud no longer wants, once it says so', () =>
    story((s) => {
      heard(
        waiting(
          s,
          ['todos'],
          [
            { id: 'todos', sha256: 'aaaa' },
            { id: 'old', sha256: 'cccc' },
          ],
        ),
        TODOS,
      );
      expect(runningWorkers(s)).toContain('removeServer old/cccc');
      expect(runningWorkers(s)).not.toContain('removeServer todos/aaaa');
    }));
});

describe('an App that can’t be downloaded', () => {
  const status = (s: Steps<typeof Apps>) =>
    appsSeen({ model: s.model, state: s.state }).apps[0]?.status;

  it('says why, until it runs', () =>
    story((s) => {
      heard(waiting(s), TODOS);
      expect(status(s)).toEqual({ _tag: 'Downloading' });
      notDownloaded(s, 'aaaa');
      expect(status(s)).toEqual({ _tag: 'NotDownloaded', why: 'Not found' });
      running(s, 'todos', 'aaaa');
      expect(status(s)?._tag).toBe('Running');
    }));

  it('says why its update failed while the old one runs, and forgets it for the next update', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', 'aaaa');
      heard(s, wanted('todos', 'bbbb'));
      expect(status(s)).toMatchObject({ _tag: 'Updating', problem: null });
      notDownloaded(s, 'bbbb');
      expect(status(s)).toMatchObject({
        _tag: 'Updating',
        problem: 'Not found',
      });
      heard(s, wanted('todos', 'cccc'));
      expect(status(s)).toMatchObject({ _tag: 'Updating', problem: null });
    }));
});

describe('a Computer that starts without Cloud', () => {
  it('runs the Apps it ran last at once', () =>
    story((s) => {
      s.resolve('recover', {
        _tag: 'Recovered',
        withData: ['todos'],
        onDisk: [{ id: 'todos', sha256: 'aaaa' }],
        wanted: [TODOS],
      });
      expect(s.state._tag).toBe('Watching');
      expect(placed(s.children)).toEqual(['todos']);
      expect(runningWorkers(s)).toEqual([]);
    }));

  it('takes up what Cloud wants once that is known', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(
          Story.make(Apps, { ...mounted, props: { wanted: [TODOS] } }),
          (s) => {
            waiting(s);
            s.expectRunning('adopt', JSON.stringify([TODOS]));
            s.resolve('adopt', { _tag: 'WantedHeard', wanted: [TODOS] });
            expect(placed(s.children)).toEqual(['todos']);
          },
        ),
      ),
    ));
});

it('a stopped App stays stopped when the Computer starts without Cloud', () =>
  story((s) => {
    s.resolve('recover', {
      _tag: 'Recovered',
      withData: ['todos'],
      onDisk: [{ id: 'todos', sha256: 'aaaa' }],
      wanted: [STOPPED],
    });
    expect(s.state._tag).toBe('Watching');
    expect(placed(s.children)).toEqual([]);
    expect(runningWorkers(s)).toEqual([]);
  }));

describe('Waiting', () => {
  it('runs nothing, deletes nothing and shows no data as left behind until Cloud answers', () =>
    story((s) => {
      waiting(s, ['todos'], [{ id: 'todos', sha256: 'aaaa' }]).send({
        _tag: 'DeleteAsked',
        id: 'todos',
      });
      expect(s.state._tag).toBe('Waiting');
      expect(s.model.deleting).toEqual([]);
      expect(placed(s.children)).toEqual([]);
    }));

  it('watches once Cloud answers', () =>
    story((s) => {
      heard(waiting(s), TODOS);
      expect(s.state._tag).toBe('Watching');
    }));
});

describe('Watching', () => {
  it('runs each wanted App', () =>
    story((s) => {
      heard(waiting(s), TODOS);
      expect(s.children.apps).toMatchObject([
        {
          key: 'todos',
          input: { id: 'todos', connect: 'http://127.0.0.1:4000' },
          props: { server: TODOS.from.server },
        },
      ]);
    }));

  it('runs an App Cloud names twice only once', () =>
    story((s) => {
      heard(waiting(s), TODOS, wanted('todos', 'bbbb'));
      expect(s.model.wanted).toEqual([TODOS]);
    }));

  it('stops an App no longer wanted, and keeps its data as left behind', () =>
    story((s) => {
      heard(waiting(s), TODOS).childEmit('apps', 'todos', {
        _tag: 'Changed',
        status: { _tag: 'Running', sha256: 'aaaa', start: 1, tools: [] },
      });
      expect(s.model.withData).toEqual(['todos']);
      heard(s);
      expect(placed(s.children)).toEqual([]);
      expect(s.model).toMatchObject({ withData: ['todos'], statuses: {} });
    }));

  it('remembers the last start of an App it stopped, so its next run numbers on from it', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', 'aaaa');
      heard(s);
      heard(s, TODOS);
      expect(s.model.starts).toEqual({ todos: 1 });
      expect(s.children.apps?.map(({ input }) => input.startsBefore)).toEqual([
        1,
      ]);
    }));

  it('deletes the file of an App no longer wanted at once, and keeps its data', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', 'aaaa');
      expect(s.model.onDisk).toEqual([{ id: 'todos', sha256: 'aaaa' }]);
      heard(s);
      s.expectRunning('removeServer', 'todos/aaaa');
      s.resolve('removeServer', 'todos/aaaa', {
        _tag: 'ServerRemoved',
        id: 'todos',
        sha256: 'aaaa',
      });
      expect(s.model).toMatchObject({ onDisk: [], withData: ['todos'] });
    }));

  it('stops an App and keeps its files and its data, until it runs again', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', 'aaaa');
      heard(s, STOPPED);
      expect(placed(s.children)).toEqual([]);
      expect(runningWorkers(s)).toEqual([]);
      expect(s.model).toMatchObject({
        statuses: {},
        onDisk: [{ id: 'todos', sha256: 'aaaa' }],
        withData: ['todos'],
      });
      expect(appsSeen({ model: s.model, state: s.state })).toEqual({
        apps: [
          {
            id: 'todos',
            serverSha256: 'aaaa',
            status: { _tag: 'Stopped' },
            local: null,
          },
        ],
        leftBehind: [],
      });
      heard(s, TODOS);
      expect(s.children.apps?.map(({ input }) => input.startsBefore)).toEqual([
        1,
      ]);
    }));

  it('never deletes the data of a stopped App', () =>
    story((s) => {
      heard(waiting(s, ['todos']), STOPPED).send({
        _tag: 'DeleteAsked',
        id: 'todos',
      });
      expect(s.model.deleting).toEqual([]);
    }));

  it('deletes the old file of an updated App once the new one runs', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', 'aaaa');
      heard(s, wanted('todos', 'bbbb'));
      s.childEmit('apps', 'todos', {
        _tag: 'Changed',
        status: { _tag: 'Starting', sha256: 'bbbb', start: 2 },
      });
      expect(
        runningWorkers(s).some((name) => name.startsWith('removeServer')),
      ).toBe(false);
      running(s, 'todos', 'bbbb');
      expect(runningWorkers(s)).toContain('removeServer todos/aaaa');
      expect(runningWorkers(s)).not.toContain('removeServer todos/bbbb');
    }));

  it('deletes data left behind, once asked', () =>
    story((s) => {
      heard(waiting(s, ['old'])).send({ _tag: 'DeleteAsked', id: 'old' });
      s.expectRunning('deleteData', 'old');
      s.resolve('deleteData', 'old', { _tag: 'DataDeleted', id: 'old' });
      expect(s.model).toMatchObject({ withData: [], deleting: [] });
    }));

  it('keeps the data when deleting it fails', () =>
    story((s) => {
      heard(waiting(s, ['old']))
        .send({ _tag: 'DeleteAsked', id: 'old' })
        .resolve('deleteData', 'old', {
          _tag: 'DeleteFailed',
          id: 'old',
          why: 'busy',
        });
      expect(s.model).toMatchObject({ withData: ['old'], deleting: [] });
    }));

  it('never deletes the data of a wanted App', () =>
    story((s) => {
      heard(waiting(s, ['todos']), TODOS).send({
        _tag: 'DeleteAsked',
        id: 'todos',
      });
      expect(s.model.deleting).toEqual([]);
    }));

  it('hears how each App does', () =>
    story((s) => {
      heard(waiting(s), TODOS).childEmit('apps', 'todos', {
        _tag: 'Changed',
        status: { _tag: 'Crashed', sha256: 'aaaa', why: CRASHED },
      });
      expect(s.model.statuses).toEqual({
        todos: { _tag: 'Crashed', sha256: 'aaaa', why: CRASHED },
      });
    }));
});

describe('a Local App', () => {
  const HABITS = {
    id: 'habits',
    state: 'Running' as const,
    from: { _tag: 'Folder' as const, folder: '/Users/ada/habits' },
  };

  const NEVER_BUILT = {
    current: null,
    buildsWith: null,
    problem: null,
    history: [],
    building: null,
  };

  const BUILDING = { ...NEVER_BUILT, building: { startedAt: 1, lines: [] } };

  const built = (serverSha256: string) => ({
    ...NEVER_BUILT,
    current: { serverSha256, uiSha256: 'ui', builtAt: 5 },
  });

  const told = (s: Steps<typeof Apps>, status: LocalStatus) =>
    s.childEmit('localApps', 'habits', { _tag: 'Changed', status });

  const shown = (s: Steps<typeof Apps>) =>
    appsSeen({ model: s.model, state: s.state }).apps[0];

  it('is built before it runs, and runs what was built, with nothing to download', () =>
    story((s) => {
      heard(waiting(s), HABITS);
      expect(s.children.localApps).toMatchObject([
        { key: 'habits', props: { folder: '/Users/ada/habits' } },
      ]);
      expect(placed(s.children)).toEqual([]);
      expect(shown(s)?.status).toEqual({ _tag: 'Building' });
      told(s, BUILDING);
      expect(shown(s)?.status).toEqual({ _tag: 'Building' });
      told(s, built('aaaa'));
      expect(s.children.apps).toMatchObject([
        { key: 'habits', props: { server: { url: null, sha256: 'aaaa' } } },
      ]);
    }));

  it('says it is not built once its first build failed', () =>
    story((s) => {
      heard(waiting(s), HABITS);
      told(s, NEVER_BUILT);
      expect(shown(s)).toMatchObject({
        serverSha256: null,
        status: { _tag: 'NotBuilt' },
      });
    }));

  it('keeps running while it builds again, then deletes the old build once the new one runs', () =>
    story((s) => {
      heard(waiting(s), HABITS);
      told(s, built('aaaa'));
      running(s, 'habits', 'aaaa');
      told(s, { ...built('aaaa'), building: { startedAt: 9, lines: [] } });
      expect(shown(s)).toMatchObject({
        status: { _tag: 'Running' },
        local: { building: { startedAt: 9 } },
      });
      told(s, built('bbbb'));
      expect(shown(s)?.status._tag).toBe('Updating');
      expect(runningWorkers(s)).toEqual([]);
      running(s, 'habits', 'bbbb');
      expect(runningWorkers(s)).toEqual(['removeServer habits/aaaa']);
      expect(s.children.localApps).toMatchObject([
        { props: { running: 'bbbb' } },
      ]);
    }));

  it('leaves its data behind when it is removed, and forgets how it was built', () =>
    story((s) => {
      heard(waiting(s), HABITS);
      told(s, built('aaaa'));
      running(s, 'habits', 'aaaa');
      heard(s);
      expect(s.children.localApps ?? []).toEqual([]);
      expect(s.model).toMatchObject({ withData: ['habits'], built: {} });
      expect(runningWorkers(s)).toEqual(['removeServer habits/aaaa']);
    }));
});

describe('in any order', () => {
  const rules = {
    workers: {
      recover: [
        {
          _tag: 'Recovered',
          withData: ['old'],
          onDisk: [
            { id: 'old', sha256: 'cccc' },
            { id: 'todos', sha256: 'aaaa' },
          ],
          wanted: null,
        },
        { _tag: 'Recovered', withData: [], onDisk: [], wanted: [TODOS] },
        { _tag: 'Recovered', withData: [], onDisk: [], wanted: [STOPPED] },
      ],
      removeServer: (key = '') => {
        const [id = '', sha256 = ''] = key.split('/');
        return [{ _tag: 'ServerRemoved', id, sha256 }];
      },
      deleteData: (id = '') => [
        { _tag: 'DataDeleted', id },
        { _tag: 'DeleteFailed', id, why: 'busy' },
      ],
    },
    invariant: ({ state, model, children }) => {
      const wantedIds = model.wanted.map(({ id }) => id);
      if (state._tag !== 'Watching') {
        expect(model.deleting).toEqual([]);
        expect(placed(children)).toEqual([]);
      }
      expect(model.deleting.every((id) => !wantedIds.includes(id))).toBe(true);
      expect(
        Object.keys(model.statuses).every((id) => isToRun(model.wanted, id)),
      ).toBe(true);
      if (state._tag === 'Watching')
        expect(placed(children)).toEqual(runnable(model).map(({ id }) => id));
      expect(
        unkept(model).every(
          ({ id, sha256 }) =>
            !model.wanted.some(
              ({ id: one, from }) =>
                one === id &&
                from._tag === 'Release' &&
                from.server.sha256 === sha256,
            ),
        ),
      ).toBe(true);
    },
  } satisfies Omit<ExploreOptions<typeof Apps>, 'depth'>;

  it('keeps its rules in every Story', () => {
    expect(
      Story.explore(Apps, mounted, {
        ...rules,
        messages: [
          { _tag: 'WantedHeard', wanted: [TODOS] },
          { _tag: 'WantedHeard', wanted: [STOPPED] },
          { _tag: 'WantedHeard', wanted: [] },
          { _tag: 'DeleteAsked', id: 'old' },
          { _tag: 'DeleteAsked', id: 'todos' },
        ],
        depth: 20,
      }).closed,
    ).toBe(true);
  });

  it('keeps its rules in generated Stories, whatever each Message holds', () =>
    Effect.runPromise(Story.check(Apps, mounted, { ...rules, runs: 300 })));
});
