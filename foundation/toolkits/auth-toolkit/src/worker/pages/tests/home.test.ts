import { Effect } from 'effect';
import type { Runtime } from '@kestack/kabuki';
import { describe, expect, it } from 'vitest';
import {
  find,
  harness,
  run,
  sendTo,
  settle,
  shownData,
  twoAccounts,
  wait,
} from './harness.ts';

const model = (app: Runtime) =>
  find(app, 'Home')!.model as {
    readonly pending: ReadonlyArray<string>;
    readonly removed: Readonly<Record<string, number>>;
    readonly confirming: boolean;
  };

const drawn = (app: Runtime) =>
  ((shownData(app, 'Home')?.signIns ?? []) as ReadonlyArray<{ id: string }>)
    .map(({ id }) => id)
    .filter((id) => !Object.hasOwn(model(app).removed, id));

const connection = {
  id: 'ada-claude-notes',
  api: 'Notes',
  scopes: [],
  note: null,
  allowedAt: '2026-10-01T00:00:00.000Z',
};

const switchToGrace = (app: Runtime) =>
  sendTo(app, 'App', {
    _tag: 'SwitchChosen',
    userId: 'grace',
    email: 'grace@acme.dev',
  });

describe('a removal that lands after an Account Switch', () => {
  it('signing out everywhere else: hides none of the new Account’s Sign-ins', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* settle;
        const answer = tab.holdAction('revokeOthers');
        sendTo(app, 'Home', { _tag: 'ConfirmOpened' });
        sendTo(app, 'Home', { _tag: 'OthersRevokeConfirmed' });
        yield* wait(10);
        switchToGrace(app);
        yield* settle;
        expect(shownData(app, 'Home')?.accounts.active).toBe('grace');
        answer();
        yield* settle;
        expect(drawn(app)).toEqual(['grace-here', 'grace-laptop']);
        expect(model(app).pending).toEqual([]);
      }),
    ));

  it('signing out of one place, or removing an app: nothing changes for the new Account', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        tab.server.grants.ada = [
          {
            id: 'ada-claude',
            client: { id: 'c', name: 'Claude', icon: null, uri: null },
            connections: [connection],
          },
        ];
        const app = yield* tab.open('/');
        yield* settle;
        const signedOut = tab.holdAction('revokeSignIn');
        const removed = tab.holdAction('revokeGrant');
        sendTo(app, 'Home', { _tag: 'SignInRevokeChosen', id: 'ada-laptop' });
        sendTo(app, 'Home', { _tag: 'GrantRevokeChosen', id: 'ada-claude' });
        yield* wait(10);
        switchToGrace(app);
        yield* settle;
        const loads = tab.calls['Home'];
        signedOut();
        removed();
        yield* settle;
        expect(drawn(app)).toEqual(['grace-here', 'grace-laptop']);
        expect(model(app)).toMatchObject({
          pending: [],
          removed: {},
          confirming: false,
        });
        expect(tab.calls['Home']).toBe(loads);
      }),
    ));
});

describe('a note', () => {
  const opened = (app: Runtime) =>
    find(app, 'Home')!.model as {
      readonly open: string | null;
      readonly noting: unknown;
      readonly notes: Readonly<Record<string, string | null>>;
    };

  it.each([
    { on: 'sign-ins', id: 'ada-laptop', thing: 'ada-laptop' },
    { on: 'grants', id: 'ada-claude-notes', thing: 'claude' },
  ])('on $on is saved, and what it is about is shown again', (about) =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        tab.server.grants.ada = [
          {
            id: 'claude',
            client: { id: 'claude', name: 'Claude', icon: null, uri: null },
            connections: [connection],
          },
        ];
        const app = yield* tab.open('/');
        yield* settle;
        sendTo(app, 'Home', { _tag: 'Opened', id: about.thing });
        sendTo(app, 'Home', {
          _tag: 'NoteAsked',
          on: about.on,
          id: about.id,
        });
        sendTo(app, 'Home', { _tag: 'NoteChosen', note: ' Work laptop ' });
        yield* settle;
        expect(opened(app)).toMatchObject({
          open: about.thing,
          noting: null,
        });
        expect(model(app).pending).toEqual([]);
        expect(JSON.stringify(shownData(app, 'Home'))).toContain('Work laptop');
      }),
    ),
  );

  it('that lands after an Account Switch changes nothing for the new Account', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* settle;
        const written = tab.holdAction('writeNote');
        sendTo(app, 'Home', {
          _tag: 'NoteAsked',
          on: 'sign-ins',
          id: 'ada-laptop',
        });
        sendTo(app, 'Home', { _tag: 'NoteChosen', note: 'Work laptop' });
        yield* wait(10);
        switchToGrace(app);
        yield* settle;
        written();
        yield* settle;
        expect(opened(app)).toMatchObject({ noting: null, notes: {} });
        expect(model(app).pending).toEqual([]);
      }),
    ));
});

