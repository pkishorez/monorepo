import { Context, Effect, Layer, Stream } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FileNotFound } from '@kestack/connect-host-contract';
import { Host, type HostService } from '../services/host/contract/index.ts';
import { fakeHost, type FakeHostOptions } from '../services/host/fake/index.ts';
import { CANNOT_KEEP } from '../store/tree/kept/index.ts';
import { deviceFor } from '../store/tree/tree.ts';

const hostOf = (options: FakeHostOptions = {}): HostService =>
  Effect.runSync(
    Effect.scoped(
      Layer.build(fakeHost(options).layer).pipe(Effect.map(Context.get(Host))),
    ),
  );

const filesIn = (host: HostService) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(deviceFor('ephemeral').files('ada', host), (files) =>
        files.at('mac'),
      ),
    ),
  );

afterEach(() => vi.unstubAllGlobals());

describe('files on a device that keeps nothing, as a web frame', () => {
  it('says plainly it can’t keep a file, starts no worker and opens no folder, but still links one', async () => {
    const started = vi.fn();
    vi.stubGlobal(
      'Worker',
      class {
        constructor() {
          started();
        }
      },
    );
    const opened = vi.fn(() => Promise.reject(new Error('no folders here')));
    vi.stubGlobal('navigator', { storage: { getDirectory: opened } });
    const files = await filesIn(hostOf());
    const kept = await Effect.runPromise(
      Effect.flip(files.keep({ key: 'a', title: 'A', path: 'a.mp4' })),
    );
    expect(kept.why).toBe(CANNOT_KEEP);
    expect((await Effect.runPromise(Effect.flip(files.get('a')))).why).toBe(
      CANNOT_KEEP,
    );
    expect(
      await Effect.runPromise(Stream.runCollect(Stream.take(files.kept, 1))),
    ).toEqual([[]]);
    expect(await Effect.runPromise(files.directory)).toBeNull();
    expect(await Effect.runPromise(files.link('a b.mp4'))).toBe(
      'fake-files://mac/a%20b.mp4',
    );
    expect(started).not.toHaveBeenCalled();
    expect(opened).not.toHaveBeenCalled();
  });

  it('says why a link was not given', async () => {
    const files = await filesIn(
      hostOf({
        onFileLink: ({ path }) => Effect.fail(new FileNotFound({ path })),
      }),
    );
    expect(
      (await Effect.runPromise(Effect.flip(files.link('gone.mp4')))).why,
    ).toBe('Connect would not link this file: gone.mp4 is not there');
  });
});
