import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { ConnectUi } from '../index.ts';
import { hasMoved, screen, whichConnect } from '../shared/index.ts';

const ada = { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null };

const props = {
  account: ada,
  accounts: [ada],
  switchingTo: null,
  problem: null,
};

const start = () => Story.start(ConnectUi, { props });

type Seen = Parameters<typeof screen>[0];

const FLAGS = {
  fetching: false,
  stale: false,
  paused: false,
  hasOlder: false,
  loadingOlder: false,
  at: 0,
};

const answered = (
  connect: { readonly ui: string; readonly server: string } | null,
  hasUpdate = false,
): Seen['data'] => ({
  release: {
    status: 'ready',
    value: {
      _tag: 'Success',
      ...FLAGS,
      value: {
        connect:
          connect === null
            ? null
            : {
                server: connect.server,
                ui: {
                  url: `https://cloud.test/${connect.ui}.mjs`,
                  sha256: connect.ui,
                },
              },
        hasUpdate,
      },
    },
  },
});

const known = (ui: string, server: string, hasUpdate = false) =>
  answered({ ui, server }, hasUpdate);

const failed = { _tag: 'Failed', which: 'ui-1 server-1', why: 'No' } as const;

interface Now {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}

const updatesOnlyWhenAsked = ({ state, running }: Now) =>
  running.some(({ name }) => name === 'update') === (state._tag === 'Updating');

describe('ConnectUi', () => {
  it('says why it could not open, and tries again when asked', () => {
    const s = start();
    s.send({ _tag: 'PageFailed', which: 'ui-1 server-1', why: 'No' });
    expect(s.state).toEqual(failed);
    s.send({ _tag: 'TryAsked' });
    expect(s.state).toEqual({ _tag: 'Opening' });
    s.send({ _tag: 'PageShown', which: 'ui-1 server-1' });
    expect(s.state).toEqual({ _tag: 'Shown', which: 'ui-1 server-1' });
  });

  it('updates when it cannot open, and opens again once it did', () => {
    const s = start();
    s.send({ _tag: 'PageFailed', which: 'ui-1 server-1', why: 'No' });
    s.send({ _tag: 'UpdateAsked' });
    s.expectRunning('update').resolve('update', { _tag: 'Updated' });
    expect(s.state).toEqual({ _tag: 'Opening' });
  });

  it('says why it could not update', () => {
    const s = start();
    s.send({ _tag: 'PageFailed', which: 'ui-1 server-1', why: 'No' });
    s.send({ _tag: 'UpdateAsked' });
    s.resolve('update', {
      _tag: 'PageFailed',
      which: 'ui-1 server-1',
      why: 'Cloud can’t be reached',
    });
    expect(s.state).toEqual({ ...failed, why: 'Cloud can’t be reached' });
  });

  it('opens again when the screens or the Connect server change, and only then', () => {
    const which = (ui: string, server: string, hasUpdate?: boolean) =>
      whichConnect({ data: known(ui, server, hasUpdate) });
    expect(which('ui-1', 'server-1')).toBe('ui-1 server-1');
    expect(which('ui-1', 'server-1', true)).toBe('ui-1 server-1');
    expect(which('ui-1', 'server-2')).toBe('ui-1 server-2');
  });

  it('offers the update only where Connect failed to open', () => {
    const at = (state: Seen['state'], data: Seen['data']) =>
      screen({ state, data });
    expect(at(failed, known('ui-1', 'server-1', true))).toEqual({
      _tag: 'Failed',
      why: 'No',
      hasUpdate: true,
    });
    expect(at(failed, known('ui-1', 'server-1'))).toMatchObject({
      hasUpdate: false,
    });
    expect(at(failed, known('ui-2', 'server-1'))).toEqual({ _tag: 'Opening' });
    expect(
      at(
        { _tag: 'Shown', which: 'ui-1 server-1' },
        known('ui-1', 'server-1', true),
      ),
    ).toEqual({ _tag: 'Shown' });
  });

  it('says how to connect a Computer until the first one signs in', () => {
    const none = answered(null);
    expect(whichConnect({ data: none })).toBeNull();
    expect(screen({ state: { _tag: 'Opening' }, data: none })).toEqual({
      _tag: 'FirstComputer',
      why: null,
    });
    expect(
      screen({ state: { _tag: 'Opening' }, data: known('ui-1', 'server-1') }),
    ).toEqual({ _tag: 'Opening' });
  });

  it('reloads the page once the account moved to another Connect, and opens that one if the page is still there', () => {
    const shown = { _tag: 'Shown', which: 'ui-1 server-1' } as const;
    const now = { state: shown, data: known('ui-1', 'server-1') };
    const moved = { state: shown, data: known('ui-2', 'server-2') };
    expect(hasMoved(now)).toBe(false);
    expect(hasMoved(moved)).toBe(true);
    expect(screen(moved)).toEqual({ _tag: 'Updating' });
    const s = start();
    s.send({ _tag: 'PageShown', which: 'ui-1 server-1' });
    s.send({ _tag: 'Reloaded' });
    expect(s.state).toEqual({ _tag: 'Opening' });
  });

  it('keeps the old screens up while the page reloads: taking them down goes back in the history, which would stop the reload', () => {
    const s = start();
    s.send({ _tag: 'PageShown', which: 'ui-1 server-1' });
    s.expectRunning('reloadPage').expectRunning('page', 'ui-1 server-1');
  });

  it('updates only when asked, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        ConnectUi,
        { props },
        { invariant: updatesOnlyWhenAsked, runs: 200 },
      ),
    ));

  it('updates only when asked, in every short Story: each Try again asks Cloud once more, so they never end', () => {
    expect(
      Story.explore(
        ConnectUi,
        { props },
        { invariant: updatesOnlyWhenAsked, depth: 6 },
      ).closed,
    ).toBe(false);
  });
});