describe('what a change left on the page', () => {
  const claude = {
    id: 'claude',
    client: { id: 'claude', name: 'Claude', icon: null, uri: null },
    connections: [connection],
  };
  const changesOf = (app: Runtime) =>
    find(app, 'Home')!.model as {
      readonly removed: Readonly<Record<string, unknown>>;
      readonly notes: Readonly<
        Record<string, { readonly note: string | null }>
      >;
    };

  it('gives way to a newer read, so an app allowed again shows', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        tab.server.grants.ada = [claude];
        const app = yield* tab.open('/');
        yield* settle;
        sendTo(app, 'Home', { _tag: 'GrantRevokeChosen', id: 'claude' });
        yield* settle;
        expect(shownData(app, 'Home')?.grants).toEqual([]);
        tab.server.grants.ada = [claude];
        tab.shown();
        yield* settle;
        expect(shownData(app, 'Home')?.grants).toHaveLength(1);
        expect(changesOf(app).removed).toEqual({});
      }),
    ));

  it('holds until that read lands', () =>
    run(
      Effect.gen(function* () {
        const tab = harness(twoAccounts());
        const app = yield* tab.open('/');
        yield* settle;
        const landed = tab.hold('Home');
        sendTo(app, 'Home', {
          _tag: 'NoteAsked',
          on: 'sign-ins',
          id: 'ada-laptop',
        });
        sendTo(app, 'Home', { _tag: 'NoteChosen', note: 'Work laptop' });
        yield* wait(50);
        expect(changesOf(app).notes['ada-laptop']?.note).toBe('Work laptop');
        landed();
        yield* settle;
        expect(changesOf(app).notes).toEqual({});
        expect(JSON.stringify(shownData(app, 'Home'))).toContain('Work laptop');
      }),
    ));
});

it('no note is asked for while what it is about is being signed out', () =>
  run(
    Effect.gen(function* () {
      const tab = harness(twoAccounts());
      const app = yield* tab.open('/');
      yield* settle;
      const revoked = tab.holdAction('revokeSignIn');
      sendTo(app, 'Home', { _tag: 'Opened', id: 'ada-laptop' });
      sendTo(app, 'Home', { _tag: 'SignInRevokeChosen', id: 'ada-laptop' });
      sendTo(app, 'Home', {
        _tag: 'NoteAsked',
        on: 'sign-ins',
        id: 'ada-laptop',
      });
      yield* wait(10);
      expect(find(app, 'Home')!.model).toMatchObject({ noting: null });
      revoked();
      yield* settle;
    }),
  ));

it('what was opened closes once it is signed out or removed', () =>
  run(
    Effect.gen(function* () {
      const tab = harness(twoAccounts());
      const app = yield* tab.open('/');
      yield* settle;
      sendTo(app, 'Home', { _tag: 'Opened', id: 'ada-laptop' });
      sendTo(app, 'Home', { _tag: 'SignInRevokeChosen', id: 'ada-laptop' });
      yield* settle;
      expect(find(app, 'Home')!.model).toMatchObject({ open: null });
      expect(drawn(app)).toEqual(['ada-here']);
    }),
  ));
