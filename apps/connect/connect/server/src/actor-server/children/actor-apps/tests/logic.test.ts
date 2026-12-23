import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { Apps } from '../index.ts';
import { appsSeen, isToRun, runnable, unkept } from '../shared/index.ts';

const mounted = {
  input: {
    connect: 'http://127.0.0.1:4000',
    pace: { again: 50, longest: 1_000 },
  },
  props: { wanted: null },
};

const NEEDS = {
  'connect-server/for-app-server': '1.0',
  'cloud-ui/for-app-ui': '1.0',
};

const wanted = (
  id: string,
  version = '1.4.0',
  needs: Record<string, string> = NEEDS,
) => ({
  id,
  state: 'Running' as 'Running' | 'Stopped',
  version,
  needs,
  manifest: {
    url: `https://apps.kestack.dev/${id}/${version}/app.json`,
    sha256: `sha-${id}-${version}-manifest`,
  },
  server: {
    url: `https://apps.kestack.dev/${id}/${version}/server.mjs`,
    sha256: `sha-${id}-${version}`,
  },
});

const TODOS = wanted('todos');
const STOPPED = { ...TODOS, state: 'Stopped' as const };
const FUTURE = wanted('notes', '2.0.0', {
  'connect-server/for-app-server': '9.0',
});
const CRASHED = 'todos stopped by itself (1)';

const story = (play: (s: Steps<typeof Apps>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Apps, mounted), play)));

const waiting = (
  s: Steps<typeof Apps>,
  withData: Array<string> = [],
  onDisk: Array<{ id: string; version: string }> = [],
) =>
  s.resolve('recover', { _tag: 'Recovered', withData, onDisk, wanted: null });

const running = (s: Steps<typeof Apps>, id: string, version: string) =>
  s.childEmit('apps', id, {
    _tag: 'Changed',
    status: { _tag: 'Running', version, start: 1 },
  });

const heard = (s: Steps<typeof Apps>, ...apps: Array<typeof TODOS>) =>
  s.send({ _tag: 'WantedHeard', wanted: apps });

const placed = (children: Steps<typeof Apps>['children']) =>
  (children.apps ?? []).map(({ key }) => key);

const runningWorkers = (s: Steps<typeof Apps>) =>
  s.running.map(({ name, ...rest }) =>
    'key' in rest && rest.key !== undefined ? `${name} ${rest.key}` : name,
  );

describe('Recovering', () => {
  it('finds the data and the versions on this Computer, then waits to hear which Apps to run, deleting nothing yet', () =>
    story((s) => {
      expect(s.state._tag).toBe('Recovering');
      expect(runningWorkers(s)).toEqual(['recover']);
      waiting(s, ['todos', 'old'], [{ id: 'old', version: '1.0.0' }]);
      expect(s.state._tag).toBe('Waiting');
      expect(s.model).toMatchObject({
        withData: ['todos', 'old'],
        onDisk: [{ id: 'old', version: '1.0.0' }],
      });
      expect(runningWorkers(s)).toEqual([]);
    }));

  it('deletes the versions found of Apps Cloud no longer wants, once it says so', () =>
    story((s) => {
      heard(
        waiting(
          s,
          ['todos'],
          [
            { id: 'todos', version: '1.4.0' },
            { id: 'old', version: '1.0.0' },
          ],
        ),
        TODOS,
      );
      expect(runningWorkers(s)).toContain('removeVersion old/1.0.0');
      expect(runningWorkers(s)).not.toContain('removeVersion todos/1.4.0');
    }));
});

