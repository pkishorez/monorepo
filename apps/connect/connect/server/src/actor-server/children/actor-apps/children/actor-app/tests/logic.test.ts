import { Effect } from 'effect';
import { McpSchema } from 'effect/ai';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { App } from '../index.ts';

const release = (sha256: string) => ({
  server: { url: `https://connect.test/files/${sha256}.mjs`, sha256 },
});

const mounted = {
  input: {
    id: 'todos',
    connect: 'http://127.0.0.1:4000',
    pace: { again: 50, longest: 1_000 },
    startsBefore: 0,
  },
  props: release('aaaa'),
};

const FILE = '/apps/todos/aaaa/server.mjs';
const NEWER = '/apps/todos/bbbb/server.mjs';
const CRASHED = 'todos stopped by itself (1)';
const REPORTED = 'The table could not be opened';

const story = (play: (s: Steps<typeof App>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(App, mounted), play)));

const started = (s: Steps<typeof App>, sha256 = 'aaaa', start = 1) =>
  s.emitted({ _tag: 'Changed', status: { _tag: 'Starting', sha256, start } });

const downloaded = (s: Steps<typeof App>) =>
  started(
    s.resolve('download', {
      _tag: 'Downloaded',
      sha256: 'aaaa',
      file: FILE,
    }),
  );

const notDownloaded = (s: Steps<typeof App>, sha256 = 'aaaa') =>
  s
    .resolve('download', { _tag: 'DownloadFailed', sha256, why: 'Not found' })
    .emitted({ _tag: 'NotDownloaded', sha256, why: 'Not found' });

const running = (s: Steps<typeof App>, start = 1, sha256 = 'aaaa') =>
  s
    .resolve('run', { _tag: 'Launched', start, port: 41000 })
    .send({ _tag: 'Subscribed', start })
    .emitted({
      _tag: 'Changed',
      status: { _tag: 'Running', sha256, start, tools: null },
    });

const crashed = (s: Steps<typeof App>, why: string, start = 1) =>
  s.resolve('run', { _tag: 'Ended', start, why }).emitted({
    _tag: 'Changed',
    status: { _tag: 'Crashed', sha256: 'aaaa', why },
  });

describe('Downloading', () => {
  it('downloads the wanted file, then starts it', () =>
    story((s) => {
      expect(s.state).toEqual({ _tag: 'Downloading' });
      s.expectRunning('download', 'aaaa#0');
      downloaded(s);
      expect(s.state).toEqual({
        _tag: 'Starting',
        sha256: 'aaaa',
        file: FILE,
        start: 1,
        port: null,
      });
      s.expectRunning('run', 'aaaa#1');
    }));

  it('says why the download failed, and downloads again, ever more slowly', () =>
    story((s) => {
      notDownloaded(s);
      expect(s.state._tag).toBe('Downloading');
      s.expectRunning('download', 'aaaa#1');
    }));

  it('keeps downloading at the longest wait, however often the download fails', () =>
    story((s) => {
      for (let tries = 0; tries < 8; tries++) notDownloaded(s);
      s.expectRunning('download', 'aaaa#8');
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
                sha256: 'aaaa',
                file: FILE,
              }),
              'aaaa',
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
      s.expectRunning('run', 'aaaa#1');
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
        sha256: 'aaaa',
        file: FILE,
        why: CRASHED,
      });
    }));
});

describe('Running', () => {
  it('says what the App offers an AI once it listed it, for this start only', () =>
    story((s) => {
      running(downloaded(s));
      const tools = [
        new McpSchema.Tool({
          name: 'add_todo',
          inputSchema: { type: 'object' },
        }),
      ];
      s.expectRunning('tools', '1')
        .send({ _tag: 'ToolsListed', start: 2, tools })
        .resolve('tools', { _tag: 'ToolsListed', start: 1, tools })
        .emitted({
          _tag: 'Changed',
          status: { _tag: 'Running', sha256: 'aaaa', start: 1, tools },
        });
      expect(s.state).toMatchObject({ _tag: 'Running', tools });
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
      started(s.resolve('restart', { _tag: 'RestartWaited' }), 'aaaa', 2);
      expect(s.model).toMatchObject({ starts: 2, crashes: 1, reported: null });
      s.expectRunning('run', 'aaaa#2');
    }));

  it('hears nothing from an earlier start', () =>
    story((s) => {
      crashed(downloaded(s), CRASHED);
      started(s.resolve('restart', { _tag: 'RestartWaited' }), 'aaaa', 2);
      s.send({ _tag: 'Reported', start: 1, why: REPORTED })
        .send({ _tag: 'Ended', start: 1, why: CRASHED })
        .send({ _tag: 'Subscribed', start: 1 });
      expect(s.state).toMatchObject({ _tag: 'Starting', start: 2 });
      expect(s.model.reported).toBeNull();
    }));
});

describe('Updating', () => {
  it('downloads the new file while the old one runs, then starts it', () =>
    story((s) => {
      running(downloaded(s)).props(release('bbbb'));
      expect(s.state._tag).toBe('Running');
      s.expectRunning('run', 'aaaa#1').expectRunning('download', 'bbbb#0');
      started(
        s.resolve('download', {
          _tag: 'Downloaded',
          sha256: 'bbbb',
          file: NEWER,
        }),
        'bbbb',
        2,
      );
      expect(s.running).toEqual([
        { kind: 'worker', name: 'run', key: 'bbbb#2' },
      ]);
    }));

  it('keeps the old one running when the new one fails to download', () =>
    story((s) => {
      notDownloaded(running(downloaded(s)).props(release('bbbb')), 'bbbb');
      expect(s.state).toMatchObject({ _tag: 'Running', sha256: 'aaaa' });
      s.expectRunning('download', 'bbbb#1');
    }));

  it('ignores a download of a file no longer wanted', () =>
    story((s) => {
      s.props(release('bbbb')).send({
        _tag: 'Downloaded',
        sha256: 'aaaa',
        file: FILE,
      });
      expect(s.state._tag).toBe('Downloading');
    }));
});

describe('in any order', () => {
  const startInKey = (key = '') => Number(key.split('#')[1]);

  const rules = {
    props: [release('aaaa'), release('bbbb')],
    workers: {
      download: (key = '') => [
        { _tag: 'Downloaded', sha256: key.split('#')[0] ?? '', file: FILE },
        {
          _tag: 'DownloadFailed',
          sha256: key.split('#')[0] ?? '',
          why: 'Not found',
        },
      ],
      run: (key?: string) => [
        { _tag: 'Launched', start: startInKey(key), port: 41000 },
        { _tag: 'Ended', start: startInKey(key), why: CRASHED },
      ],
      tools: (key = '') => [
        { _tag: 'ToolsListed', start: Number(key), tools: [] },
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
                key: `${state.sha256}#${state.start}`,
              },
            ]
          : [],
      );
      expect(downloads.length).toBe(
        state._tag === 'Downloading' || state.sha256 !== props.server.sha256
          ? 1
          : 0,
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
