import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { App } from '../index.ts';

const release = (version: string) => ({
  version,
  manifest: {
    url: `https://apps.kestack.dev/todos/${version}/app.json`,
    sha256: `sha-${version}-manifest`,
  },
  server: {
    url: `https://apps.kestack.dev/todos/${version}/server.mjs`,
    sha256: `sha-${version}`,
  },
});

const mounted = {
  input: {
    id: 'todos',
    connect: 'http://127.0.0.1:4000',
    pace: { again: 50, longest: 1_000 },
    startsBefore: 0,
  },
  props: release('1.4.0'),
};

const FILE = '/apps/todos/1.4.0/server.mjs';
const NEWER = '/apps/todos/1.5.0/server.mjs';
const CRASHED = 'todos stopped by itself (1)';
const REPORTED = 'The table could not be opened';

const story = (play: (s: Steps<typeof App>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(App, mounted), play)));

const started = (s: Steps<typeof App>, version = '1.4.0', start = 1) =>
  s.emitted({ _tag: 'Changed', status: { _tag: 'Starting', version, start } });

const downloaded = (s: Steps<typeof App>) =>
  started(
    s.resolve('download', {
      _tag: 'Downloaded',
      version: '1.4.0',
      file: FILE,
    }),
  );

const running = (s: Steps<typeof App>, start = 1, version = '1.4.0') =>
  s
    .resolve('run', { _tag: 'Launched', start, port: 41000 })
    .send({ _tag: 'Subscribed', start })
    .emitted({
      _tag: 'Changed',
      status: { _tag: 'Running', version, start },
    });

const crashed = (s: Steps<typeof App>, why: string, start = 1) =>
  s.resolve('run', { _tag: 'Ended', start, why }).emitted({
    _tag: 'Changed',
    status: { _tag: 'Crashed', version: '1.4.0', why },
  });

describe('Downloading', () => {
  it('downloads the wanted version, then starts it', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Downloading' });
      s.expectRunning('download', '1.4.0#0');
      downloaded(s);
      expect(s.state).toEqual({
        _tag: 'Starting',
        version: '1.4.0',
        file: FILE,
        start: 1,
        port: null,
      });
      s.expectRunning('run', '1.4.0#1');
    }));

  it('downloads again, ever more slowly, while the download fails', () =>
    story((s) => {
      s.resolve('download', { _tag: 'DownloadFailed', why: 'Not found' });
      expect(s.state._tag).toBe('Downloading');
      s.expectRunning('download', '1.4.0#1');
    }));

  it('keeps downloading at the longest wait, however often the download fails', () =>
    story((s) => {
      for (let tries = 0; tries < 8; tries++)
        s.resolve('download', { _tag: 'DownloadFailed', why: 'Not found' });
      s.expectRunning('download', '1.4.0#8');
    }));

  it('numbers its first start after the starts before it, so a pass is never given twice', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(
          Story.make(App, {
            ...mounted,
            input: { ...mounted.input, startsBefore: 3 },
          }),
          (s) =>
            started(
              s.resolve('download', {
                _tag: 'Downloaded',
                version: '1.4.0',
                file: FILE,
              }),
              '1.4.0',
              4,
            ),
        ),
      ),
    ));
});

describe('Starting', () => {
  it('is Running once the app server subscribed on the port it was given', () =>
    story((s) => {
      downloaded(s);
      s.resolve('run', { _tag: 'Launched', start: 1, port: 41000 });
      expect(s.state).toMatchObject({ _tag: 'Starting', port: 41000 });
      running(s);
      expect(s.state).toMatchObject({ _tag: 'Running', start: 1, port: 41000 });
      s.expectRunning('run', '1.4.0#1');
    }));

  it('waits for a port before it hears a subscription', () =>
    story((s) => {
      downloaded(s).send({ _tag: 'Subscribed', start: 1 });
      expect(s.state._tag).toBe('Starting');
    }));

  it('crashes when the app server ends before it subscribed', () =>
    story((s) => {
      crashed(downloaded(s), CRASHED);
      expect(s.state).toEqual({
        _tag: 'Crashed',
        version: '1.4.0',
        file: FILE,
        why: CRASHED,
      });
    }));
});