describe('a Computer that starts without Cloud', () => {
  it('runs the Apps it ran last at once', () =>
    story((s) => {
      s.resolve('recover', {
        _tag: 'Recovered',
        withData: ['todos'],
        onDisk: [{ id: 'todos', version: '1.4.0' }],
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
      onDisk: [{ id: 'todos', version: '1.4.0' }],
      wanted: [STOPPED],
    });
    expect(s.state._tag).toBe('Watching');
    expect(placed(s.children)).toEqual([]);
    expect(runningWorkers(s)).toEqual([]);
  }));

describe('Waiting', () => {
  it('runs nothing, deletes nothing and shows no data as left behind until Cloud answers', () =>
    story((s) => {
      waiting(s, ['todos'], [{ id: 'todos', version: '1.4.0' }]).send({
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
          props: { version: '1.4.0', server: TODOS.server },
        },
      ]);
    }));

  it('runs an App Cloud names twice only once', () =>
    story((s) => {
      heard(waiting(s), TODOS, wanted('todos', '1.5.0'));
      expect(s.model.wanted).toEqual([TODOS]);
    }));

  it('runs no App this Connect is too old for, and says why', () =>
    story((s) => {
      heard(waiting(s), TODOS, FUTURE);
      expect(placed(s.children)).toEqual(['todos']);
    }));

  it('stops an App no longer wanted, and keeps its data as left behind', () =>
    story((s) => {
      heard(waiting(s), TODOS).childEmit('apps', 'todos', {
        _tag: 'Changed',
        status: { _tag: 'Running', version: '1.4.0', start: 1 },
      });
      expect(s.model.withData).toEqual(['todos']);
      heard(s);
      expect(placed(s.children)).toEqual([]);
      expect(s.model).toMatchObject({ withData: ['todos'], statuses: {} });
    }));

  it('remembers the last start of an App it stopped, so its next run numbers on from it', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', '1.4.0');
      heard(s);
      heard(s, TODOS);
      expect(s.model.starts).toEqual({ todos: 1 });
      expect(s.children.apps?.map(({ input }) => input.startsBefore)).toEqual([
        1,
      ]);
    }));

  it('deletes the version of an App no longer wanted at once, and keeps its data', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', '1.4.0');
      expect(s.model.onDisk).toEqual([{ id: 'todos', version: '1.4.0' }]);
      heard(s);
      s.expectRunning('removeVersion', 'todos/1.4.0');
      s.resolve('removeVersion', 'todos/1.4.0', {
        _tag: 'VersionRemoved',
        id: 'todos',
        version: '1.4.0',
      });
      expect(s.model).toMatchObject({ onDisk: [], withData: ['todos'] });
    }));

  it('stops an App and keeps its files and its data, until it runs again', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', '1.4.0');
      heard(s, STOPPED);
      expect(placed(s.children)).toEqual([]);
      expect(runningWorkers(s)).toEqual([]);
      expect(s.model).toMatchObject({
        statuses: {},
        onDisk: [{ id: 'todos', version: '1.4.0' }],
        withData: ['todos'],
      });
      expect(appsSeen({ model: s.model, state: s.state })).toEqual({
        apps: [{ id: 'todos', version: '1.4.0', status: { _tag: 'Stopped' } }],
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

  it('deletes the old version of an updated App once the new one runs', () =>
    story((s) => {
      running(heard(waiting(s), TODOS), 'todos', '1.4.0');
      heard(s, wanted('todos', '1.5.0'));
      s.childEmit('apps', 'todos', {
        _tag: 'Changed',
        status: { _tag: 'Starting', version: '1.5.0', start: 2 },
      });
      expect(
        runningWorkers(s).some((name) => name.startsWith('removeVersion')),
      ).toBe(false);
      running(s, 'todos', '1.5.0');
      expect(runningWorkers(s)).toContain('removeVersion todos/1.4.0');
      expect(runningWorkers(s)).not.toContain('removeVersion todos/1.5.0');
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
        status: { _tag: 'Crashed', version: '1.4.0', why: CRASHED },
      });
      expect(s.model.statuses).toEqual({
        todos: { _tag: 'Crashed', version: '1.4.0', why: CRASHED },
      });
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
            { id: 'old', version: '1.0.0' },
            { id: 'todos', version: '1.4.0' },
          ],
          wanted: null,
        },
        { _tag: 'Recovered', withData: [], onDisk: [], wanted: [TODOS] },
        { _tag: 'Recovered', withData: [], onDisk: [], wanted: [STOPPED] },
      ],
      removeVersion: (key = '') => {
        const [id = '', version = ''] = key.split('/');
        return [{ _tag: 'VersionRemoved', id, version }];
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
          ({ id, version }) =>
            !model.wanted.some(
              (app) => app.id === id && app.version === version,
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
