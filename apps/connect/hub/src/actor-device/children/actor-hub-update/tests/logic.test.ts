import { describe, expect, it } from 'vitest';
import { checkingUpdates, installingUpdates } from '../logic/index.ts';

const build = (id: string) => ({ id, commit: id, at: null });

const RUNNING = build('a');

const NEWER = build('b');

const call = (update: unknown, message: object, state: object) =>
  (update as (...given: ReadonlyArray<unknown>) => { readonly state: object })(
    message,
    { state },
  ).state;

describe('what the Hub does once it has looked', () => {
  const checking = { _tag: 'Checking', running: RUNNING };

  it('downloads a newer Hub Cloud serves', () => {
    expect(
      call(checkingUpdates.Looked, { _tag: 'Looked', live: NEWER }, checking),
    ).toEqual({ _tag: 'Installing', running: RUNNING, live: NEWER });
  });

  it('stays when Cloud serves the same Hub, or does not answer', () => {
    expect(
      call(checkingUpdates.Looked, { _tag: 'Looked', live: RUNNING }, checking),
    ).toMatchObject({ _tag: 'Current' });
    expect(
      call(checkingUpdates.Looked, { _tag: 'Looked', live: null }, checking),
    ).toMatchObject({ _tag: 'Current', live: null });
  });
});

describe('what the Hub does once a download ends', () => {
  const installing = { _tag: 'Installing', running: RUNNING, live: NEWER };

  it('waits to move into a newer Hub', () => {
    expect(
      call(
        installingUpdates.Installed,
        { _tag: 'Installed', build: NEWER },
        installing,
      ),
    ).toMatchObject({ _tag: 'Ready' });
  });

  it('stays when what it downloaded is the Hub it runs', () => {
    expect(
      call(
        installingUpdates.Installed,
        { _tag: 'Installed', build: RUNNING },
        installing,
      ),
    ).toMatchObject({ _tag: 'Current' });
  });

  it('says why when the download fails', () => {
    expect(
      call(
        installingUpdates.InstallFailed,
        { _tag: 'InstallFailed', why: 'offline' },
        installing,
      ),
    ).toEqual({
      _tag: 'Failed',
      running: RUNNING,
      live: NEWER,
      step: 'download',
      why: 'offline',
    });
  });
});