describe('Crashed', () => {
  it('says what the app server reported, waits, and starts it again', () =>
    story((s) => {
      running(downloaded(s)).send({
        _tag: 'Reported',
        start: 1,
        why: REPORTED,
      });
      crashed(s, REPORTED);
      expect(s.running).toEqual([{ kind: 'worker', name: 'restart' }]);
      started(s.resolve('restart', { _tag: 'RestartWaited' }), '1.4.0', 2);
      expect(s.model).toMatchObject({ starts: 2, crashes: 1, reported: null });
      s.expectRunning('run', '1.4.0#2');
    }));

  it('hears nothing from an earlier start', () =>
    story((s) => {
      crashed(downloaded(s), CRASHED);
      started(s.resolve('restart', { _tag: 'RestartWaited' }), '1.4.0', 2);
      s.send({ _tag: 'Reported', start: 1, why: REPORTED })
        .send({ _tag: 'Ended', start: 1, why: CRASHED })
        .send({ _tag: 'Subscribed', start: 1 });
      expect(s.state).toMatchObject({ _tag: 'Starting', start: 2 });
      expect(s.model.reported).toBeNull();
    }));
});

describe('Updating', () => {
  it('downloads the new version while the old one runs, then starts it', () =>
    story((s) => {
      running(downloaded(s)).props(release('1.5.0'));
      expect(s.state._tag).toBe('Running');
      s.expectRunning('run', '1.4.0#1').expectRunning('download', '1.5.0#0');
      started(
        s.resolve('download', {
          _tag: 'Downloaded',
          version: '1.5.0',
          file: NEWER,
        }),
        '1.5.0',
        2,
      );
      expect(s.running).toEqual([
        { kind: 'worker', name: 'run', key: '1.5.0#2' },
      ]);
    }));

  it('keeps the old version running when the new one fails to download', () =>
    story((s) => {
      running(downloaded(s))
        .props(release('1.5.0'))
        .resolve('download', { _tag: 'DownloadFailed', why: 'Not found' });
      expect(s.state).toMatchObject({ _tag: 'Running', version: '1.4.0' });
      s.expectRunning('download', '1.5.0#1');
    }));

  it('ignores a download of a version no longer wanted', () =>
    story((s) => {
      s.props(release('1.5.0')).send({
        _tag: 'Downloaded',
        version: '1.4.0',
        file: FILE,
      });
      expect(s.state._tag).toBe('Downloading');
    }));
});

describe('in any order', () => {
  const startInKey = (key = '') => Number(key.split('#')[1]);

  const rules = {
    props: [release('1.4.0'), release('1.5.0')],
    workers: {
      download: (key = '') => [
        { _tag: 'Downloaded', version: key.split('#')[0] ?? '', file: FILE },
        { _tag: 'DownloadFailed', why: 'Not found' },
      ],
      run: (key?: string) => [
        { _tag: 'Launched', start: startInKey(key), port: 41000 },
        { _tag: 'Ended', start: startInKey(key), why: CRASHED },
      ],
      restart: [{ _tag: 'RestartWaited' }],
    },
    invariant: ({ state, model, props, running }) => {
      const runs = running.filter(({ name }) => name === 'run');
      const downloads = running.filter(({ name }) => name === 'download');
      expect(runs).toEqual(
        state._tag === 'Starting' || state._tag === 'Running'
          ? [
              {
                kind: 'worker',
                name: 'run',
                key: `${state.version}#${state.start}`,
              },
            ]
          : [],
      );
      expect(downloads.length).toBe(
        state._tag === 'Downloading' || state.version !== props.version ? 1 : 0,
      );
      if (state._tag === 'Starting' || state._tag === 'Running')
        expect(state.start).toBe(model.starts);
      expect(model.crashes).toBeLessThanOrEqual(6);
    },
    transition: ({ before, after }) => {
      if (after.state._tag === 'Running')
        expect(['Starting', 'Running']).toContain(before.state._tag);
    },
  } satisfies Omit<ExploreOptions<typeof App>, 'depth'>;

  it('keeps its rules in every Story it reaches, and never closes: each start has a new number', () => {
    expect(
      Story.explore(App, mounted, {
        ...rules,
        messages: ({ starts }) => [{ _tag: 'Subscribed', start: starts }],
        depth: 8,
      }).closed,
    ).toBe(false);
  });

  it('keeps its rules in generated Stories, whatever each Message holds', () =>
    Effect.runPromise(Story.check(App, mounted, { ...rules, runs: 300 })));
});
